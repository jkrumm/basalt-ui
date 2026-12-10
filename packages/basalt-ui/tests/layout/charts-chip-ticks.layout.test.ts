/**
 * The keyboard readout chips take only the ticks they land on: a tick that goes dark sits within a chip's
 * halo, and a tick the chip's box meets goes dark. Measured in the chart faces. Fixture: `fixture/kit-expr14-chip-ticks-fixture.tsx`.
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
const WIDE: Viewport = { name: 'wide', width: 1800, height: 1200 }
/** The chip's halo (3 px) and the one clear pixel beside it. */
const REACH = 4
/** The width table keeps room for Linux Chrome, so a Mac draws each centred label about 1 px a side narrower. */
const TABLE_ROOM = 2

let doc: Expr12Document | undefined
beforeAll(async () => {
  doc = await buildExpr12Document('chip-ticks', 'expr14')
})
afterAll(() => doc?.cleanup())

type Box = {
  text: string
  chip: boolean
  shown: boolean
  left: number
  right: number
  top: number
  bottom: number
}

const labels = (page: LayoutPage, chart: string): Promise<Box[]> =>
  page.raw.evaluate(
    (id) =>
      [...document.querySelectorAll(`[data-testid="${id}"] svg.ts-chart text`)].map((el) => {
        const r = el.getBoundingClientRect()
        let opacity = 1
        for (let e: Element | null = el; e && e.tagName !== 'svg'; e = e.parentElement)
          opacity *= Number(getComputedStyle(e).opacity)
        return {
          text: el.textContent ?? '',
          chip: el.closest('.ts-chart__crosshair') !== null,
          shown: opacity > 0,
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
        }
      }),
    chart,
  )

const within = (a: Box, b: Box, air: number): boolean =>
  a.left < b.right + air &&
  b.left < a.right + air &&
  a.top < b.bottom + air &&
  b.top < a.bottom + air

/** The daily chart's twelve presses walk its chip past the first week tick. */
const CASES = [
  { chart: 'chip-ticks', viewport: PHONE, presses: 5 },
  { chart: 'chip-ticks', viewport: WIDE, presses: 5 },
  { chart: 'chip-ticks-daily', viewport: PHONE, presses: 12 },
]

layout('the keyboard readout chips take only the ticks under them', () => {
  for (const { chart, viewport, presses } of CASES) {
    test(`${chart} at ${viewport.width}`, async () => {
      const page = await openFixture(EMPTY_SPEC, viewport, doc!.path, 'reduce', 'fine')
      await page.raw.waitForSelector(`[data-testid="${chart}"] svg.ts-chart`)
      await page.settle()
      await page.raw.evaluate((id) => {
        const svg = document.querySelector<SVGElement>(`[data-testid="${id}"] svg.ts-chart`)!
        ;(svg.closest<HTMLElement>('[tabindex]') ?? svg).focus()
      }, chart)
      let hidden = 0
      for (let press = 1; press <= presses; press++) {
        await page.raw.keyboard.press('ArrowRight')
        await page.raw.waitForTimeout(300)
        await page.settle()
        const all = await labels(page, chart)
        const chips = all.filter((l) => l.chip)
        expect(chips.length, `press ${press}: both chips are drawn`).toBeGreaterThan(1)
        for (const tick of all.filter((l) => !l.chip)) {
          const where = `press ${press}, tick '${tick.text}'`
          if (!tick.shown) {
            hidden++
            expect(
              chips.some((c) => within(tick, c, REACH + TABLE_ROOM)),
              `${where} is dark but clear of the chips`,
            ).toBe(true)
          } else {
            expect(
              chips.some((c) => within(tick, c, 0)),
              `${where} is drawn under a chip`,
            ).toBe(false)
          }
        }
      }
      expect(hidden, 'some chip landed on a tick').toBeGreaterThan(0)
    })
  }
})
