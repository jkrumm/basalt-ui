/**
 * A `RowList` row with a mark, a chart, a status and a value, and a `StatCell` of meter rows, stay on
 * one line in a 320 px and a 640 px box: the label and the value are whole, the chart and the meter
 * give way. A tile's title, subtitle and foot line wrap at 320 px, so none is cut.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  BUNDLE_CSS,
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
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
const WIDE: Viewport = { name: 'wide', width: 900, height: 1000 }

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'row-slots',
      css: join(FIXTURE_DIR, 'row-slots.css'),
      entry: join(FIXTURE_DIR, 'row-slots-fixture.tsx'),
      sheets: [BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

async function open(): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, WIDE, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="w640"] [data-slot="mini-bars"]')
  await page.settle()
  return page
}

const measure = (page: LayoutPage, box: string) =>
  page.raw.evaluate((id) => {
    const root = document.querySelector(`[data-testid="${id}"]`)!
    const all = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)]
    const rect = (el: Element) => el.getBoundingClientRect()
    const cut = (el: HTMLElement) => el.scrollWidth > el.clientWidth
    const scroll = root.querySelector<HTMLElement>('[data-slot="list-scroll"]')!
    return {
      overflows: scroll.scrollWidth > scroll.clientWidth,
      rowHeights: all('[data-slot="row-list-row"]').map((el) => rect(el).height),
      cutLabels: all('[data-slot="row-list-label"]').filter(cut).length,
      cutValues: all('[data-slot="row-list-value"]').filter(cut).length,
      charts: all('[data-slot="row-list-chart"]').map((el) => ({
        left: rect(el).left,
        width: rect(el).width,
      })),
      statRowHeights: all('[data-slot="stat-row"]').map((el) => rect(el).height),
      cutStats: all('[data-slot="stat-row"] span.truncate').filter(cut).length,
      meters: all('[data-slot="stat-row-meter"]').map((el) => ({
        left: rect(el).left,
        width: rect(el).width,
      })),
    }
  }, box)

const spread = (values: readonly number[]): number => Math.max(...values) - Math.min(...values)

layout('a row with a mark, a chart and a meter stays on one line', () => {
  for (const [box, chart] of [
    ['w320', 40],
    ['w640', 96],
  ] as const) {
    test(box, async () => {
      const page = await open()
      const got = await measure(page, box)
      expect(got.overflows).toBe(false)
      expect(got.cutLabels).toBe(0)
      expect(got.cutValues).toBe(0)
      expect(got.cutStats).toBe(0)
      // One line per row: the two-line row (a detail) is the only taller one.
      expect(got.rowHeights).toHaveLength(3)
      expect(Math.max(...got.rowHeights)).toBeLessThanOrEqual(48)
      expect(got.charts).toHaveLength(3)
      expect(spread(got.charts.map((c) => c.left))).toBeLessThan(0.5)
      for (const c of got.charts) expect(c.width).toBeGreaterThanOrEqual(chart)
      expect(got.statRowHeights).toEqual([20, 20, 20])
      expect(got.meters).toHaveLength(3)
      expect(spread(got.meters.map((m) => m.left))).toBeLessThan(0.5)
      expect(spread(got.meters.map((m) => m.width))).toBeLessThan(0.5)
    })
  }
})

layout('a tile wraps a long caption and foot line', () => {
  test('nothing is cut at 320 px', async () => {
    const page = await open()
    const got = await page.raw.evaluate(() => {
      const texts = [
        ...document.querySelectorAll<HTMLElement>(
          '[data-testid="tiles"] :is([data-slot="stat-caption"], [data-slot="stat-foot"]) p',
        ),
      ]
      const cells = [
        ...document.querySelectorAll<HTMLElement>('[data-testid="tiles"] [data-slot="stat-cell"]'),
      ]
      return {
        texts: texts.length,
        cut: texts.filter(
          (el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
        ).length,
        heights: cells.map((el) => el.getBoundingClientRect().height),
      }
    })
    expect(got.texts).toBe(5)
    expect(got.cut).toBe(0)
    expect(spread(got.heights)).toBeLessThan(0.5)
  })
})
