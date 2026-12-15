/**
 * `IntervalTrack` at expression cycle 11's shapes, in real Chrome at 390 and 1800 px: no span label is
 * ellipsised (it is placed whole or dropped); every span draws at least 5.5 px, one-day marks
 * included; three coincident points in one row each keep their own mark; and the lifted span's ring clears
 * every label, row label and tick.
 *
 * The page is the gallery story `charts-interval-track-expr11` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

const WIDE_1800: Viewport = { name: 'wide desktop', width: 1800, height: 1200 }
const VIEWPORTS: Viewport[] = [PHONE, WIDE_1800]
/** The narrowest a drawn span may be, px: the 6 px minimum less a rounding allowance. */
const MIN_MARK_PX = 5.5

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openStory('charts-interval-track-expr11', viewport, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="expr11-card"] svg rect[data-ts-key^="lift"]')
  await page.settle()
  return page
}

type Box = { l: number; t: number; r: number; b: number; w: number; h: number; text: string }
/** The lifted span's ring as its stroke band (1.5 px, centred): the outer edge 1.25 px out, the inner 1.75 px in. */
type Ring = { outer: Box; inner: Box }

type Probe = {
  /** Every span rect, drawn. */
  spans: Box[]
  /** Every span label the lane pass placed. */
  labels: Box[]
  /** Every text in the engine's svg: labels, row labels and x ticks. */
  texts: Box[]
  /** The focus ring's stroke band. */
  ring: Ring | null
  /** Every other drawn shape: anything that is not a span, the lift, a row extent or the grid. */
  others: Box[]
}

const probe = (page: LayoutPage): Promise<Probe> =>
  page.raw.evaluate(() => {
    const box = (el: Element, pad = 0): Box => {
      const r = el.getBoundingClientRect()
      return {
        l: r.left - pad,
        t: r.top - pad,
        r: r.right + pad,
        b: r.bottom + pad,
        w: r.width,
        h: r.height,
        text: el.textContent ?? '',
      }
    }
    const svg = document.querySelector('[data-testid="expr11-card"] svg')!
    const spans = [...svg.querySelectorAll('rect[data-ts-key^="span:"]')].map((el) => box(el))
    const labelEls = new Set(
      [...svg.querySelectorAll('[data-ts-key^="labels"]')].flatMap((el) =>
        el.tagName.toLowerCase() === 'text' ? [el] : [...el.querySelectorAll('text')],
      ),
    )
    const labels = [...labelEls].map((el) => box(el))
    const texts = [...svg.querySelectorAll('text')]
      .filter((el) => (el.textContent ?? '') !== '')
      .map((el) => box(el))
    const ringEl = svg.querySelector('rect[data-ts-key^="lift"]')
    const ring = ringEl ? { outer: box(ringEl, 1.25), inner: box(ringEl, -1.75) } : null
    const others = [...svg.querySelectorAll('rect, circle, path')]
      .filter((el) => {
        const key = el.getAttribute('data-ts-key') ?? ''
        return !/^(span:|row-extent|grid|lift)/.test(key) && !el.closest('[data-ts-key^="labels"]')
      })
      .map((el) => box(el))
    return { spans, labels, texts, ring, others }
  })

const meets = (a: Box, b: Box): boolean =>
  a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5
/** A box inside the ring's interior, clear of its stroke. */
const within = (outer: Box, b: Box): boolean =>
  b.l >= outer.l && b.r <= outer.r && b.t >= outer.t && b.b <= outer.b
/** A box that crosses the stroke: it meets the band and is not wholly inside the ring. */
const crossesRing = (ring: Ring, b: Box): boolean => meets(ring.outer, b) && !within(ring.inner, b)

describe('interval track, expression cycle 11 shapes', () => {
  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name} ${viewport.width}`, () => {
      test('no span label is ellipsised: each is whole or dropped', async () => {
        const { labels } = await probe(await open(viewport))
        for (const l of labels) expect(l.text.endsWith('\u2026'), `"${l.text}" is cut`).toBe(false)
        expect(labels.length).toBeGreaterThan(0)
      })

      test('every span draws at least the minimum width, one-day marks included', async () => {
        const { spans } = await probe(await open(viewport))
        expect(spans.length).toBeGreaterThanOrEqual(8)
        for (const s of spans)
          expect(s.w, `a span is ${s.w} px`).toBeGreaterThanOrEqual(MIN_MARK_PX)
      })

      test('three coincident points in one row each keep their own mark', async () => {
        const { spans } = await probe(await open(viewport))
        // Points of one instant share a left edge; the three Filed marks are the only such group.
        const groups = new Map<number, Box[]>()
        for (const s of spans)
          groups.set(Math.round(s.l), [...(groups.get(Math.round(s.l)) ?? []), s])
        const stacked = [...groups.values()].find((g) => g.length === 3)
        expect(stacked, 'three marks share one instant').toBeDefined()
        const tops = new Set((stacked ?? []).map((s) => Math.round(s.t)))
        expect(tops.size).toBe(3)
        for (const s of stacked ?? []) expect(s.h).toBeGreaterThanOrEqual(4)
      })

      test('the focus ring clears every label, row label, tick and other mark', async () => {
        const { ring, texts, others } = await probe(await open(viewport))
        expect(ring, 'the focused mark draws a ring').not.toBeNull()
        if (!ring) return
        for (const t of texts)
          expect(crossesRing(ring, t), `the ring crosses "${t.text}"`).toBe(false)
        for (const o of others)
          expect(crossesRing(ring, o), 'the ring crosses another mark').toBe(false)
      })
    })
  }
})
