/**
 * The small marks in real Chrome (Issue 3614, docs/v3/issues/reach/reach-marks.json): the
 * small-marks section of the playground's `/charts` (`demo/charts/small-marks.tsx`). At 1800 each mark draws once in a table cell and once in a stat
 * tile, light and dark, with a name; the arrow keys walk a tracker and its readout follows, in the
 * tile and in the cell; axe finds nothing serious; at 390 nothing overflows. `MARKS_FRAMES=<dir>`
 * writes the frames.
 *
 * Fixture: `../layout/kit-marks-fixture.jsx`, its sheet `../layout/kit-marks.css`.
 */
import { describe, expect, test } from 'vitest'
// @ts-expect-error Vite's `?raw` import has no declaration under the package's tsconfig.
import axeSource from '../../../../node_modules/axe-core/axe.min.js?raw'
import { PHONE } from './shared'
import type { Viewport } from './shared'
import { openStory, expectNoHorizontalOverflow } from './page'
import type { LayoutPage } from './page'

const DESKTOP: Viewport = { name: 'shot 1800', width: 1800, height: 1500 }
const FRAMES_DIR = process.env['MARKS_FRAMES']

const STORY = 'kit-marks'

async function open(viewport: Viewport, scheme: 'light' | 'dark' = 'light'): Promise<LayoutPage> {
  const page = await openStory(STORY, viewport, 'reduce', viewport.width <= 390 ? 'coarse' : 'fine')
  await page.raw.waitForSelector('[data-shot="marks-campaigns"] tbody tr')
  if (scheme === 'dark') {
    await page.raw.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
    await page.raw.waitForTimeout(300)
  }
  await page.settle()
  return page
}

const frame = async (page: LayoutPage, name: string): Promise<void> => {
  if (FRAMES_DIR === undefined) return
  await page.raw.screenshot({ path: `${FRAMES_DIR}/${name}.png`, fullPage: true })
}

/** The marks of one place: how many of each kind draw with a box, and the names that are empty. */
const marksIn = (page: LayoutPage, scope: string): Promise<Record<string, number>> =>
  page.raw.evaluate((root) => {
    const count: Record<string, number> = {}
    const add = (kind: string): void => {
      count[kind] = (count[kind] ?? 0) + 1
    }
    for (const area of document.querySelectorAll(root)) {
      for (const el of area.querySelectorAll<HTMLElement>(
        '[data-slot="mini-bars"],[data-slot="sparkline"],[data-slot="meter"],[data-slot="ring"]',
      )) {
        const box = el.getBoundingClientRect()
        if (box.width < 12 || box.height < 4) continue
        if ((el.getAttribute('aria-label') ?? '') === '') add('unnamed')
        const slot = el.dataset['slot']!
        if (slot === 'mini-bars') add(el.querySelector('[data-form]')!.getAttribute('data-form')!)
        else if (slot === 'meter') {
          if (el.dataset['form'] !== undefined) add(el.dataset['form'])
          else if (el.querySelector('[data-meter-target]') !== null) add('bullet')
        } else if (slot === 'sparkline') {
          if (
            el.querySelector('[data-slot="spark-compare"]') !== null &&
            el.querySelector('[data-slot="spark-threshold"]') !== null &&
            el.querySelector('[data-slot="spark-breach"]') !== null
          )
            add('threshold')
        } else add(slot)
      }
    }
    return count
  }, scope)

const KINDS = ['capsules', 'bullet', 'ticks', 'segments', 'parts', 'bars', 'threshold'] as const

describe('the small marks at 1800', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`each mark draws in a table cell and in a stat tile, ${scheme}`, async () => {
      const page = await open(DESKTOP, scheme)
      await frame(page, `marks-${scheme}`)
      const tiles = await marksIn(page, '[data-slot="stat-card"]')
      const cells = await marksIn(page, '[data-slot="table-root"] tbody')
      for (const kind of KINDS) {
        expect(tiles[kind] ?? 0, `${kind} in a tile`).toBeGreaterThan(0)
        expect(cells[kind] ?? 0, `${kind} in a cell`).toBeGreaterThan(0)
      }
      expect(tiles['unnamed'] ?? 0).toBe(0)
      expect(cells['unnamed'] ?? 0).toBe(0)
      // mini bars with a delta: the change sits beside the cell's bars and in the tile's head row
      const deltas = await page.raw.evaluate(() => ({
        cell: document.querySelectorAll(
          '[data-shot="marks-campaigns"] [data-slot="table-spark-reading"]',
        ).length,
        text: document.querySelector('[data-shot="marks-campaigns"] tbody')?.textContent ?? '',
      }))
      expect(deltas.cell).toBe(4)
      expect(deltas.text).toContain('+5%')
      expectNoHorizontalOverflow(await page.horizontalOverflow(), 'kit-marks', DESKTOP)
    })

    test(`axe finds nothing serious or critical, ${scheme}`, async () => {
      const page = await open(DESKTOP, scheme)
      await page.raw.addScriptTag({ content: axeSource })
      const violations = await page.raw.evaluate(async () => {
        const axe = (
          window as unknown as {
            axe: { run: () => Promise<{ violations: { id: string; impact: string }[] }> }
          }
        ).axe
        const result = await axe.run()
        return result.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => v.id)
      })
      expect(violations).toEqual([])
    })
  }

  test('arrow keys walk a tracker row in a tile and its readout line follows', async () => {
    const page = await open(DESKTOP)
    const tile = '[data-slot="stat-card"]:has([data-form="capsules"])'
    const textOf = (selector: string): Promise<string> =>
      page.raw.evaluate((sel) => document.querySelector(sel)?.textContent ?? '', selector)
    const reading = (): Promise<string> => textOf(`${tile} [data-slot="chart-readout"]`)
    expect(await textOf(tile)).toContain('16 of 20')
    await page.raw.focus(`${tile} [data-slot="mini-bars"]`)
    await page.raw.keyboard.press('End')
    await page.settle()
    expect(await reading()).toContain('Failed')
    expect(await reading()).toContain('13:30')
    await page.raw.keyboard.press('Home')
    await page.settle()
    expect(await reading()).toContain('Succeeded')
    expect(await reading()).toContain('18:30')
    await page.raw.keyboard.press('ArrowRight')
    await page.settle()
    expect(await reading()).toContain('19:30')
    // The figure is the answer and stays while the strip is walked.
    expect(await textOf(tile)).toContain('16 of 20')
    const dimmed = await page.raw.evaluate((root) => {
      const items = [...document.querySelectorAll<HTMLElement>(`${root} [data-index]`)]
      return items.filter((item) => Number(getComputedStyle(item).opacity) < 1).length
    }, tile)
    expect(dimmed).toBe(19)
    await frame(page, 'marks-walked')
  })

  test('arrow keys walk a tracker in a table row and the figure beside it follows', async () => {
    const page = await open(DESKTOP)
    const cell = '[data-shot="marks-jobs"] tbody tr:first-child'
    const figure = (): Promise<string> =>
      page.raw.evaluate(
        (root) =>
          document.querySelector(`${root} [data-slot="table-spark-reading"]`)?.textContent ?? '',
        cell,
      )
    await page.raw.focus(`${cell} [data-slot="mini-bars"]`)
    await page.raw.keyboard.press('Home')
    await page.settle()
    expect(await figure()).toBe('Succeeded · 18:30')
    await page.raw.keyboard.press('End')
    await page.settle()
    expect(await figure()).toBe('Failed · 13:30')
    await page.raw.keyboard.press('ArrowLeft')
    await page.settle()
    expect(await figure()).toBe('Failed · 12:30')
    // the row kept the focus: the arrows stayed the strip's
    expect(
      await page.raw.evaluate(() => document.activeElement?.getAttribute('data-slot') ?? ''),
    ).toBe('mini-bars')
    await frame(page, 'marks-walked-cell')
  })
})

describe('the small marks at 390', () => {
  test('nothing overflows', async () => {
    const page = await open(PHONE)
    await frame(page, 'marks-phone')
    expectNoHorizontalOverflow(await page.horizontalOverflow(), 'kit-marks', PHONE)
  })
})
