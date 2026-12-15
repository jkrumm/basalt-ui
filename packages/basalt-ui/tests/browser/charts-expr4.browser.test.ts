/**
 * The kit fixes of expression cycle 4 (`v3-expr-4-kit-fixes`) in real Chrome at 1800 and 390.
 * Asserted here because happy-dom has no geometry.
 *
 * The page is the gallery story `charts-expr4` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }
const VIEWPORTS: Viewport[] = [WIDE, PHONE]

async function open(viewport: Viewport, scheme?: 'dark'): Promise<LayoutPage> {
  const page = await openStory('charts-expr4', viewport, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="ex-fill"] svg')
  if (scheme === 'dark') {
    await page.raw.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  }
  await page.settle()
  return page
}

type Rect = { l: number; t: number; r: number; b: number }

const rectOf = (page: LayoutPage, selector: string): Promise<Rect> =>
  page.raw.evaluate((sel) => {
    const r = document.querySelector(sel)!.getBoundingClientRect()
    return { l: r.left, t: r.top, r: r.right, b: r.bottom }
  }, selector)

describe('chart kit fixes, expression cycle 4', () => {
  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name}`, () => {
      test('a fill chart fills its card box: nothing clipped at 390, no band at 1800', async () => {
        const page = await open(viewport)
        const box = await rectOf(page, '[data-testid="ex-fill"] [data-slot="chart-box"]')
        const svg = await rectOf(page, '[data-testid="ex-fill"] svg.ts-chart')
        const legend = await rectOf(
          page,
          '[data-testid="ex-fill"] [data-slot="chart-box"] [data-basalt-chart-legend]',
        )
        // Nothing of the plot or the legend leaves the clipping box.
        expect(svg.b).toBeLessThanOrEqual(box.b + 0.5)
        expect(legend.b).toBeLessThanOrEqual(box.b + 0.5)
        // The plot takes what the legend leaves: no empty band under the legend.
        expect(box.b - legend.b).toBeLessThanOrEqual(1)
        expect(legend.t - svg.b).toBeLessThanOrEqual(8)
        // The x axis is drawn: a tick label sits inside the box.
        const ticks = await page.raw.evaluate(
          () =>
            [...document.querySelectorAll('[data-testid="ex-fill"] svg text')].filter((t) =>
              /^\d+ \w+$|^\w+ \d+$/.test(t.textContent ?? ''),
            ).length,
        )
        expect(ticks).toBeGreaterThan(0)
      })

      test('a nine-character figure with a 30-character period fits without an ellipsis', async () => {
        const page = await open(viewport)
        const clipped = await page.raw.evaluate(() =>
          [...document.querySelectorAll('[data-testid="ex-figure"] [data-slot="chart-figure"] *')]
            .filter(
              (el) =>
                getComputedStyle(el).position !== 'absolute' && el.scrollWidth > el.clientWidth + 1,
            )
            .map((el) => el.textContent),
        )
        expect(clipped).toEqual([])
        const row = await rectOf(page, '[data-testid="ex-figure"] [data-slot="chart-figure"]')
        const inset = await rectOf(page, '[data-testid="ex-figure"] [data-slot="inset"]')
        expect(row.r).toBeLessThanOrEqual(inset.r + 0.5)
      })

      test('a StatCard and a DataTable are as tall loading as loaded', async () => {
        const page = await open(viewport)
        const height = async (id: string): Promise<number> => {
          const r = await rectOf(page, `[data-testid="${id}"]`)
          return r.b - r.t
        }
        expect(await height('ex-stat-loading')).toBeCloseTo(await height('ex-stat-ready'), 0)
        expect(await height('ex-table-loading')).toBeCloseTo(await height('ex-table-ready'), 0)
      })

      test('the ring of a hand-drawn list is inset, inside the list box', async () => {
        const page = await open(viewport)
        const ring = await page.raw.evaluate(() => {
          const el = document.querySelector('[data-testid="ex-ring-target"]') as HTMLElement
          el.focus({ focusVisible: true } as FocusOptions)
          const style = getComputedStyle(el)
          return {
            offset: Number.parseFloat(style.outlineOffset),
            width: Number.parseFloat(style.outlineWidth),
          }
        })
        expect(ring.width).toBeGreaterThan(0)
        expect(ring.offset).toBeLessThan(0)
      })
    })
  }
})
