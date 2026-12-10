/**
 * Expression cycle 18 chart labels (`v3-expr-18-kit-fixes` 8 and 10; n91 .31 and the panes' ticks 22 px apart).
 * Fixture: `fixture/kit-expr18-labels-fixture.tsx`.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { FixtureSpec } from './fixture/spec'
import { buildExpr12Document } from './expr12-support'
import type { Expr12Document } from './expr12-support'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const EMPTY_SPEC = { sections: [] } as FixtureSpec
const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }

let doc: Expr12Document | undefined
beforeAll(async () => {
  doc = await buildExpr12Document('labels', 'expr18')
})
afterAll(() => doc?.cleanup())

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, doc!.path, 'reduce', 'fine')
  await page.raw.waitForSelector(
    '[data-testid="k18-panes"] [data-slot="chart-pane"]:nth-child(2) svg.ts-chart',
  )
  await page.settle()
  return page
}

/** Each pane's plot: where it starts and how wide it is (the clip the engine draws the marks in). */
const plots = (page: LayoutPage): Promise<{ x: number; width: number }[]> =>
  page.raw.evaluate(() =>
    [...document.querySelectorAll('[data-testid="k18-panes"] [data-slot="chart-pane"]')].map(
      (p) => {
        const rect = p.querySelector('svg.ts-chart clipPath rect')!
        return { x: Number(rect.getAttribute('x')), width: Number(rect.getAttribute('width')) }
      },
    ),
  )

const texts = (page: LayoutPage) =>
  page.raw.evaluate(() => {
    const svg = document.querySelector('[data-testid="k18-panes"] svg.ts-chart')!
    const o = svg.getBoundingClientRect()
    return [...svg.querySelectorAll('text')].map((t) => {
      const r = t.getBoundingClientRect()
      return {
        key: t.getAttribute('data-ts-key') ?? '',
        text: t.textContent ?? '',
        l: r.left - o.left,
        r: r.right - o.left,
        t: r.top - o.top,
        b: r.bottom - o.top,
      }
    })
  })

layout('bar values and y ticks', () => {
  for (const viewport of [WIDE, PHONE]) {
    test(`${viewport.name}: no value label shares a row with a tick label it would read as one string with (n91)`, async () => {
      const all = await texts(await open(viewport))
      const ticks = all.filter((m) => m.key.startsWith('y-tick-label:'))
      const values = all.filter((m) => m.key.startsWith('bar-values-'))
      expect(values.length).toBeGreaterThan(0)
      for (const value of values)
        for (const tick of ticks) {
          // 1px: the DOM box is the face's line box, taller than the placer's 1.2 box, and holds no ink.
          const sameRow = value.t + 1 < tick.b && tick.t + 1 < value.b
          if (sameRow)
            expect(value.l - tick.r, `${value.text} beside ${tick.text}`).toBeGreaterThanOrEqual(48)
        }
    })
  }
})

for (const viewport of [WIDE, PHONE]) {
  layout(`stacked panes of one card, ${viewport.name}`, () => {
    test('two panes with different y labels share one plot x and width, so a date is on one x (n91)', async () => {
      const [spend, cache] = await plots(await open(viewport))
      expect(Math.abs(spend!.x - cache!.x)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(spend!.width - cache!.width)).toBeLessThanOrEqual(0.5)
    })
  })
}
