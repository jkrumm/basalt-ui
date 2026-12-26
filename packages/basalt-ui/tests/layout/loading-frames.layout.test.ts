/**
 * Loading frames (expression cycle 11, `v3-expr-11-kit-fixes` 8; cycle 18 `v3-expr-18-kit-fixes` 1 and 2): a
 * loading `DataPanel` and `BarList` hold the height their ready frame has, and a `PageSummary` ends at its
 * ready height at both widths: a skeleton with no sentence is one headline line (n87, n91), one given its
 * expected sentence holds that sentence's box, and an error with its cause and Retry holds the line where
 * it fits; on a phone it wraps and grows, since a cut message says nothing (Issue 9441).
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  BUNDLE_CSS,
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  PHONE,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'loading-frames',
      css: join(FIXTURE_DIR, 'loading-frames.css'),
      entry: join(FIXTURE_DIR, 'loading-frames-fixture.tsx'),
      sheets: [join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css'), BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="ready-panel"] tbody tr')
  await page.settle()
  return page
}

type Heights = Record<string, number>

/** The height of each frame's root, keyed by `<frame>-<phase>`. */
const heights = (page: LayoutPage): Promise<Heights> =>
  page.raw.evaluate(() => {
    const roots: Record<string, string> = {
      panel: '[data-slot="data-panel"]',
      list: '[data-slot="bar-list"]',
      detail: '[data-slot="bar-list"]',
      summary: '[data-slot="page-summary"]',
      short: '[data-slot="page-summary"]',
      failed: '[data-slot="page-summary"]',
    }
    const out: Record<string, number> = {}
    for (const [name, selector] of Object.entries(roots)) {
      for (const phase of ['loading', 'ready']) {
        const frame = document.querySelector(`[data-testid="${phase}-${name}"] ${selector}`)
        out[`${name}-${phase}`] = frame ? frame.getBoundingClientRect().height : -1
      }
    }
    return out
  })

const FRAMES = ['panel', 'list', 'detail', 'summary', 'short', 'failed'] as const

layout('loading frames hold the height of their ready frame', () => {
  for (const viewport of [WIDE, PHONE]) {
    test(`loading and ready heights match at ${viewport.width}px`, async () => {
      const h = await heights(await open(viewport))
      const off = FRAMES.filter((name) => {
        const diff = h[`${name}-loading`]! - h[`${name}-ready`]!
        // A first loading frame of a card list has no card to measure: it is the tallest card (108 px) per
        // data row, so it may run one card taller than the 92 px no-meter list it shows, never shorter.
        if (name === 'panel' && viewport === PHONE) return diff < -0.5 || diff > 108
        // `failed` compares the wrapped error (in the loading slot) with the ready summary.
        if (name === 'failed' && viewport === PHONE) return diff < -0.5
        return Math.abs(diff) >= 0.5
      })
      expect(
        off.map((name) => `${name} loading ${h[`${name}-loading`]} ready ${h[`${name}-ready`]}`),
      ).toEqual([])
    })

    test(`a detail row's bar groups with its own text at ${viewport.width}px`, async () => {
      const page = await open(viewport)
      const gaps = await page.raw.evaluate(() => {
        const rows = [
          ...document.querySelectorAll('[data-testid="ready-detail"] [data-slot="bar-list-row"]'),
        ]
        const box = (row: Element, slot: string): DOMRect =>
          row.querySelector(`[data-slot="bar-list-${slot}"]`)!.getBoundingClientRect()
        return rows.slice(0, -1).map((row, i) => ({
          own: box(row, 'track').top - box(row, 'detail').bottom,
          next: box(rows[i + 1]!, 'label').top - box(row, 'track').bottom,
        }))
      })
      expect(gaps).toHaveLength(7)
      expect(gaps.filter((gap) => gap.next < gap.own * 2)).toEqual([])
    })
  }
})
