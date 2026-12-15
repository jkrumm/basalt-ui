/**
 * Bar value labels (`Series.values`, `Series.highlight`) in real Chrome at 1800 and 390: ten long
 * category names, one highlighted bar. No two labels overlap and each lies inside the plot; the
 * highlighted bar keeps its label at 390 and all ten are drawn at 1800.
 *
 * The page is the gallery story `charts-bar-values` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }
const VIEWPORTS: Viewport[] = [WIDE, PHONE]

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openStory('charts-bar-values', viewport, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-ts-key^="bar-values-"]')
  await page.settle()
  return page
}

type Box = { left: number; top: number; right: number; bottom: number }
type Drawn = { labels: { text: string; box: Box }[]; plot: Box }

/** Every value label's box and the plot's, in page px. */
const drawn = (page: LayoutPage): Promise<Drawn> =>
  page.raw.evaluate(() => {
    const svg = document.querySelector<SVGSVGElement>('[data-testid="bars"] svg.ts-chart')!
    const frame = svg.getBoundingClientRect()
    const view = svg.viewBox.baseVal
    const scale = view.width > 0 ? frame.width / view.width : 1
    const clip = svg.querySelector('clipPath rect')!
    const at = (name: string): number => Number(clip.getAttribute(name))
    const box = (r: DOMRect): Box => ({
      left: r.left,
      top: r.top,
      right: r.right,
      bottom: r.bottom,
    })
    return {
      plot: {
        left: frame.left + at('x') * scale,
        top: frame.top + at('y') * scale,
        right: frame.left + (at('x') + at('width')) * scale,
        bottom: frame.top + (at('y') + at('height')) * scale,
      },
      labels: [...svg.querySelectorAll<SVGTextElement>('[data-ts-key^="bar-values-"] text')].map(
        (el) => ({ text: el.textContent ?? '', box: box(el.getBoundingClientRect()) }),
      ),
    }
  })

/** A DOM text box is the face's line box (15px for Nunito at 11px), taller than the placer's 1.2 box: that leading holds no ink. */
const LEADING = 1

const meets = (a: Box, b: Box): boolean =>
  a.left < b.right && b.left < a.right && a.top + LEADING < b.bottom && b.top + LEADING < a.bottom

describe('bar value labels', () => {
  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name}`, () => {
      test('no two labels overlap and each lies inside the plot', async () => {
        const page = await open(viewport)
        const { labels, plot } = await drawn(page)
        expect(labels.length).toBeGreaterThan(0)
        for (const [i, a] of labels.entries()) {
          expect(a.box.left, a.text).toBeGreaterThanOrEqual(plot.left - 0.5)
          expect(a.box.right, a.text).toBeLessThanOrEqual(plot.right + 0.5)
          expect(a.box.top, a.text).toBeGreaterThanOrEqual(plot.top - 0.5)
          expect(a.box.bottom, a.text).toBeLessThanOrEqual(plot.bottom + 0.5)
          for (const b of labels.slice(i + 1)) expect(meets(a.box, b.box), a.text).toBe(false)
        }
      })
    })
  }

  test('the highlighted bar keeps its label at 390', async () => {
    const page = await open(PHONE)
    const { labels } = await drawn(page)
    expect(labels.map((l) => l.text)).toContain('760 ms')
  })

  test('all ten labels are drawn at 1800', async () => {
    const page = await open(WIDE)
    const { labels } = await drawn(page)
    expect(labels).toHaveLength(10)
  })
})
