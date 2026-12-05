/**
 * Expression cycle 17 contract (`v3-expr-17-contract`, Issue 2717, Spec "Stacked chart panes keep a
 * 160 px floor each and the card box grows"): n82 drew five panes in a `tall` card and got about 58 px
 * each at 390, so it wrapped the card in a hand `min-h-180`; n84's daily pane was about 114 px. Without a
 * page floor, every pane keeps 160 px and the card's chart box grows to hold the floors; above them
 * `weight` still splits the box. Fixture: `fixture/kit-expr17-panes-fixture.tsx`.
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
const DESKTOP: Viewport = { name: 'desktop', width: 1800, height: 1200 }
const FLOOR = 160
const GAP = 4

let doc: Expr12Document | undefined
beforeAll(async () => {
  doc = await buildExpr12Document('panes', 'expr17')
})
afterAll(() => doc?.cleanup())

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, doc!.path, 'reduce', 'fine')
  await page.raw.waitForSelector(
    '[data-testid="k17-n82"] [data-slot="chart-pane"]:nth-child(5) svg.ts-chart',
  )
  await page.raw.waitForSelector(
    '[data-testid="k17-n84"] [data-slot="chart-pane"]:nth-child(2) svg.ts-chart',
  )
  await page.settle()
  return page
}

type Geometry = { box: number; panes: number[]; svgs: number[] }

/** The chart box's height, each pane's and the height of the svg its chart drew. */
const geometry = (page: LayoutPage, id: string): Promise<Geometry> =>
  page.raw.evaluate((testId: string) => {
    const root = document.querySelector(`[data-testid="${testId}"]`)!
    const panes = [...root.querySelectorAll('[data-slot="chart-pane"]')]
    return {
      box: root.querySelector('[data-slot="chart-box"]')!.getBoundingClientRect().height,
      panes: panes.map((p) => p.getBoundingClientRect().height),
      svgs: panes.map((p) => p.querySelector('svg.ts-chart')!.getBoundingClientRect().height),
    }
  }, id) as Promise<Geometry>

const filled = ({ box, panes }: Geometry): number =>
  Math.abs(panes.reduce((sum, h) => sum + h, 0) + GAP * (panes.length - 1) - box)

for (const viewport of [PHONE, DESKTOP]) {
  layout(`stacked panes keep a readable height at ${viewport.width}`, () => {
    test('n82: five panes keep 160 px each, the box grows to hold them, no page floor', async () => {
      const page = await open(viewport)
      const g = await geometry(page, 'k17-n82')
      expect(g.panes.length).toBe(5)
      expect(g.box).toBeGreaterThanOrEqual(5 * FLOOR + 4 * GAP - 1)
      expect(filled(g)).toBeLessThanOrEqual(1)
      for (const [i, h] of g.panes.entries()) {
        expect(h).toBeGreaterThanOrEqual(FLOOR - 0.5)
        expect(Math.abs(g.svgs[i]! - h)).toBeLessThanOrEqual(1)
      }
    })

    test('n84: the daily pane keeps its floor, above it the 3:2 weight holds', async () => {
      const page = await open(viewport)
      const g = await geometry(page, 'k17-n84')
      expect(g.panes.length).toBe(2)
      expect(filled(g)).toBeLessThanOrEqual(1)
      for (const [i, h] of g.panes.entries()) {
        expect(h).toBeGreaterThanOrEqual(FLOOR - 0.5)
        expect(Math.abs(g.svgs[i]! - h)).toBeLessThanOrEqual(1)
      }
      if (viewport.width === PHONE.width) {
        // 3:2 of the 284 px left in a 288 px box would be 170 and 114: both are held at the floor.
        expect(g.box).toBeCloseTo(2 * FLOOR + GAP, 0)
      } else {
        // A 420 px box: 3:2 is 250 and 166, both above the floor, so the weight split is unchanged.
        expect(g.box).toBeCloseTo(420, 0)
        expect(Math.abs(g.panes[0]! / g.panes[1]! - 1.5)).toBeLessThanOrEqual(0.02)
      }
    })
  })
}

type StripGeometry = {
  box: number
  plot: number
  strip: number
  legendToStrip: number
  onLegendRow: boolean
  underStrip: boolean
}

/** The price plot, the navigator's strip, and where its presets stand. */
const strip = (page: LayoutPage): Promise<StripGeometry> =>
  page.raw.evaluate(() => {
    const root = document.querySelector('[data-testid="k17-nav"]')!
    const rect = (selector: string): DOMRect =>
      root.querySelector(selector)!.getBoundingClientRect()
    const panes = '[data-slot="chart-pane"]'
    const plot = rect(`${panes}:nth-child(1) svg.ts-chart`)
    const nav = rect(`${panes}:nth-child(2) svg.ts-chart`)
    const legend = rect(`${panes}:nth-child(1) [data-basalt-chart-legend]`)
    const presets = rect('[data-basalt-navigator] button, [data-basalt-legend-end] button')
    return {
      box: rect('[data-slot="chart-box"]').height,
      plot: plot.height,
      strip: nav.height,
      legendToStrip: nav.top - legend.bottom,
      onLegendRow: presets.top < legend.bottom && presets.bottom > legend.top,
      underStrip: presets.top >= nav.bottom,
    }
  }) as Promise<StripGeometry>

for (const viewport of [PHONE, DESKTOP]) {
  layout(`a navigator pane is a slim strip at ${viewport.width}`, () => {
    test('the plot takes the box, nothing stands between its legend and the strip', async () => {
      const page = await open(viewport)
      await page.raw.waitForSelector('[data-testid="k17-nav"] [data-basalt-strip] svg.ts-chart')
      await page.settle()
      const g = await strip(page)
      expect(g.strip).toBeLessThanOrEqual(72)
      expect(g.plot).toBeGreaterThanOrEqual(3 * g.strip)
      // The legend row and the 4 px pane gap: no preset row in between.
      expect(g.legendToStrip).toBeLessThanOrEqual(12)
      expect(g.onLegendRow).toBe(viewport.width !== PHONE.width)
      expect(g.underStrip).toBe(viewport.width === PHONE.width)
    })
  })
}

layout('a bleeding card keeps the presets out of the way at every width', () => {
  test('never between the legend and the strip, and inside the card edge', async () => {
    const page = await open(DESKTOP)
    await page.raw.waitForSelector('[data-testid="k17-bleed"] [data-basalt-strip] svg.ts-chart')
    const places = (await page.raw.evaluate(async () => {
      const root = document.querySelector<HTMLElement>('[data-testid="k17-bleed"]')!
      const frame = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(done))
      const seen: { width: number; between: boolean; onRow: boolean; edge: number }[] = []
      for (let width = 360; width <= 720; width += 4) {
        root.style.width = `${width}px`
        for (let i = 0; i < 4; i++) await frame()
        const panes = '[data-slot="chart-pane"]'
        const rect = (selector: string): DOMRect =>
          root.querySelector(selector)!.getBoundingClientRect()
        const legend = rect(`${panes}:nth-child(1) [data-basalt-chart-legend]`)
        const nav = rect(`${panes}:nth-child(2) svg.ts-chart`)
        const buttons = [
          ...root.querySelectorAll(
            '[data-basalt-navigator] button, [data-basalt-legend-end] button',
          ),
        ].map((b) => b.getBoundingClientRect())
        const first = buttons[0]!
        const onRow = first.top < legend.bottom && first.bottom > legend.top
        seen.push({
          width,
          onRow,
          between: !onRow && first.top < nav.top,
          edge: root.getBoundingClientRect().right - buttons.at(-1)!.right,
        })
      }
      return seen
    })) as { width: number; between: boolean; onRow: boolean; edge: number }[]
    expect(places.filter((p) => p.between).map((p) => p.width)).toEqual([])
    // Both homes are met in the sweep, so the widths around the switch are in it.
    expect(new Set(places.map((p) => p.onRow)).size).toBe(2)
    expect(Math.min(...places.filter((p) => p.onRow).map((p) => p.edge))).toBeGreaterThanOrEqual(12)
  })
})
