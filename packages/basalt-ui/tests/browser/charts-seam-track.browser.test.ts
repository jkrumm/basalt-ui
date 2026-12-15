/**
 * A waterfall drawn on an HTML track through the geometry seam (`v3-expr-2-seam-tracks`), in real
 * Chrome at 390 and 1800 px, both schemes for the paint checks. Asserted here because happy-dom has
 * no geometry: every shown tick label is one line inside the track, the end tick sits flush with
 * the track's end, no two shown tick labels touch, no drawn gridline crosses a row label, every row
 * label stays inside its track, the legend row draws its four swatch shapes, the wider page shows
 * more ticks, and nothing pushes the page sideways.
 *
 * The page is the gallery story `charts-seam-track` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

const WIDE_1800: Viewport = { name: 'wide desktop', width: 1800, height: 1200 }
const VIEWPORTS: Viewport[] = [PHONE, WIDE_1800]

async function open(viewport: Viewport, scheme?: 'dark'): Promise<LayoutPage> {
  const page = await openStory('charts-seam-track', viewport, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="st-card"] [data-track]')
  if (scheme === 'dark') {
    await page.raw.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  }
  await page.settle()
  return page
}

type R = { l: number; t: number; r: number; b: number; h: number }

type Probe = {
  axis: R
  ticks: (R & { text: string; fontSize: number })[]
  rows: { track: R; labels: (R & { text: string })[]; lines: R[] }[]
  swatches: string[]
}

/** Every shown box in the fixture: the axis and its ticks, each row's track, labels and lines. */
const probe = (page: LayoutPage): Promise<Probe> =>
  page.raw.evaluate(() => {
    const box = (el: Element) => {
      const r = el.getBoundingClientRect()
      return { l: r.left, t: r.top, r: r.right, b: r.bottom, h: r.height }
    }
    const shown = (el: Element) => getComputedStyle(el).display !== 'none'
    const root = document.querySelector('[data-testid="st-card"]')!
    const axisEl = root.querySelector('[data-axis]')!
    return {
      axis: box(axisEl),
      ticks: [...axisEl.querySelectorAll('[data-tick]')].filter(shown).map((el) => ({
        ...box(el),
        text: el.textContent ?? '',
        fontSize: Number.parseFloat(getComputedStyle(el).fontSize),
      })),
      rows: [...root.querySelectorAll('[data-track]')].map((track) => ({
        track: box(track),
        labels: [...track.querySelectorAll('[data-row-label]')].map((el) => ({
          ...box(el),
          text: el.textContent ?? '',
        })),
        lines: [...track.querySelectorAll('[data-gridline]')].filter(shown).map(box),
      })),
      swatches: [...root.querySelectorAll('[data-slot="chart-legend"] span[aria-hidden="true"]')]
        .filter(shown)
        .map((el) => {
          const s = getComputedStyle(el)
          const round = s.borderTopLeftRadius === '50%'
          const open = Number.parseFloat(s.borderTopWidth) > 0
          return round ? (open ? 'ring' : 'dot') : open ? 'hollow' : 'bar'
        }),
    }
  })

describe('seam track', () => {
  const counts: Record<string, number> = {}

  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name} ${viewport.width}`, () => {
      test('every shown tick is one line inside the track, the end tick flush with its end', async () => {
        const page = await open(viewport)
        const { axis, ticks } = await probe(page)
        counts[viewport.name] = ticks.length
        expect(ticks.length).toBeGreaterThanOrEqual(2)
        for (const t of ticks) {
          expect(t.h, `"${t.text}" wraps`).toBeLessThan(t.fontSize * 2)
          expect(t.l).toBeGreaterThanOrEqual(axis.l - 0.5)
          expect(t.r).toBeLessThanOrEqual(axis.r + 0.5)
        }
        const end = ticks.at(-1)!
        expect(end.text).toBe('9 s')
        expect(end.r).toBeCloseTo(axis.r, 0)
        expect(ticks[0]!.l).toBeCloseTo(axis.l, 0)
      })

      test('no two shown tick labels touch', async () => {
        const page = await open(viewport)
        const { ticks } = await probe(page)
        const sorted = ticks.toSorted((a, b) => a.l - b.l)
        for (let i = 1; i < sorted.length; i++) {
          expect(sorted[i]!.l, `${sorted[i - 1]!.text} | ${sorted[i]!.text}`).toBeGreaterThan(
            sorted[i - 1]!.r,
          )
        }
      })

      test('no drawn gridline crosses a row label, and every row label stays in its track', async () => {
        const page = await open(viewport)
        const { rows } = await probe(page)
        const labelled = rows.filter((row) => row.labels.length > 0)
        expect(labelled.length).toBeGreaterThan(0)
        for (const row of rows) {
          for (const label of row.labels) {
            expect(label.l).toBeGreaterThanOrEqual(row.track.l - 0.5)
            expect(label.r).toBeLessThanOrEqual(row.track.r + 0.5)
            for (const line of row.lines) {
              const crosses = line.r > label.l && line.l < label.r
              expect(crosses, `a gridline at ${line.l} crosses "${label.text}"`).toBe(false)
            }
          }
        }
        // The rows still draw gridlines where no label sits.
        expect(rows.some((row) => row.lines.length > 0)).toBe(true)
      })

      test('the legend row draws the bar, hollow, dot and ring swatch shapes', async () => {
        const page = await open(viewport)
        const { swatches } = await probe(page)
        expect([...new Set(swatches)].toSorted()).toEqual(['bar', 'dot', 'hollow', 'ring'])
      })

      test('nothing pushes the page sideways', async () => {
        const page = await open(viewport)
        const over = await page.raw.evaluate(
          (width) => document.documentElement.scrollWidth - width,
          page.viewport.width,
        )
        expect(over).toBeLessThanOrEqual(0.5)
      })
    })
  }

  test('the wide page shows more ticks than the phone', async () => {
    for (const viewport of VIEWPORTS) {
      const page = await open(viewport)
      counts[viewport.name] = (await probe(page)).ticks.length
    }
    expect(counts[WIDE_1800.name]!).toBeGreaterThan(counts[PHONE.name]!)
  })
})
