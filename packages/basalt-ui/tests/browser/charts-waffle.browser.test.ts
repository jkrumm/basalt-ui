/**
 * `Waffle` (plan row loop-lib-waffle) in real Chrome at 1440 px: a hundred square cells in ten
 * columns that never overlap or leave the plot, a pointer on a cell reads its category and dims the
 * rest, and the arrow keys step through the categories.
 *
 * The page is the gallery story `charts-waffle` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { THREE } from '../layout/fixture/charts-waffle-data'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { DESKTOP_1440 } from './shared'

const CELL = 'rect[data-ts-key*=":unit:"]'
const CARD = '[data-testid="wf-three"]'

async function open(): Promise<LayoutPage> {
  const page = await openStory('charts-waffle', DESKTOP_1440, 'reduce', 'fine')
  await page.raw.waitForSelector(`${CARD} svg ${CELL}`)
  await page.settle()
  return page
}

const probe = (page: LayoutPage) =>
  page.raw.evaluate(
    ({ card, cell }) => {
      const svg = document.querySelector(`${card} svg.ts-chart`) as SVGSVGElement
      const plot = svg.getBoundingClientRect()
      return {
        plot: { l: plot.left, t: plot.top, r: plot.right, b: plot.bottom },
        cells: [...svg.querySelectorAll(cell)].map((el) => {
          const r = el.getBoundingClientRect()
          return {
            l: r.left,
            t: r.top,
            r: r.right,
            b: r.bottom,
            key: el.getAttribute('data-ts-key') ?? '',
          }
        }),
      }
    },
    { card: CARD, cell: CELL },
  )

describe('waffle', () => {
  test('three categories on ten by ten draw a hundred square cells inside the plot', async () => {
    const page = await open()
    const { cells, plot } = await probe(page)
    expect(cells).toHaveLength(100)
    expect(THREE.map((s) => cells.filter((c) => c.key.includes(`${s.id}:unit:`)).length)).toEqual([
      40, 31, 29,
    ])
    const columns = new Set(cells.map((c) => Math.round(c.l)))
    const rows = new Set(cells.map((c) => Math.round(c.t)))
    expect([columns.size, rows.size]).toEqual([10, 10])
    for (const [i, cell] of cells.entries()) {
      expect(Math.abs(cell.r - cell.l - (cell.b - cell.t)), cell.key).toBeLessThan(0.5)
      expect(cell.l, cell.key).toBeGreaterThanOrEqual(plot.l - 0.5)
      expect(cell.b, cell.key).toBeLessThanOrEqual(plot.b + 0.5)
      for (const other of cells.slice(i + 1))
        expect(
          cell.r <= other.l + 0.5 ||
            other.r <= cell.l + 0.5 ||
            cell.b <= other.t + 0.5 ||
            other.b <= cell.t + 0.5,
          `${cell.key} over ${other.key}`,
        ).toBe(true)
    }
  })

  test('a pointer on a cell reads its category and an arrow key steps on', async () => {
    const page = await open()
    const { cells } = await probe(page)
    // The first cell of the last category: a corner of its block, far from the point the engine anchors.
    const cell = cells.find((c) => c.key.includes('referral:unit:0'))!
    await page.raw.mouse.move((cell.l + cell.r) / 2, (cell.t + cell.b) / 2)
    const tooltip = () =>
      page.raw.evaluate(() => document.querySelector('.ts-chart-tooltip')?.textContent ?? '')
    await page.raw.waitForFunction(() =>
      document.querySelector('.ts-chart-tooltip')?.textContent?.includes('Referral'),
    )
    expect(await tooltip()).toContain('29%')
    await page.raw.mouse.move(0, 0)
    await page.raw.focus(`${CARD} svg.ts-chart`)
    await page.raw.keyboard.press('Home')
    const first = await tooltip()
    await page.raw.keyboard.press('ArrowRight')
    await page.raw.waitForFunction(
      (before) => document.querySelector('.ts-chart-tooltip')?.textContent !== before,
      first,
    )
  })
})
