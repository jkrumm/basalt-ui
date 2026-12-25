/**
 * The charts contract additions of expression cycle 4 (`v3-expr-4-contract`) in real Chrome at 1800
 * and 390: a custom mark places three labels through `chartLabels.place` at the plot pixels
 * `plot.x`/`plot.y` give, clear of every dot; an x-range zone with a y bound and a caption draws
 * over a time axis and over a log axis. Asserted here because happy-dom has no geometry.
 *
 * The page is the gallery story `charts-contract` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }
const VIEWPORTS: Viewport[] = [WIDE, PHONE]

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openStory('charts-contract', viewport, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="cc-zone-log"] svg')
  await page.settle()
  return page
}

type Rect = { l: number; t: number; r: number; b: number }

const meets = (a: Rect, b: Rect): boolean => !(a.r <= b.l || a.l >= b.r || a.b <= b.t || a.t >= b.b)

/** Every element matching `selector` inside the chart of `testid`, as screen rects. */
const rects = (page: LayoutPage, testid: string, selector: string): Promise<Rect[]> =>
  page.raw.evaluate(
    ({ id, sel }) =>
      [...document.querySelectorAll(`[data-testid="${id}"] svg.ts-chart ${sel}`)].map((e) => {
        const r = e.getBoundingClientRect()
        return { l: r.left, t: r.top, r: r.right, b: r.bottom }
      }),
    { id: testid, sel: selector },
  )

/** The plot area: the clip rect of the marks group, on screen. */
const plotRect = (page: LayoutPage, testid: string): Promise<Rect> =>
  page.raw.evaluate((id) => {
    const svg = document.querySelector(`[data-testid="${id}"] svg.ts-chart`)!
    const clip = svg.querySelector('clipPath rect') as SVGRectElement
    const m = (svg.querySelector('g[data-ts-key="marks"]') as SVGGElement).getScreenCTM()!
    const x = clip.x.baseVal.value
    const y = clip.y.baseVal.value
    return {
      l: m.e + m.a * x,
      t: m.f + m.d * y,
      r: m.e + m.a * (x + clip.width.baseVal.value),
      b: m.f + m.d * (y + clip.height.baseVal.value),
    }
  }, testid)

const captionRect = (page: LayoutPage, testid: string, label: string): Promise<Rect | null> =>
  page.raw.evaluate(
    ({ id, text }) => {
      const hit = [...document.querySelectorAll(`[data-testid="${id}"] svg text`)].find(
        (t) => t.textContent === text,
      )
      if (!hit) return null
      const r = hit.getBoundingClientRect()
      return { l: r.left, t: r.top, r: r.right, b: r.bottom }
    },
    { id: testid, text: label },
  )

describe('charts contract additions', () => {
  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name}`, () => {
      test('a custom mark places three labels through chartLabels, clear of every dot', async () => {
        const page = await open(viewport)
        const found = await Promise.all(
          ['Weekly digest', 'Receipts', 'Promo blast'].map((t) =>
            captionRect(page, 'cc-labels', t),
          ),
        )
        const labels = found.filter((r): r is Rect => r !== null)
        const dots = await rects(page, 'cc-labels', 'g[data-ts-key="d"] circle')
        const plot = await plotRect(page, 'cc-labels')
        expect(dots.length).toBe(12)
        expect(labels.length).toBe(3)
        for (const label of labels) {
          for (const dot of dots) expect(meets(label, dot)).toBe(false)
          expect(label.l).toBeGreaterThanOrEqual(plot.l - 0.5)
          expect(label.r).toBeLessThanOrEqual(plot.r + 0.5)
          expect(label.t).toBeGreaterThanOrEqual(plot.t - 0.5)
          expect(label.b).toBeLessThanOrEqual(plot.b + 0.5)
        }
        // Two labels may touch at a corner within a pixel: the engine places their ink, a text box is a line taller.
        const shrunk = (r: Rect): Rect => ({ l: r.l + 1, t: r.t + 1, r: r.r - 1, b: r.b - 1 })
        for (let i = 0; i < labels.length; i++)
          for (let j = i + 1; j < labels.length; j++)
            expect(meets(shrunk(labels[i]!), shrunk(labels[j]!))).toBe(false)
      })

      for (const [id, caption] of [
        ['cc-zone-time', 'Best window'],
        ['cc-zone-log', 'Mute'],
      ] as const)
        test(`${id}: an x zone is bounded on x and y and carries its caption`, async () => {
          const page = await open(viewport)
          const plot = await plotRect(page, id)
          const [zone] = await rects(page, id, 'g[data-ts-key="xzone-0"] rect')
          expect(zone).toBeDefined()
          const z = zone!
          // Bounded on x: it starts inside the plot; bounded on y: it stops short of the top.
          expect(z.l).toBeGreaterThan(plot.l + 1)
          expect(z.r).toBeLessThanOrEqual(plot.r + 0.5)
          expect(z.t).toBeGreaterThan(plot.t + 1)
          expect(Math.abs(z.b - plot.b)).toBeLessThan(1)
          const label = await captionRect(page, id, caption)
          expect(label).not.toBeNull()
          const l = label!
          // Under the zone's top edge, or above it where a line crosses the corner (cycle 13: a caption
          // is never struck through), inside the plot, starting at or after the zone's start.
          expect(l.t >= z.t - 0.5 || l.b <= z.t + 0.5).toBe(true)
          expect(l.l).toBeGreaterThanOrEqual(z.l - 0.5)
          expect(l.r).toBeLessThanOrEqual(plot.r + 0.5)
        })
    })
  }
})
