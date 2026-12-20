/**
 * `Gauge` (plan row loop-lib-gauge) in real Chrome: the ring and its words stay inside the chart's
 * box at 1440 and 320 px, the figure and the band word sit inside the ring without touching, the ring
 * fills the box's height or width, and each card exposes one meter.
 *
 * The page is the gallery story `charts-gauge` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { DESKTOP_1440, PHONE_SMALL } from './shared'
import type { Viewport } from './shared'

const CARDS = ['gg-bands', 'gg-long', 'gg-short'] as const

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openStory('charts-gauge', viewport, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="gg-short"] svg .ts-chart__arc path')
  await page.settle()
  return page
}

const probe = (page: LayoutPage, card: string) =>
  page.raw.evaluate((testid) => {
    const root = document.querySelector(`[data-testid="${testid}"]`) as HTMLElement
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- the function is serialized into the page, so it lives in the callback
    const box = (el: Element) => {
      const r = el.getBoundingClientRect()
      return { l: r.left, t: r.top, r: r.right, b: r.bottom }
    }
    const meters = root.querySelectorAll('[role="meter"]')
    const svg = root.querySelector('svg.ts-chart') as SVGSVGElement
    return {
      meters: meters.length,
      value: meters[0]?.getAttribute('aria-valuetext') ?? '',
      svg: box(svg),
      track: box(svg.querySelector('.ts-chart__arc path') as SVGPathElement),
      words: [...svg.querySelectorAll('text')].map((t) => ({ text: t.textContent, ...box(t) })),
      tabStops: root.querySelectorAll('svg [tabindex="0"], svg[tabindex="0"]').length,
    }
  }, card)

describe('gauge', () => {
  for (const viewport of [DESKTOP_1440, PHONE_SMALL]) {
    test(`ring and words stay in their box at ${viewport.width} px`, async () => {
      const page = await open(viewport)
      for (const card of CARDS) {
        const { meters, svg, track, words, tabStops } = await probe(page, card)
        expect([meters, tabStops], card).toEqual([1, 0])
        for (const part of [track, ...words]) {
          expect(part.l, card).toBeGreaterThanOrEqual(svg.l - 0.5)
          expect(part.t, card).toBeGreaterThanOrEqual(svg.t - 0.5)
          expect(part.r, card).toBeLessThanOrEqual(svg.r + 0.5)
          expect(part.b, card).toBeLessThanOrEqual(svg.b + 0.5)
        }
        // The arc reaches two facing edges of the chart, its inset aside.
        const slack = Math.min(
          svg.r - svg.l - (track.r - track.l),
          svg.b - svg.t - (track.b - track.t),
        )
        // The rounded caps end a little above the sharp corner the box is sized for.
        expect(slack, card).toBeLessThan(6 + ((track.r - track.l) / 2) * 0.08)
        // The words are inside the hole, one under the other.
        const hole = ((track.r - track.l) / 2) * 0.82
        const middle = (track.l + track.r) / 2
        for (const [i, word] of words.entries()) {
          expect(word.l, `${card} ${word.text}`).toBeGreaterThanOrEqual(middle - hole)
          expect(word.r, `${card} ${word.text}`).toBeLessThanOrEqual(middle + hole)
          // A text's box is its line box, so figures without descenders may overlap it by a little.
          if (i > 0)
            expect(word.t, `${card} ${word.text}`).toBeGreaterThanOrEqual(words[i - 1]!.b - 4)
        }
      }
    })
  }

  test('each card reads its figure and band', async () => {
    const page = await open(DESKTOP_1440)
    expect((await probe(page, 'gg-bands')).value).toBe('72, Watch')
    expect((await probe(page, 'gg-long')).value).toBe('US$0')
    expect((await probe(page, 'gg-short')).value).toBe('91, Critical')
  })
})
