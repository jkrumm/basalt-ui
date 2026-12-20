/**
 * The `area-fill` recipe in real Chrome: the engine writes the area mark's id where the site's rule can select
 * it, and the `mark-dots` mask paints the path in dots (painted and clear alternate along a line).
 *
 * The page is the gallery story `charts-area-fill` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { DESKTOP_1440 } from './shared'

const PLOT = '[data-testid="area"] svg'

async function open(): Promise<LayoutPage> {
  const page = await openStory('charts-area-fill', DESKTOP_1440, 'reduce')
  await page.raw.waitForSelector(PLOT)
  await page.settle()
  return page
}

/** The RGBA of the element's screenshot, decoded through a canvas of this page. */
async function pixels(
  page: LayoutPage,
): Promise<{ data: Uint8ClampedArray; width: number; height: number }> {
  const base64 = await page.raw.screenshotData(PLOT)
  const bitmap = await createImageBitmap(
    await (await fetch(`data:image/png;base64,${base64}`)).blob(),
  )
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext('2d')!
  context.drawImage(bitmap, 0, 0)
  return {
    data: context.getImageData(0, 0, bitmap.width, bitmap.height).data,
    width: bitmap.width,
    height: bitmap.height,
  }
}

/** The most paint/clear changes any one row of a band inside the area makes (the page's own surface is clear). */
async function busiestRow(page: LayoutPage): Promise<number> {
  const { data, width, height } = await pixels(page)
  const reading = (x: number, y: number): number => {
    const i = (y * width + x) * 4
    return data[i]! + data[i + 1]! + data[i + 2]!
  }
  let best = 0
  // Below the lowest value and above the axis labels; 30 rows, so one crosses the centre of a dot row.
  const from = Math.floor(height * 0.7)
  for (let y = from; y < from + 30; y++) {
    const surface = reading(width - 2, y)
    let painted = false
    let changes = 0
    for (let x = Math.floor(width * 0.1); x < Math.floor(width * 0.9); x++) {
      const now = Math.abs(reading(x, y) - surface) > 24
      if (now !== painted) changes++
      painted = now
    }
    best = Math.max(best, changes)
  }
  return best
}

describe('a dotted area', () => {
  test('the rule reaches the area path by the id the engine writes', async () => {
    const page = await open()
    const masked = await page.raw.evaluate(() =>
      [...document.querySelectorAll('[data-testid="area"] svg *')]
        .filter((n) => getComputedStyle(n).maskImage !== 'none')
        .map((n) => `${n.tagName} ${n.getAttribute('data-ts-key')}`),
    )
    expect(masked).toEqual(['g leads-area'])
  }, 60_000)

  test('pixels inside the area alternate between painted and clear along a line', async () => {
    const page = await open()
    expect(await busiestRow(page)).toBeGreaterThan(40)
    // Control: the same chart with the mask off is one solid run along every row.
    await page.raw.evaluate(() => {
      const style = document.createElement('style')
      style.textContent = '[data-ts-key^="leads-area"] { mask-image: none !important; }'
      document.head.append(style)
    })
    await page.settle()
    expect(await busiestRow(page)).toBeLessThan(6)
  }, 60_000)
})
