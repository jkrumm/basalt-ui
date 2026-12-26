/**
 * A pinned chart tooltip passes the mouse wheel on to the shell scroller (Issue 7322), in real Chrome at
 * 1440: a click pins the tooltip (`data-sticky`), a fixed top-layer element, and a wheel turn with the
 * pointer over it must move the scroller around the chart, not vanish into the viewport.
 *
 * The page is the gallery story `charts-pinned-tooltip` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { DESKTOP_1440 } from './shared'

const TOOLTIP = '.ts-chart-tooltip[data-sticky="true"]'
const MAIN = '[data-testid="pt-main"]'

async function open(): Promise<LayoutPage> {
  const page = await openStory('charts-pinned-tooltip', DESKTOP_1440, 'reduce')
  await page.raw.waitForSelector('[data-testid="pt-chart"] svg.ts-chart')
  await page.raw.evaluate(() => {
    document
      .querySelector('[data-testid="pt-chart"]')!
      .scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  await page.quiesce()
  return page
}

const scrollTop = (page: LayoutPage): Promise<number> => page.raw.$eval(MAIN, (el) => el.scrollTop)

/** Clicks the plot at `fraction` of its width and returns the centre of the tooltip it pinned. */
async function pinAt(page: LayoutPage, fraction: number): Promise<{ x: number; y: number }> {
  const plot = await page.raw.$eval('[data-testid="pt-chart"] svg.ts-chart', (el) => {
    const r = el.getBoundingClientRect()
    return { left: r.left, top: r.top, width: r.width, height: r.height }
  })
  await page.raw.mouse.click(plot.left + plot.width * fraction, plot.top + plot.height / 2)
  await page.raw.waitForSelector(TOOLTIP)
  await page.settle()
  return page.raw.$eval(TOOLTIP, (el) => {
    const r = el.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  })
}

describe('a pinned chart tooltip and the mouse wheel', () => {
  test('a wheel turn over the pinned tooltip scrolls the main scroller, 10 of 10', async () => {
    const page = await open()
    const moved: boolean[] = []
    for (let i = 0; i < 10; i++) {
      await page.raw.$eval(MAIN, (el) => {
        el.scrollTop = 500
      })
      await page.quiesce()
      const centre = await pinAt(page, 0.15 + i * 0.07)
      await page.raw.mouse.move(centre.x, centre.y)
      // The pointer is on the tooltip, not the chart: the case that lost the turn.
      const over = await page.raw.evaluate(
        ({ x, y }) =>
          (document.elementFromPoint(x, y)?.closest('.ts-chart-tooltip') ?? null) !== null,
        centre,
      )
      expect(over, 'the pointer sits on the pinned tooltip').toBe(true)
      const before = await scrollTop(page)
      await page.raw.mouse.wheel(0, 120)
      await page.settle()
      moved.push((await scrollTop(page)) > before)
      // Escape unpins; a second click on a pinned point would toggle it off.
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForSelector(TOOLTIP, { state: 'hidden' })
    }
    expect(moved).toEqual(Array(10).fill(true))
  })

  test('the tooltip still pins, keeps its text selectable and closes on Escape', async () => {
    const page = await open()
    await pinAt(page, 0.5)
    expect(await page.raw.$eval(TOOLTIP, (el) => getComputedStyle(el).userSelect)).toBe('text')
    expect(await page.raw.$eval(TOOLTIP, (el) => getComputedStyle(el).pointerEvents)).toBe('auto')
    await page.raw.keyboard.press('Escape')
    await page.settle()
    await page.raw.waitForSelector(TOOLTIP, { state: 'hidden' })
  })

  test('a wheel turn over the chart, with no pin, still scrolls', async () => {
    const page = await open()
    const plot = await page.raw.$eval('[data-testid="pt-chart"] svg.ts-chart', (el) => {
      const r = el.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    })
    await page.raw.mouse.move(plot.x, plot.y)
    const before = await scrollTop(page)
    await page.raw.mouse.wheel(0, 120)
    await page.settle()
    expect(await scrollTop(page)).toBeGreaterThan(before)
  })
})
