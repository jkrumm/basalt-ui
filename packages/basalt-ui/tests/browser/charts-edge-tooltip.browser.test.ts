/**
 * A tooltip of the last bar in a card at the page's right edge stays inside the viewport, in real Chrome:
 * happy-dom has no geometry. The page is the gallery story `charts-edge-tooltip` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import type { Viewport } from './shared'

const WIDE_1280: Viewport = { name: 'wide 1280', width: 1280, height: 900 }
const WIDE_1800: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }

async function focusLastBar(viewport: Viewport): Promise<LayoutPage> {
  const page = await openStory('charts-edge-tooltip', viewport, 'reduce')
  await page.raw.waitForSelector('[data-testid="edge"] svg')
  await page.raw.locator('[data-testid="edge"] [tabindex="0"]').first().focus()
  await page.raw.keyboard.press('ArrowRight')
  await page.settle()
  await page.raw.waitForTimeout(300)
  return page
}

const tooltipBox = (page: LayoutPage) =>
  page.raw.evaluate(() => {
    const tip = document.querySelector<HTMLElement>('.ts-chart-tooltip')
    if (!tip || tip.hidden || !tip.matches(':popover-open')) return undefined
    const box = tip.getBoundingClientRect()
    return {
      left: box.left,
      right: box.right,
      top: box.top,
      bottom: box.bottom,
      vw: window.innerWidth,
    }
  })

describe('the tooltip of the last bar at the page edge', () => {
  for (const viewport of [WIDE_1280, WIDE_1800]) {
    test(`stays inside the viewport at ${viewport.width}px`, async () => {
      const page = await focusLastBar(viewport)
      const box = await tooltipBox(page)
      expect(box, 'a tooltip is open').toBeDefined()
      expect(box!.left).toBeGreaterThanOrEqual(0)
      expect(box!.right).toBeLessThanOrEqual(box!.vw)
    }, 60_000)
  }
})
