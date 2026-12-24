/**
 * The three chart-axis props of `v3-expr-3-kit-fixes`, in real Chrome at 390 px: band `x.ticks` keeps
 * the first and the last label with no two overlapping, a rule `at: 'start'` falls between two bars,
 * a capping `y.domain` function spreads the normal dots and draws one off-scale caret on the top edge, and
 * `y.format` writes the tick text. Asserted here because happy-dom has no geometry.
 *
 * The page is the gallery story `charts-axes` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

async function open(viewport: Viewport, scheme?: 'dark'): Promise<LayoutPage> {
  const page = await openStory('charts-axes', viewport, 'reduce')
  await page.raw.waitForSelector('[data-testid="ax-format"] svg')
  if (scheme === 'dark') {
    await page.raw.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  }
  await page.settle()
  return page
}

type Box = { l: number; r: number; t: number; b: number; text: string }

/** The boxes of every element matching `selector` inside the chart box `id`, left to right. */
const boxes = (page: LayoutPage, id: string, selector: string): Promise<Box[]> =>
  page.raw.evaluate(
    ({ testid, sel }) =>
      [...document.querySelectorAll(`[data-testid="${testid}"] ${sel}`)]
        .map((el) => {
          const r = el.getBoundingClientRect()
          return { l: r.left, r: r.right, t: r.top, b: r.bottom, text: el.textContent ?? '' }
        })
        .toSorted((a, b) => a.l - b.l),
    { testid: id, sel: selector },
  )

/** No two of the boxes share a pixel. */
const apart = (all: readonly Box[]): void => {
  for (const [i, a] of all.entries())
    for (const b of all.slice(i + 1))
      expect(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t, `${a.text} | ${b.text}`).toBe(
        true,
      )
}

describe('chart axes', () => {
  test('band x with ticks: 3 shows the first and the last stage with no two labels touching', async () => {
    const page = await open(PHONE)
    const labels = await boxes(page, 'ax-band', 'text[data-ts-key^="x-tick-label"]')
    expect(labels.map((l) => l.text)).toEqual([
      'Planning the change',
      'Reading the files',
      'Verifying the patch',
    ])
    for (let i = 1; i < labels.length; i++) {
      expect(labels[i]!.l, `${labels[i - 1]!.text} | ${labels[i]!.text}`).toBeGreaterThan(
        labels[i - 1]!.r,
      )
    }
    const [svg] = await boxes(page, 'ax-band', 'svg')
    expect(labels[0]!.l).toBeGreaterThanOrEqual(svg!.l - 0.5)
    expect(labels.at(-1)!.r).toBeLessThanOrEqual(svg!.r + 0.5)
  })

  test('a rule at: start sits in the gap before its band, between two bars', async () => {
    const page = await open(PHONE)
    const bars = await boxes(page, 'ax-edge', 'rect[data-ts-key^="bars:"]')
    const [rule] = await boxes(page, 'ax-edge', 'line[data-ts-key^="xref-0:"]')
    expect(bars).toHaveLength(5)
    // The rule is `at: 'start'` of the fourth band: past the third bar's right edge, before the fourth's left.
    expect(rule!.l).toBeGreaterThan(bars[2]!.r)
    expect(rule!.l).toBeLessThan(bars[3]!.l)
  })

  test('a capping y.domain spreads the normal dots and draws one caret on the top edge', async () => {
    const page = await open(PHONE)
    // The plot spans the first gridline (the ceiling) to the last (zero).
    const grid = await boxes(page, 'ax-clamp', 'line[data-ts-key^="y-grid"]')
    const plot = { t: Math.min(...grid.map((g) => g.t)), b: Math.max(...grid.map((g) => g.t)) }
    const dots = await boxes(page, 'ax-clamp', 'circle')
    expect(dots).toHaveLength(32)
    const centre = (d: Box): number => (d.t + d.b) / 2
    const normal = dots.slice(0, -1).map(centre)
    const height = plot.b - plot.t
    expect((Math.max(...normal) - Math.min(...normal)) / height).toBeGreaterThan(0.5)
    // The 40x outlier is drawn on the top edge, not above the plot.
    const outlier = dots.find((d) => d.l === Math.max(...dots.map((x) => x.l)))!
    expect(centre(outlier)).toBeCloseTo(plot.t, 0)
    const carets = await boxes(page, 'ax-clamp', 'text[data-ts-key^="off-scale-v-top"]')
    expect(carets).toHaveLength(1)
    expect(carets[0]!.text).toBe('▲')
    // The dot room grows the domain past the cap's gridline by a dot's radius, its ring and the
    // caret's own size, so the caret sits clear above the capped dot, under 24 px off the gridline.
    expect(carets[0]!.t).toBeGreaterThanOrEqual(plot.t - 24)
    expect(carets[0]!.t - plot.t).toBeLessThan(height * 0.15)
  })

  test('y.format writes the tick text, comma and all', async () => {
    const page = await open(PHONE)
    const ticks = (await boxes(page, 'ax-format', 'text[data-ts-key^="y-tick-label"]')).map(
      (t) => t.text,
    )
    expect(ticks.length).toBeGreaterThanOrEqual(2)
    for (const text of ticks) expect(text).toMatch(/^\d+,\d$/)
  })

  test('nothing pushes the page sideways', async () => {
    const page = await open(PHONE)
    const over = await page.raw.evaluate(
      (width) => document.documentElement.scrollWidth - width,
      page.viewport.width,
    )
    expect(over).toBeLessThanOrEqual(0.5)
  })

  test('a waterfall in a 330 px box names all five bars in full, none overlapping', async () => {
    const page = await open(PHONE)
    const labels = await boxes(page, 'ax-waterfall', 'text[data-ts-key^="x-tick-label"]')
    expect(labels.map((l) => l.text)).toEqual(['New', 'Expansion', 'Contraction', 'Churn', 'Net'])
    apart(labels)
    const [svg] = await boxes(page, 'ax-waterfall', 'svg')
    for (const label of labels) {
      expect(label.l, label.text).toBeGreaterThanOrEqual(svg!.l - 0.5)
      expect(label.r, label.text).toBeLessThanOrEqual(svg!.r + 0.5)
      expect(label.b, label.text).toBeLessThanOrEqual(svg!.b + 0.5)
    }
  })

  test('names of two words break over two lines, above the axis title', async () => {
    const page = await open(PHONE)
    const lines = await boxes(page, 'ax-wrap', 'text[data-ts-key*="-tick-label"]')
    const printed = lines.map((l) => l.text).join(' ')
    for (const word of ['New', 'business', 'Account', 'upsell', 'Lost', 'accounts'])
      expect(printed).toContain(word)
    expect(printed).not.toContain('…')
    apart(lines)
    const [title] = await boxes(
      page,
      'ax-wrap',
      'text[data-ts-key*="x"][data-ts-key$="-label"]:not([data-ts-key*="tick"])',
    )
    const [svg] = await boxes(page, 'ax-wrap', 'svg')
    expect(title!.text).toBe('Move')
    expect(title!.t).toBeGreaterThanOrEqual(Math.max(...lines.map((l) => l.b)) - 0.5)
    // The text box carries the font's descent, a fraction of a px past what the engine measured.
    expect(title!.b).toBeLessThanOrEqual(svg!.b + 1)
  })
})
