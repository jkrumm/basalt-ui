/**
 * `DataTable` tiers and pager in real Chrome at 1440, 768, 390, 360 and 320 (docs/v3/issues/g1/
 * v3-table-t2b-tiers.json). Geometry jsdom cannot hold: no horizontal overflow outside the scroll
 * tier, equal head geometry across ready, loading and error, every column reachable at 390, the
 * card tier as the same DOM (no second tree), and axe per width.
 *
 * Self-contained like `cards-lists`: `fixture/table-v0.css` is compiled with the Tailwind CLI into a
 * temp directory, the tier sheet `src/table/table.css` is inlined beside it, and
 * `fixture/table-v0-fixture.tsx` is bundled in memory.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import { axeViolations } from '../browser/axe'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  PHONE_SMALL,
  TABLET_768,
  closeLayoutSuite,
  compileFixtureDocument,
  expectNoHorizontalOverflow,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const PHONE_360: Viewport = { name: 'Android 360', width: 360, height: 780 }
const VIEWPORTS: Viewport[] = [DESKTOP_1440, TABLET_768, PHONE, PHONE_360, PHONE_SMALL]
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const TOLERANCE = 0.5
const PHASES = ['ready', 'loading', 'error'] as const
/** Tables that never scroll sideways: every probe except `phone: 'scroll'`. */
const FITTING = [
  'tv0-8-ready',
  'tv0-8-loading',
  'tv0-8-error',
  'tv0-14',
  'tv0-long',
  'tv0-empty',
  'tv0-pages',
  'tv0-detail',
  'tv0-activate',
  'tv0-none',
  'tv0-always',
]

let documentPath = ''
let axeSource = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'table-v0',
      css: join(FIXTURE_DIR, 'table-v0.css'),
      entry: join(FIXTURE_DIR, 'table-v0-fixture.tsx'),
      sheets: [join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css')],
    }),
  )
  axeSource = readFileSync(join(REPO_ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
})

async function open(viewport: Viewport, pointer: 'fine' | 'coarse' = 'fine'): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', pointer)
  await page.raw.waitForSelector('[data-testid="tv0-8-ready"] [data-slot="table-root"]')
  await page.settle()
  await page.raw.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))))
  await page.settle()
  return page
}

const within = (id: string, selector: string): string => `[data-testid="${id}"] ${selector}`

layout('DataTable tiers and pager', () => {
  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name} ${viewport.width}`, () => {
      test('the page has no sideways scroll', async () => {
        const page = await open(viewport)
        expectNoHorizontalOverflow(await page.horizontalOverflow(), 'the tables', viewport)
      })

      test('no table outside the scroll tier overflows its scroller', async () => {
        const page = await open(viewport)
        const wide = await page.raw.evaluate((ids) => {
          return ids.flatMap((id) => {
            const scroller = document.querySelector<HTMLElement>(
              `[data-testid="${id}"] [data-slot="table-scroller"]`,
            )
            return scroller !== null && scroller.scrollWidth > scroller.clientWidth + 1
              ? [`${id}: ${scroller.scrollWidth} > ${scroller.clientWidth}`]
              : []
          })
        }, FITTING)
        expect(wide).toEqual([])
      })

      test('the head has equal geometry across ready, loading and error', async () => {
        const page = await open(viewport)
        const heads = await page.raw.evaluate((phases) => {
          return phases.map((phase) =>
            [
              ...document.querySelectorAll<HTMLElement>(`[data-testid="tv0-8-${phase}"] thead th`),
            ].map((th) => {
              const r = th.getBoundingClientRect()
              return [Math.round(r.left), Math.round(r.width)]
            }),
          )
        }, PHASES)
        expect(heads[1]).toEqual(heads[0])
        expect(heads[2]).toEqual(heads[0])
        const widths = await page.raw.evaluate((phases) => {
          return phases.map(
            (phase) =>
              document
                .querySelector<HTMLElement>(`[data-testid="tv0-8-${phase}"] [data-slot="table"]`)
                ?.getBoundingClientRect().width ?? 0,
          )
        }, PHASES)
        for (const width of widths)
          expect(Math.abs(width - widths[0]!)).toBeLessThanOrEqual(TOLERANCE)
      })

      test('the card tier is the same DOM: one tbody, one row per record, no card tree', async () => {
        const page = await open(viewport)
        expect(await page.count('[data-slot="table-card"]')).toBe(0)
        expect(await page.count(within('tv0-8-ready', 'tbody'))).toBe(1)
        expect(await page.count(within('tv0-8-ready', 'tbody tr'))).toBe(12)
        expect(await page.count(within('tv0-8-ready', 'thead'))).toBe(1)
      })

      test('the pager names its page-size select and keeps the current size an option', async () => {
        const page = await open(viewport)
        const info = await page.raw.evaluate(() => {
          const select = document.querySelector<HTMLSelectElement>(
            '[data-testid="tv0-pages"] [data-slot="table-pager"] select',
          )
          return {
            label: select?.getAttribute('aria-label') ?? null,
            current: select?.value ?? null,
            options: [...(select?.options ?? [])].map((o) => o.value),
          }
        })
        expect(info.label).not.toBeNull()
        expect(info.options).toContain(info.current ?? '')
      })

      test('axe finds nothing serious or critical', async () => {
        const page = await open(viewport)
        const violations = await axeViolations(page, axeSource)
        expect(
          violations.map(
            (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`,
          ),
        ).toEqual([])
      })
    })
  }

  describe('tiers apply', () => {
    test('priority 3 hides when the width is under data-full-at and shows when it is not', async () => {
      const page = await open(DESKTOP_1440)
      const info = await page.raw.evaluate(() => {
        const read = (id: string) => {
          const root = document.querySelector(`[data-testid="${id}"] [data-slot="table-root"]`)!
          const td = root.querySelector('tbody tr td[data-priority="3"]')!
          return {
            fullAt: root.getAttribute('data-full-at'),
            width: root.getBoundingClientRect().width,
            display: getComputedStyle(td).display,
          }
        }
        return { wide: read('tv0-14'), narrow: read('tv0-8-ready') }
      })
      for (const { fullAt, width, display } of [info.wide, info.narrow]) {
        const hidden = fullAt === null || width < Number(fullAt)
        expect(display === 'none', `fullAt ${fullAt} at ${width}px`).toBe(hidden)
      }
      expect(info.wide.display).toBe('none')
    })

    test('at 390 rows are cards: cells are blocks and the head is clipped, not display none', async () => {
      const page = await open(PHONE)
      const info = await page.raw.evaluate(() => {
        const td = document.querySelector('[data-testid="tv0-8-ready"] tbody td')!
        const th = document.querySelector('[data-testid="tv0-8-ready"] thead')!
        return { cell: getComputedStyle(td).display, head: getComputedStyle(th).display }
      })
      expect(info.cell).toBe('block')
      expect(info.head).not.toBe('none')
    })

    test('a scroll table scrolls inside its scroller at 320 and the page stays put', async () => {
      const page = await open(PHONE_SMALL)
      const info = await page.raw.evaluate(() => {
        const el = document.querySelector<HTMLElement>(
          '[data-testid="tv0-scroll"] [data-slot="table-scroller"]',
        )!
        return { scroll: el.scrollWidth, client: el.clientWidth }
      })
      expect(info.scroll).toBeGreaterThan(info.client)
    })
  })

  describe('reachability at 390', () => {
    const HIDDEN_HEADERS = ['Note', 'Quantity', 'Created', 'Seen', 'Score']

    for (const id of ['tv0-detail', 'tv0-activate', 'tv0-none']) {
      test(`${id}: the list row draws its title, muted values and answer, each with a box`, async () => {
        const page = await open(PHONE)
        const found = await page.raw.evaluate((probe) => {
          const row = document.querySelector(`[data-testid="${probe}"] tbody tr`)
          const cells = [
            ...(row?.querySelectorAll<HTMLElement>(
              '[data-place="title"], [data-phone-meta], [data-phone-value]',
            ) ?? []),
          ]
          return {
            drawn: cells.length,
            empty: cells.flatMap((td, i) => {
              const r = td.getBoundingClientRect()
              return r.width > 0 && r.height > 0 ? [] : [`cell ${i}`]
            }),
          }
        }, id)
        expect(found.drawn).toBeGreaterThanOrEqual(2)
        expect(found.empty).toEqual([])
      })
    }

    test('tv0-activate: on a coarse pointer the identity cell clips none of the Details door', async () => {
      const page = await open(PHONE, 'coarse')
      const probe = await page.raw.evaluate(() => {
        const cell = document.querySelector<HTMLElement>(
          '[data-testid="tv0-activate"] tbody tr [data-place="title"]:has([data-slot="table-expand"])',
        )
        const button = cell?.querySelector<HTMLElement>('[data-slot="table-expand"] button')
        if (!cell || !button) return null
        button.scrollIntoView({ block: 'center', inline: 'nearest' })
        const r = button.getBoundingClientRect()
        const target = parseFloat(getComputedStyle(button, '::after').width)
        const hit = document.elementFromPoint(
          r.right + (target - r.width) / 4,
          r.top + r.height / 2,
        )
        return {
          clipped: cell.scrollWidth - cell.clientWidth,
          overhang: target - r.width,
          hitsDoor:
            hit?.closest('[data-slot="table-expand"]') ===
            button.closest('[data-slot="table-expand"]'),
        }
      })
      expect(probe).not.toBeNull()
      expect(probe?.overhang).toBeGreaterThan(0)
      expect(probe?.clipped).toBeLessThanOrEqual(0.5)
      expect(probe?.hitsDoor).toBe(true)
    })

    test('tv0-activate: a tap at the Details door outer overhang opens the sheet', async () => {
      const page = await open(PHONE, 'coarse')
      const point = await page.raw.evaluate(() => {
        const button = document.querySelector<HTMLElement>(
          '[data-testid="tv0-activate"] tbody tr [data-slot="table-expand"] button',
        )
        if (!button) return null
        button.scrollIntoView({ block: 'center', inline: 'nearest' })
        const r = button.getBoundingClientRect()
        const target = parseFloat(getComputedStyle(button, '::after').width)
        return { x: r.right + (target - r.width) / 4, y: r.top + r.height / 2 }
      })
      expect(point).not.toBeNull()
      await page.raw.mouse.click(point!.x, point!.y)
      await page.raw.waitForSelector('[role="dialog"]', { timeout: 3000 })
    })

    test('tv0-detail: a tap on the row opens the caller detail', async () => {
      const page = await open(PHONE)
      await page.raw.click('[data-testid="tv0-detail"] tbody tr [data-place="title"]')
      await page.raw.waitForSelector('[role="dialog"]')
    })

    for (const [id, door] of [
      ['tv0-activate', true],
      ['tv0-none', false],
    ] as const) {
      test(`${id}: ${door ? 'the Details door' : 'a tap on the row'} opens a sheet that lists the columns the row leaves out`, async () => {
        const page = await open(PHONE)
        await page.raw.click(
          door
            ? `[data-testid="${id}"] tbody tr [data-slot="table-expand"]`
            : `[data-testid="${id}"] tbody tr [data-place="title"]`,
        )
        await page.raw.waitForSelector('[role="dialog"]')
        const text = await page.raw.evaluate(
          () => document.querySelector('[role="dialog"]')?.textContent ?? '',
        )
        for (const header of HIDDEN_HEADERS) expect(text).toContain(header)
      })
    }
  })
})
