/**
 * Issue 2889 kit fixes in real Chrome at 1800 and 390: a zone caption whose zone is full of bars slides
 * along the zone to a gap instead of dropping (n96's aperture card), and the y hover chip never lies on a
 * tick (n97).
 * Fixture: `../layout/fixture/kit-expr19-captions-fixture.tsx`.
 */
import { describe, expect, test } from 'vitest'
import { charts, meet } from './expr13-support'
import type { Chart } from './expr13-support'
import { PHONE } from './shared'
import type { Viewport } from './shared'
import { openStory } from './page'

const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }
const IDS = ['x19-focal', 'x19-aperture', 'x19-stack'] as const

const STORY = 'kit-expr19-captions'

const measured = new Map<number, Promise<Map<string, Chart>>>()
function measure(viewport: Viewport): Promise<Map<string, Chart>> {
  const known = measured.get(viewport.width)
  if (known !== undefined) return known
  const found = (async () => {
    const page = await openStory(STORY, viewport, 'reduce', 'fine')
    await page.raw.waitForSelector('[data-testid="x19-stack"] svg.ts-chart')
    await page.settle()
    return new Map((await charts(page, IDS)).map((c) => [c.id, c] as const))
  })()
  measured.set(viewport.width, found)
  return found
}

const caption = (c: Chart) =>
  c.marks.find((m) => m.tag === 'text' && m.key.startsWith('xzone-0-label'))
/** The bar bodies: rects that are neither a zone nor a clip. */
const bars = (c: Chart) =>
  c.marks.filter((m) => m.tag === 'rect' && !m.key.startsWith('xzone-') && m.box.b - m.box.t > 1)

describe('a zone caption full of bars slides along its zone', () => {
  for (const viewport of [WIDE, PHONE]) {
    describe(viewport.name, () => {
      test('the corner is free on the focal card: the caption keeps its start', async () => {
        const focal = (await measure(viewport)).get('x19-focal')!
        expect(caption(focal)).toBeDefined()
      })

      test('a first bar that fills the corner no longer drops the caption (n96 aperture)', async () => {
        const aperture = (await measure(viewport)).get('x19-aperture')!
        const cap = caption(aperture)
        // At 390 the aperture buckets are narrower than the caption, so a gap may not exist; where the
        // caption is drawn it lies over no bar.
        if (viewport.width >= 1000) expect(cap, 'the caption is drawn at 1800').toBeDefined()
        if (cap === undefined) return
        const struck = bars(aperture).filter((b) => meet(cap.box, b.box))
        expect(struck.map((b) => b.key)).toEqual([])
      })
    })
  }
})

describe('the y hover chip never lies on a tick (n97)', () => {
  for (const viewport of [WIDE, PHONE]) {
    test(`no drawn tick label meets the chip over any bar at ${viewport.width}`, async () => {
      const page = await openStory(STORY, viewport, 'reduce', 'fine')
      await page.raw.waitForSelector('[data-testid="x19-focal"] svg.ts-chart')
      await page.settle()
      const plot = await page.raw.evaluate(() => {
        const r = document
          .querySelector('[data-testid="x19-focal"] svg.ts-chart')!
          .getBoundingClientRect()
        return { x: r.x, y: r.y, w: r.width, h: r.height }
      })
      const struck: string[] = []
      let hovers = 0
      for (const fx of [0.2, 0.5, 0.8]) {
        for (let dy = 12; dy < plot.h - 40; dy += 10) {
          await page.raw.mouse.move(2, 2)
          await page.raw.mouse.move(plot.x + plot.w * fx, plot.y + dy)
          await page.raw.waitForTimeout(30)
          const hit = await page.raw.evaluate(() => {
            const root = document.querySelector('[data-testid="x19-focal"]')!
            const y = '.ts-chart__crosshair-label--y.ts-chart__crosshair-label-text'
            const drawn = (selector: string) =>
              [...root.querySelectorAll(selector)]
                .map((t) => ({
                  t: t.textContent ?? '',
                  b: t.getBoundingClientRect(),
                  o: Number(getComputedStyle(t).opacity),
                }))
                .filter((x) => x.o > 0.05 && x.b.width > 0 && /^[\d.,]+k?$/.test(x.t))
            const chips = drawn(y)
            const ticks = drawn('svg.ts-chart text:not(.ts-chart__crosshair-label)')
            return {
              chips: chips.length,
              struck: chips.flatMap((c) =>
                ticks
                  .filter(
                    (t) =>
                      Math.min(c.b.right, t.b.right) > Math.max(c.b.left, t.b.left) &&
                      Math.min(c.b.bottom, t.b.bottom) > Math.max(c.b.top, t.b.top),
                  )
                  .map((t) => `${c.t} over ${t.t}`),
              ),
            }
          })
          if (hit.chips > 0) hovers++
          for (const h of hit.struck) struck.push(`${h} at ${fx}/${dy}`)
        }
      }
      expect(hovers, 'hovers that drew the y chip').toBeGreaterThan(0)
      expect(struck).toEqual([])
    })
  }
})
