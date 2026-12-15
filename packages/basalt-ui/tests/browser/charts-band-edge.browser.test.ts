/**
 * Category x ticks and the spoken tooltip, in real Chrome: the first label of a band axis never meets the
 * lowest y label, and a keyboard step says its reading as a sentence. happy-dom has no geometry.
 *
 * The page is the gallery story `charts-band-edge` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

async function open(viewport: Viewport, scheme?: 'dark'): Promise<LayoutPage> {
  const page = await openStory('charts-band-edge', viewport, 'reduce')
  await page.raw.waitForSelector('[data-testid="w52"] svg')
  if (scheme === 'dark') {
    await page.raw.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  }
  await page.settle()
  return page
}

/** Pairs of axis labels that cover each other by more than a hairline (the shot's own rule), at one width. */
const meetingTicks = (page: LayoutPage, width: number): Promise<string[]> =>
  page.raw.evaluate(async (w) => {
    document.querySelector('main')!.style.width = `${w}px`
    // The chart measures its box through a ResizeObserver, then redraws.
    await new Promise((resolve) => setTimeout(resolve, 150))
    return [...document.querySelectorAll('section')].flatMap((section) => {
      const texts = [...section.querySelectorAll('g.ts-chart__axes text')].map((node) => ({
        text: node.textContent,
        box: node.getBoundingClientRect(),
      }))
      return texts.flatMap((a, i) =>
        texts
          .slice(i + 1)
          .filter(
            (b) =>
              Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 2 &&
              Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) > 2,
          )
          .map((b) => `${w} ${section.dataset['testid']}: ${a.text} x ${b.text}`),
      )
    })
  }, width)

describe('bars with a category x', () => {
  test('no two axis labels meet from a phone to a wide desktop', async () => {
    const page = await open({ name: 'wide', width: 1800, height: 1200 })
    const meets: string[] = []
    for (let width = 320; width <= 1800; width += 120)
      meets.push(...(await meetingTicks(page, width)))
    expect(meets).toEqual([])
  }, 60_000)

  test('a keyboard step says title, label and value apart, once', async () => {
    const page = await open(PHONE)
    await page.raw.locator('[data-testid="w52"] [tabindex="0"]').first().focus()
    await page.raw.keyboard.press('ArrowRight')
    await page.raw.keyboard.press('ArrowRight')
    await page.settle()
    await page.raw.waitForTimeout(300)
    const live = await page.raw.evaluate(() =>
      [...document.querySelectorAll('[aria-live]')]
        .map((node) => node.textContent)
        .filter((text) => text !== ''),
    )
    expect(live).toEqual(['Dec 29, Rounds: 174'])
  }, 60_000)
})
