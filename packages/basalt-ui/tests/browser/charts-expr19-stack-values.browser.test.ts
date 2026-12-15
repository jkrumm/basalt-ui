/**
 * Stacked-bar values in real Chrome at 1800 and 390 (expression cycle 19, n93 and n97): a `y.domain`
 * function caps a stack by its totals, so over 90 days only the 269-minute day draws a caret and the
 * 14 days after it draw none; the caret's label is the stack total in the value ink; and a series with
 * `valuesAt: 'segment'` writes its count inside its own segment, never at the stack's top.
 *
 * The page is the gallery story `charts-expr19-stack-values` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }
const VIEWPORTS: Viewport[] = [WIDE, PHONE]
/** How far a label standing in a bar may reach past each side of it, px (`OVERHANG` in `core/bar-values.ts`). */
const OVERHANG = 6

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openStory('charts-expr19-stack-values', viewport, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="n97"] [data-ts-key^="bar-segment-values-"]')
  await page.settle()
  return page
}

type Box = { left: number; top: number; right: number; bottom: number }
type Text = { key: string; text: string; fill: string; box: Box }
type Drawn = {
  carets: Text[]
  capValues: Text[]
  segments: Text[]
  bars: { key: string; box: Box }[]
}

/** The carets, the caret labels, the segment labels and the bar rects of one chart, in page px. */
const drawn = (page: LayoutPage, id: string): Promise<Drawn> =>
  page.raw.evaluate((testId) => {
    const svg = document.querySelector<SVGSVGElement>(`[data-testid="${testId}"] svg.ts-chart`)!
    const box = (r: DOMRect) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })
    const texts = (selector: string) =>
      [...svg.querySelectorAll<SVGTextElement>(`${selector} text`)].map((el) => ({
        key: el.getAttribute('data-ts-key') ?? '',
        text: el.textContent ?? '',
        fill: el.getAttribute('fill') ?? '',
        box: box(el.getBoundingClientRect()),
      }))
    return {
      carets: texts('[data-ts-key="stack-cap-top"]'),
      capValues: texts('[data-ts-key="stack-cap-value"]'),
      segments: texts('[data-ts-key^="bar-segment-values-"]'),
      bars: [...svg.querySelectorAll<SVGRectElement>('[data-ts-key="bars"] rect')].map((el) => ({
        key: el.getAttribute('data-ts-key') ?? '',
        box: box(el.getBoundingClientRect()),
      })),
    }
  }, id)

/** The x key a text mark's key ends on (`string:3:Jun`). */
const xKey = (key: string): string => /(string:\d+:[^:]+)$/.exec(key)?.[1] ?? key

describe('stacked-bar values', () => {
  for (const viewport of VIEWPORTS) {
    describe(viewport.name, () => {
      test('90 days: one caret, on the 269-minute day, its label the total in the value ink', async () => {
        const page = await open(viewport)
        const { carets, capValues } = await drawn(page, 'n93-90')
        expect(carets).toHaveLength(1)
        expect(capValues.map((v) => v.text)).toEqual(['269'])
        expect(capValues[0]?.fill).toBe('var(--basalt-ink-muted)')
      })

      test('the 14 days after it: no caret, the cap reads the stack totals', async () => {
        const page = await open(viewport)
        const { carets, capValues } = await drawn(page, 'n93-14')
        expect(carets).toHaveLength(0)
        expect(capValues).toHaveLength(0)
      })

      test('n97: each unrated count sits inside its own segment', async () => {
        const page = await open(viewport)
        const { segments, bars } = await drawn(page, 'n97')
        expect(segments.map((s) => s.text).toSorted()).toEqual(['110', '122', '148'])
        for (const s of segments) {
          const bar = bars.find((b) => b.key.endsWith(`:string:7:unrated:${xKey(s.key)}`))
          expect(bar, s.text).toBeDefined()
          expect(s.box.top, s.text).toBeGreaterThanOrEqual(bar!.box.top - 0.5)
          expect(s.box.bottom, s.text).toBeLessThanOrEqual(bar!.box.bottom + 0.5)
          expect(s.box.left, s.text).toBeGreaterThanOrEqual(bar!.box.left - OVERHANG - 0.5)
          expect(s.box.right, s.text).toBeLessThanOrEqual(bar!.box.right + OVERHANG + 0.5)
        }
      })
    })
  }

  test('n93 at 1800: the clamped vigorous segment carries its true 238 inside the drawn part', async () => {
    const page = await open(WIDE)
    const { segments } = await drawn(page, 'n93-90')
    expect(segments.map((s) => s.text)).toContain('238')
  })
})
