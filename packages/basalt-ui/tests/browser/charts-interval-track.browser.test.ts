/**
 * `IntervalTrack` (Issue 2306) in real Chrome at 390 and 1800 px: the labels the lane pass places
 * are one line each, inside the plot, never on one another, and the wide page places more of them
 * than the phone (the rest are cut or dropped, never pushed off); the row labels stay left of the
 * plot and apart; the x ticks are whole hours; nothing pushes the page sideways.
 *
 * The page is the gallery story `charts-interval-track` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

const WIDE_1800: Viewport = { name: 'wide desktop', width: 1800, height: 1200 }
const VIEWPORTS: Viewport[] = [PHONE, WIDE_1800]
/** Spans with a label in the fixture: every one but none. */
const LABELLED = 24

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openStory('charts-interval-track', viewport, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="it-card"] svg rect[data-ts-key^="span:"]')
  await page.settle()
  return page
}

type R = { l: number; t: number; r: number; b: number; h: number; text: string }

type Probe = {
  svg: R
  /** The plot's left edge: the leftmost span or row extent. */
  plotLeft: number
  labels: R[]
  rows: R[]
  ticks: R[]
}

const probe = (page: LayoutPage): Promise<Probe> =>
  page.raw.evaluate(() => {
    const box = (el: Element) => {
      const r = el.getBoundingClientRect()
      return {
        l: r.left,
        t: r.top,
        r: r.right,
        b: r.bottom,
        h: r.height,
        text: el.textContent ?? '',
      }
    }
    const svg = document.querySelector('[data-testid="it-card"] svg')!
    const svgBox = box(svg)
    const marks = [
      ...svg.querySelectorAll('rect[data-ts-key^="span:"], rect[data-ts-key^="row-extent"]'),
    ]
    const labelEls = new Set(
      [...svg.querySelectorAll('[data-ts-key^="labels"]')].flatMap((el) =>
        el.tagName.toLowerCase() === 'text' ? [el] : [...el.querySelectorAll('text')],
      ),
    )
    const labels = [...labelEls].map(box)
    const texts = [...svg.querySelectorAll('text')].map(box)
    const labelSet = new Set(labels.map((l) => `${l.l}|${l.t}|${l.text}`))
    const rest = texts.filter((t) => !labelSet.has(`${t.l}|${t.t}|${t.text}`) && t.text !== '')
    const plotLeft = Math.min(...marks.map((m) => m.getBoundingClientRect().left))
    return {
      svg: svgBox,
      plotLeft,
      labels,
      rows: rest.filter((t) => /^(Mon|Tue|Wed|Thu|Fri)/.test(t.text)),
      ticks: rest.filter((t) => /^\d\d:\d\d$/.test(t.text)),
    }
  })

const meets = (a: R, b: R): boolean =>
  a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5

describe('interval track', () => {
  const counts: Record<string, number> = {}

  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name} ${viewport.width}`, () => {
      test('every placed label is one line inside the plot, and no two touch', async () => {
        const page = await open(viewport)
        const { svg, plotLeft, labels } = await probe(page)
        counts[viewport.name] = labels.length
        expect(labels.length).toBeGreaterThan(0)
        for (const l of labels) {
          expect(l.h, `"${l.text}" wraps`).toBeLessThan(24)
          expect(l.l, `"${l.text}" starts left of the plot`).toBeGreaterThanOrEqual(plotLeft - 0.5)
          expect(l.r, `"${l.text}" overruns the chart`).toBeLessThanOrEqual(svg.r + 0.5)
        }
        for (let i = 0; i < labels.length; i++)
          for (let j = i + 1; j < labels.length; j++)
            expect(
              meets(labels[i]!, labels[j]!),
              `"${labels[i]!.text}" meets "${labels[j]!.text}"`,
            ).toBe(false)
      })

      test('the row labels sit left of the plot and apart', async () => {
        const page = await open(viewport)
        const { plotLeft, rows } = await probe(page)
        expect(rows.map((r) => r.text.slice(0, 3))).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])
        for (const r of rows) expect(r.r).toBeLessThanOrEqual(plotLeft + 0.5)
        for (let i = 1; i < rows.length; i++)
          expect(rows[i]!.t).toBeGreaterThanOrEqual(rows[i - 1]!.b - 0.5)
      })

      test('the x ticks are whole hours and do not touch', async () => {
        const page = await open(viewport)
        const { ticks } = await probe(page)
        expect(ticks.length).toBeGreaterThanOrEqual(2)
        for (const t of ticks) expect(t.text.endsWith(':00')).toBe(true)
        const sorted = ticks.toSorted((a, b) => a.l - b.l)
        for (let i = 1; i < sorted.length; i++)
          expect(sorted[i]!.l).toBeGreaterThan(sorted[i - 1]!.r)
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

  test('the wide page places more labels than the phone, and the phone drops some', async () => {
    for (const viewport of VIEWPORTS)
      counts[viewport.name] = (await probe(await open(viewport))).labels.length
    expect(counts[WIDE_1800.name]!).toBeGreaterThan(counts[PHONE.name]!)
    expect(counts[PHONE.name]!).toBeLessThan(LABELLED)
  })
})
