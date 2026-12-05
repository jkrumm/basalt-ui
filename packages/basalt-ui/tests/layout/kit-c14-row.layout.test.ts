/**
 * Expression cycle 14 contract (1), one height for the cards of a row (n64 .16, n65 .25; Spec
 * artifact_01a1f6fb, Issue 2500): in a CardGrid row a ChartCard, a DataPanel and a StatCard end at one
 * height, the shorter card growing its body; at 390 the stacked cards keep their own heights.
 * Fixture: `fixture/kit-c14-row-fixture.tsx`.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { FixtureSpec } from './fixture/spec'
import { buildExpr12Document } from './expr12-support'
import type { Expr12Document } from './expr12-support'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const EMPTY_SPEC = { sections: [] } as FixtureSpec
const DESKTOP: Viewport = { name: 'desktop', width: 1800, height: 1200 }
type Rect = {
  top: number
  bottom: number
  left: number
  right: number
  height: number
  width: number
}

let doc: Expr12Document | undefined
beforeAll(async () => {
  doc = await buildExpr12Document('row', 'c14')
})
afterAll(() => doc?.cleanup())

/** The rect of the first element matching each selector, or `null`. */
const rects = (page: LayoutPage, selectors: readonly string[]): Promise<(Rect | null)[]> =>
  page.raw.evaluate(
    (all: string[]) =>
      all.map((s) => {
        const el = document.querySelector(s)
        if (el === null) return null
        const r = el.getBoundingClientRect()
        return {
          top: r.top,
          bottom: r.bottom,
          left: r.left,
          right: r.right,
          height: r.height,
          width: r.width,
        }
      }),
    selectors as string[],
  ) as Promise<(Rect | null)[]>

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, doc!.path, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="c14-lone-chart"] svg.ts-chart')
  await page.settle()
  return page
}

const card = (id: string, slot: string): string => `[data-testid="${id}"] > [data-slot="${slot}"]`
const box = (id: string): string => `[data-testid="${id}"] [data-slot="chart-box"]`

layout('cards of one grid row end at one height', () => {
  test('at 1800 a ChartCard beside a taller DataPanel grows its chart box to the row', async () => {
    const page = await open(DESKTOP)
    const [chart, panel, grown, lone] = await rects(page, [
      card('c14-row-panel-chart', 'chart-card'),
      card('c14-row-panel-table', 'data-panel'),
      box('c14-row-panel-chart'),
      box('c14-lone-chart'),
    ])
    expect(chart!.top).toBeCloseTo(panel!.top, 0)
    expect(Math.abs(chart!.bottom - panel!.bottom)).toBeLessThanOrEqual(1)
    expect(grown!.height).toBeGreaterThan(lone!.height + 20)
  })

  test('at 1800 a StatCard beside a ChartCard ends level with it', async () => {
    const page = await open(DESKTOP)
    const [stat, chart] = await rects(page, [
      card('c14-row-stat-card', 'stat-card') + ' > [data-slot="card"]',
      card('c14-row-stat-chart', 'chart-card') + ' > [data-slot="card"]',
    ])
    expect(Math.abs(stat!.bottom - chart!.bottom)).toBeLessThanOrEqual(1)
  })

  test('at 1800 a DataPanel shorter than its ChartCard grows its body and ends level', async () => {
    const page = await open(DESKTOP)
    const [chart, panel] = await rects(page, [
      card('c14-row-short-chart', 'chart-card') + ' > [data-slot="card"]',
      card('c14-row-short-table', 'data-panel') + ' > [data-slot="card"]',
    ])
    expect(Math.abs(chart!.bottom - panel!.bottom)).toBeLessThanOrEqual(1)
  })

  test('at 390 the stacked cards keep their own heights', async () => {
    const page = await open(PHONE)
    const [inRow, lone] = await rects(page, [box('c14-row-panel-chart'), box('c14-lone-chart')])
    expect(Math.abs(inRow!.height - lone!.height)).toBeLessThanOrEqual(1)
  })
})

/** The card of every `fill-cell` of one host, as rounded rects. */
const cards = (page: LayoutPage, host: string): Promise<{ top: number; bottom: number }[]> =>
  page.raw.evaluate(
    (sel: string) =>
      [...document.querySelectorAll(sel)].map((el) => {
        const r = el.getBoundingClientRect()
        return { top: Math.round(r.top), bottom: Math.round(r.bottom) }
      }),
    `[data-testid="${host}"] [data-testid="fill-cell"] > [data-slot="card"]`,
  ) as Promise<{ top: number; bottom: number }[]>

/** How many cards each row holds, top to bottom. */
const perRow = (boxes: readonly { top: number }[]): number[] =>
  [...new Set(boxes.map((b) => b.top))].map((top) => boxes.filter((b) => b.top === top).length)

layout('a card fills its cell and no card is left alone', () => {
  test('three wrapped Cards of unequal content end at one bottom edge', async () => {
    const page = await open(DESKTOP)
    const boxes = await cards(page, 'fill-row')
    expect(perRow(boxes)).toEqual([3])
    expect(new Set(boxes.map((b) => b.bottom)).size).toBe(1)
  })

  test('three cards where two fit take one row each', async () => {
    const page = await open(DESKTOP)
    expect(perRow(await cards(page, 'fill-two'))).toEqual([1, 1, 1])
  })

  test('a quarter pixel under the width for three still takes one row each', async () => {
    const page = await open(DESKTOP)
    expect(perRow(await cards(page, 'fill-edge'))).toEqual([1, 1, 1])
  })

  test('3 to 8 cards strand none under a fuller row at any width around a column threshold', async () => {
    const page = await open(DESKTOP)
    const stranded = await page.raw.evaluate(() => {
      const found: string[] = []
      for (let count = 3; count <= 8; count++) {
        const host = document.querySelector<HTMLElement>(`[data-testid="fill-sweep-${count}"]`)!
        const cells = [...host.querySelectorAll<HTMLElement>('[data-testid="fill-cell"]')]
        // `k` narrow tracks (240 px) and their 12 px gaps, a pixel either side.
        for (let k = 2; k <= count; k++) {
          for (let off = -1; off <= 1; off += 0.125) {
            host.style.width = `${k * 252 - 12 + off}px`
            const tops = cells.map((cell) => Math.round(cell.getBoundingClientRect().top))
            const rows = [...new Set(tops)].map((top) => tops.filter((t) => t === top).length)
            if (rows.at(-1) === 1 && rows[0]! > 1) found.push(`${count}@${host.style.width}`)
          }
        }
        host.style.width = ''
      }
      return found
    })
    expect(stranded).toEqual([])
  })

  test('four cards where three fit take two per row', async () => {
    const page = await open(DESKTOP)
    expect(perRow(await cards(page, 'fill-three'))).toEqual([2, 2])
  })

  test('a centred lone card with fill={false} keeps its content height', async () => {
    const page = await open(DESKTOP)
    const [centred] = await rects(page, ['[data-testid="fill-centred"] [data-slot="card"]'])
    expect(centred!.height).toBeLessThan(100)
  })

  test('a card under a sized parent is never shorter than its content', async () => {
    const page = await open(DESKTOP)
    const [short] = await rects(page, ['[data-testid="fill-short"] > [data-slot="card"]'])
    expect(short!.height).toBeGreaterThan(80)
  })

  test('a wrapped RowList fills the row; an own height and a stack keep theirs', async () => {
    const page = await open(DESKTOP)
    const [tall, list, own, upper, lower, stack] = await rects(page, [
      '[data-testid="fill-tall"]',
      '[data-testid="fill-list"] [data-slot="card"]',
      '[data-testid="fill-own"] > [data-slot="card"]',
      '[data-testid="fill-stack"] > :first-child',
      '[data-testid="fill-stack"] > :last-child',
      '[data-testid="fill-stack"]',
    ])
    expect(Math.abs(list!.bottom - tall!.bottom)).toBeLessThanOrEqual(1)
    expect(own!.height).toBeCloseTo(80, 0)
    expect(upper!.height + lower!.height).toBeLessThan(stack!.height / 2)
    expect(lower!.bottom).toBeLessThanOrEqual(stack!.bottom)
  })
})
