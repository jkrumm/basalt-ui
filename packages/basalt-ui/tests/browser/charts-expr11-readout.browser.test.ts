/**
 * The axis hover readout never lands on a tick label (`v3-expr-11-kit-fixes`, `expression-11.12`, `.42`,
 * `.55`), in real Chrome at the two review widths: with the pointer on the plot at a grid of positions,
 * the x and y value tags the crosshair draws on the axes do not intersect any tick label still painted,
 * and every tick label is back once the pointer leaves.
 *
 * The page is the gallery story `charts-expr11-readout` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

const DESKTOP: Viewport = { name: 'desktop', width: 1800, height: 1200 }
const CHARTS = ['ro-days', 'ro-int', 'ro-pct', 'ro-cur', 'ro-date', 'ro-band'] as const
const X_SHARES = Array.from({ length: 21 }, (_, i) => 0.03 + i * 0.047)
const Y_SHARES = [0.2, 0.5, 0.8]

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openStory('charts-expr11-readout', viewport, 'reduce')
  await page.raw.waitForSelector('[data-testid="ro-band"] svg')
  await page.settle()
  return page
}

type Box = { l: number; r: number; t: number; b: number; text: string }

type Seen = { readouts: Box[]; visibleTicks: Box[]; tickCount: number }

/** The readout tags and the painted tick labels of the chart box `id`, as the page shows them now. */
const seenIn = (page: LayoutPage, id: string): Promise<Seen> =>
  page.raw.evaluate((testid) => {
    const root = document.querySelector(`[data-testid="${testid}"]`)!
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- it runs in the page, so it takes nothing from this module
    const box = (el: Element) => {
      const r = el.getBoundingClientRect()
      return { l: r.left, r: r.right, t: r.top, b: r.bottom, text: el.textContent ?? '' }
    }
    const ticks = [...root.querySelectorAll('text[data-ts-key*="-tick-label:"]')]
    return {
      readouts: [...root.querySelectorAll('.ts-chart__crosshair-label-text')]
        .filter((el) => getComputedStyle(el).visibility !== 'hidden')
        .map(box),
      visibleTicks: ticks.filter((el) => Number(getComputedStyle(el).opacity) > 0.01).map(box),
      tickCount: ticks.length,
    }
  }, id)

/** A text box is its line box; the ink is the glyphs' height inside it, so each side gives up the leading. */
const INK_LEADING = 2

const intersects = (a: Box, b: Box): boolean =>
  a.l < b.r &&
  b.l < a.r &&
  a.t + INK_LEADING < b.b - INK_LEADING &&
  b.t + INK_LEADING < a.b - INK_LEADING

describe('the axis hover readout against the tick labels', () => {
  for (const viewport of [DESKTOP, PHONE]) {
    describe(`${viewport.width}`, () => {
      for (const id of CHARTS) {
        test(`${id}: the readout never intersects a tick label, and the ticks return at rest`, async () => {
          const page = await open(viewport)
          const plot = await page.raw.evaluate((testid) => {
            const svg = document.querySelector(`[data-testid="${testid}"] svg`)!
            svg.scrollIntoView({ block: 'center' })
            const r = svg.getBoundingClientRect()
            return { l: r.left, t: r.top, w: r.width, h: r.height }
          }, id)
          const rest = await seenIn(page, id)
          expect(rest.tickCount).toBeGreaterThan(0)
          let read = 0
          for (const fy of Y_SHARES) {
            for (const fx of X_SHARES) {
              await page.raw.mouse.move(
                plot.l + plot.w * Math.max(0.02, fx - 0.02),
                plot.t + plot.h * fy,
              )
              await page.raw.mouse.move(plot.l + plot.w * fx, plot.t + plot.h * fy)
              await page.raw.evaluate(
                () => new Promise<void>((done) => requestAnimationFrame(() => done())),
              )
              const seen = await seenIn(page, id)
              if (seen.readouts.length > 0) read++
              for (const tag of seen.readouts)
                for (const tick of seen.visibleTicks)
                  expect(
                    intersects(tag, tick),
                    `${id} @${viewport.width} (${fx.toFixed(2)}, ${fy}): readout "${tag.text}" over tick "${tick.text}" ${JSON.stringify([tag, tick])}`,
                  ).toBe(false)
            }
          }
          expect(read, `${id}: the hover shows a readout`).toBeGreaterThan(0)
          await page.raw.mouse.move(2, 2)
          await page.raw.evaluate(
            () => new Promise<void>((done) => requestAnimationFrame(() => done())),
          )
          const after = await seenIn(page, id)
          expect(after.visibleTicks.length).toBe(rest.visibleTicks.length)
          expect(after.readouts.length).toBe(0)
        })
      }
    })
  }
})
