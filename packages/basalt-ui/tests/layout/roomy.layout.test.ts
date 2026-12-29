/**
 * `AppShell roomy` with the page head and `Section`, measured on the built playground's `/kit/roomy`
 * in a real browser: 32 px between the head and each section and in the 8 to 4 split, 24 px at the
 * page's edge from 840 (16 on a phone), the headline 24/32 and the rule in the middle of the gap.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
import type { Viewport } from './harness'
import { BUILD_BUDGET_MS, servePlayground } from './playground-dist'
import type { PlaygroundServer } from './playground-dist'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip
afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

let server: PlaygroundServer | undefined

beforeAll(() => {
  if (ready) server = servePlayground('roomy')
}, BUILD_BUDGET_MS)

afterAll(() => server?.stop(true))

async function measure(viewport: Viewport) {
  const page = await openDocument('<!doctype html><html><body></body></html>', viewport)
  await page.raw.goto(new URL('/kit/roomy', server!.url).href)
  await page.raw.waitForSelector('[data-slot="section"] [data-slot="card-grid"]')
  await page.raw.evaluate(() => document.fonts.ready.then(() => undefined))
  await page.settle()
  return page.raw.evaluate(() => {
    const main = document.querySelector<HTMLElement>('[data-slot="page-main"]')!
    const blocks = [
      ...main.querySelectorAll<HTMLElement>(
        ':scope > [data-slot="page-summary"], :scope > [data-slot="section"]',
      ),
    ]
    const rects = blocks.map((el) => el.getBoundingClientRect())
    const gaps = rects.slice(1).map((r, i) => r.top - rects[i]!.bottom)
    const cells = [...main.querySelectorAll<HTMLElement>('[data-slot="card-grid"] > *')].map((el) =>
      el.getBoundingClientRect(),
    )
    const [lead, side] = [cells[0]!, cells[1]!]
    const stacked = side.top >= lead.bottom
    const headline = getComputedStyle(main.querySelector('h2')!)
    const ruled = blocks[2]!
    const acts = main.querySelector('[data-slot="page-summary-actions"]')!.getBoundingClientRect()
    const line = main.querySelector('h2')!.getBoundingClientRect()
    return {
      edge: parseFloat(getComputedStyle(main).paddingLeft),
      gaps,
      stacked,
      split: stacked ? side.top - lead.bottom : side.left - lead.right,
      headline: [headline.fontSize, headline.lineHeight],
      rule: parseFloat(getComputedStyle(ruled, '::before').top),
      overflow: main.scrollWidth - main.clientWidth,
      actsEnd:
        main.getBoundingClientRect().right -
        parseFloat(getComputedStyle(main).paddingRight) -
        acts.right,
      actsBelow: acts.top - line.top,
    }
  })
}

const VIEWPORTS: readonly Viewport[] = [
  { name: 'wide desktop', width: 1800, height: 1200 },
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'tablet', width: 800, height: 1100 },
  PHONE,
]

layout('a roomy page on the playground', () => {
  for (const viewport of VIEWPORTS) {
    test(`${viewport.width}: the head, three sections and the split keep their gaps`, async () => {
      const m = await measure(viewport)
      expect(m.edge).toBe(viewport.width < 840 ? 16 : 24)
      expect(m.gaps).toEqual([32, 32, 32])
      expect(m.split).toBeCloseTo(32, 0)
      expect(m.stacked).toBe(viewport.width < 1000)
      expect(m.headline).toEqual(['24px', '32px'])
      expect(m.rule).toBeCloseTo(-16, 0)
      expect(m.overflow).toBe(0)
      expect(m.actsEnd).toBeCloseTo(0, 0)
      // On the headline's line, or on the line under it where a phone has no room.
      if (viewport.width >= 840) expect(m.actsBelow).toBeCloseTo(0, 0)
    })
  }
})
