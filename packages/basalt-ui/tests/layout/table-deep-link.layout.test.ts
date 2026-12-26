/**
 * A deep-linked row detail keeps its id and marks its row (docs/v3/issues/cycles/
 * v3-dogfood-2-deep-link.json). The table's `detailState` field names a row on load; the detail
 * shows in the page's `PageAside`, which mounts after the table's first render. The field stays
 * set and the row carries `aria-current` while the detail shows, with and without the aside's
 * `state` bound to the same field, and closing the detail clears the field and unmarks the row.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  bundleFixture,
  closeLayoutSuite,
  compileSheet,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = import.meta.dirname
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const MODES = ['unbound', 'bound'] as const
const documents: Record<(typeof MODES)[number], string> = { unbound: '', bound: '' }

beforeAll(async () => {
  const sheet = compileSheet('table-deep-link', join(FIXTURE_DIR, 'table-deep-link.css'))
  const { js } = await bundleFixture({
    name: 'table-deep-link',
    entry: join(FIXTURE_DIR, 'table-deep-link-fixture.tsx'),
  })
  const tiers = readFileSync(
    join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css'),
    'utf8',
  )
  for (const mode of MODES)
    documents[mode] = serveDocument(
      `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
        `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
        `<title>table-deep-link ${mode}</title><style>${sheet}</style>` +
        `<style>${tiers}</style></head><body><div id="root"></div>` +
        `<script>window.asideState = '${mode}'</script>` +
        `<script type="module">${js}</script></body></html>`,
    )
})

const DESKTOP_1800: Viewport = { name: 'wide 1800', width: 1800, height: 900 }

async function open(
  mode: (typeof MODES)[number],
  viewport: Viewport = DESKTOP_1440,
): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documents[mode], 'reduce', 'fine')
  await page.raw.waitForSelector('tbody tr')
  await page.settle()
  // The 500 ms of the cycle's probe, and then some: a late clear would have landed.
  await page.raw.waitForTimeout(600)
  return page
}

const seen = (page: LayoutPage): Promise<{ field: string; marked: string[]; body: string }> =>
  page.raw.evaluate(() => ({
    field: document.querySelector('[data-testid="field-value"]')?.textContent ?? '',
    marked: [...document.querySelectorAll('tbody tr[aria-current="true"]')].map(
      (tr) => tr.textContent ?? '',
    ),
    body:
      document.querySelector('[data-slot="page-aside"] [data-testid="detail-body"]')?.textContent ??
      '',
  }))

for (const mode of MODES)
  layout(`A deep-linked row detail, aside state ${mode}`, () => {
    test('keeps its id in the field and marks its row while the aside shows it', async () => {
      const page = await open(mode)
      const now = await seen(page)
      expect(now.field).toBe('slow-export')
      expect(now.body).toBe('Slow export detail')
      expect(now.marked).toEqual(['Slow export'])
    })

    test('closing it clears the field and unmarks the row', async () => {
      const page = await open(mode)
      await page.raw.click('[data-aside-close]')
      await page.settle()
      const now = await seen(page)
      expect(now.field).toBe('')
      expect(now.marked).toEqual([])
    })
  })

/** The alpha of a computed color: `rgba()`, `color(srgb r g b / a)` or `rgb(r g b / a%)`; 1 when none. */
const alphaOf = (color: string): number => {
  if (color === 'transparent') return 0
  const slash = /\/\s*([\d.]+)(%?)/.exec(color)
  if (slash) return Number(slash[1]) / (slash[2] === '%' ? 100 : 1)
  const rgba = /^rgba\(([^)]*)\)$/.exec(color)
  return rgba ? Number(rgba[1]!.split(',')[3] ?? 1) : 1
}

// Cycle dogfood-3.2: the rule read `--basalt-surface-row-selected`, a 2.x name the v3 sheet never
// emits, so the open row's attribute was right and its pixels were not. Read the paint.
for (const scheme of ['light', 'dark'] as const)
  layout(`The open row's paint, ${scheme} scheme`, () => {
    test('is a tint the neighbouring rows do not carry', async () => {
      const page = await open('unbound')
      await page.raw.evaluate((s) => {
        document.documentElement.setAttribute('data-theme', s)
      }, scheme)
      await page.raw.mouse.move(0, 0)
      await page.settle()
      const paint = await page.raw.evaluate(() =>
        [...document.querySelectorAll('tbody tr')].map((tr) => ({
          open: tr.getAttribute('aria-current') === 'true',
          color: getComputedStyle(tr).backgroundColor,
        })),
      )
      const marked = paint.filter((row) => row.open)
      const rest = paint.filter((row) => !row.open)
      expect(marked).toHaveLength(1)
      expect(rest.length).toBeGreaterThan(0)
      expect(alphaOf(marked[0]!.color)).toBeGreaterThan(0)
      for (const row of rest) expect(row.color).not.toBe(marked[0]!.color)
    })
  })

// Cycle shell-4.1 (docs/v3/issues/cycles/v3-shell-4-sheet.json): the aside mounts after the table's
// first render, so a deep link showed in the table's own sheet first; that sheet closed before it
// painted open, never finished its exit and stayed mounted, closed and focusable, a keyboard trap.
const sheets = (page: LayoutPage): Promise<{ open: boolean }[]> =>
  page.raw.evaluate(() =>
    [...document.querySelectorAll('[data-slot="sheet-content"]')].map((el) => ({
      open: el.hasAttribute('data-open'),
    })),
  )

/** Tabs from the focused element to the document end; the tabbable elements inside a sheet on the way. */
async function tabToEnd(page: LayoutPage): Promise<number> {
  let inSheet = 0
  for (let step = 0; step < 60; step++) {
    await page.raw.keyboard.press('Tab')
    const now = await page.raw.evaluate(() => ({
      end: document.activeElement === document.body || document.activeElement === null,
      sheet: document.activeElement?.closest('[data-slot="sheet-content"]') !== null,
    }))
    if (now.sheet) inSheet++
    if (now.end) return inSheet
  }
  throw new Error('Tab never reached the document end')
}

for (const mode of MODES)
  layout(`A deep-linked row detail leaves no table sheet, aside state ${mode}`, () => {
    test('at 1800 no sheet stands beside the docked aside and Tab leaves it', async () => {
      const page = await open(mode, DESKTOP_1800)
      expect(await sheets(page)).toEqual([])
      await page.raw.focus('[data-aside-close]')
      expect(await tabToEnd(page)).toBe(0)
    })

    test('at 390 no sheet outlives the record it closed', async () => {
      const page = await open(mode, PHONE)
      expect((await sheets(page)).every((sheet) => sheet.open)).toBe(true)
      await page.raw.click('[data-aside-close], [data-slot="sheet-close"]')
      await page.settle()
      await page.raw.waitForTimeout(600)
      expect(await sheets(page)).toEqual([])
      await page.raw.keyboard.press('Tab')
      expect(await tabToEnd(page)).toBe(0)
    })
  })
