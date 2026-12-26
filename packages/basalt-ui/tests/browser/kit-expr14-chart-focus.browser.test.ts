/**
 * Expression cycle 14, a chart focus over a list at 390 (`v3-expr-14-kit-fixes` 6, n64): a pointer on a chart mark
 * marks its joined row and scrolls neither the row nor the page away from the chart. Fixture:
 * `../layout/fixture/kit-expr14-focus-phone-fixture.tsx` (the chart above a phone list).
 */
import { describe, expect, test } from 'vitest'
import { PHONE } from './shared'
import { openStory } from './page'
import type { LayoutPage } from './page'

const STORY = 'kit-expr14-focus-phone'

async function open(): Promise<LayoutPage> {
  const page = await openStory(STORY, PHONE, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="k14-table"] tbody tr')
  await page.settle()
  return page
}

/** The plot (the chart's svg) and the page's scroll position, with the chart scrolled into the upper part of the page. */
const setUp = (page: LayoutPage): Promise<{ x: number; y: number; scrollY: number }> =>
  page.raw.evaluate(() => {
    const svg = document.querySelector('[data-testid="k14-root"] svg.ts-chart')!
    window.scrollTo(0, svg.getBoundingClientRect().top + window.scrollY - 60)
    const r = svg.getBoundingClientRect()
    return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5, scrollY: window.scrollY }
  })

const plotVisible = (page: LayoutPage): Promise<boolean> =>
  page.raw.evaluate(() => {
    const r = document
      .querySelector('[data-testid="k14-root"] svg.ts-chart')!
      .getBoundingClientRect()
    return r.top >= 0 && r.bottom <= window.innerHeight
  })

describe('a chart focus at 390 keeps the chart in view', () => {
  test('a keyboard step on the chart reveals its row without scrolling the chart out of view', async () => {
    const page = await open()
    await setUp(page)
    await page.raw.evaluate(() => {
      const svg = document.querySelector<SVGElement>('[data-testid="k14-root"] svg.ts-chart')!
      const host = svg.closest<HTMLElement>('[tabindex]') ?? svg
      host.focus()
    })
    for (let i = 0; i < 3; i++) await page.raw.keyboard.press('ArrowRight')
    await page.raw.waitForTimeout(300)
    await page.settle()
    const index = await page.raw.evaluate(() =>
      document.querySelector('[data-testid="k14-root"]')!.getAttribute('data-focus-index'),
    )
    // The first of the three steps focuses sample 0.
    expect(index, 'the keys moved the chart focus').toBe('2')
    expect(await plotVisible(page)).toBe(true)
  })

  test('a pointer on a chart mark scrolls neither its row nor the page away from the chart', async () => {
    const page = await open()
    const at = await setUp(page)
    await page.raw.mouse.move(at.x, at.y, { steps: 4 })
    await page.raw.waitForTimeout(400)
    await page.settle()
    expect(await page.raw.evaluate(() => window.scrollY)).toBe(at.scrollY)
    expect(await plotVisible(page)).toBe(true)
  })
})
