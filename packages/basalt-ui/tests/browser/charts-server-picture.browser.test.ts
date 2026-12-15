/**
 * The server picture in real Chrome: it shows only in a box of the width it was drawn for, so no
 * box scales it (and its tick labels) before the engine measures; hydrated, every chart fills its
 * own box.
 *
 * The page is the gallery story `charts-server-picture` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { DESKTOP_1440 } from './shared'

type Picture = { box: number; svg: number; shown: boolean; viewBox: string }

/** Per box: its width, the svg's, and whether the svg sits in the box or is parked off the page. */
const pictures = (page: LayoutPage): Promise<Record<string, Picture>> =>
  page.raw.evaluate(() =>
    Object.fromEntries(
      ['wide', 'drawn', 'phone'].map((id) => {
        const box = document.querySelector(`[data-testid="${id}"] [data-basalt-box]`)!
        const svg = box.querySelector('svg.ts-chart')!
        const at = svg.getBoundingClientRect()
        const frame = box.getBoundingClientRect()
        return [
          id,
          {
            box: frame.width,
            svg: at.width,
            shown: Math.abs(at.top - frame.top) < 1,
            viewBox: svg.getAttribute('viewBox')!,
          },
        ]
      }),
    ),
  )

describe('the server picture', () => {
  test('is never scaled: it shows at its own width and nowhere else', async () => {
    const page = await openStory('charts-server-picture', DESKTOP_1440)
    await page.raw.waitForSelector('svg.ts-chart')
    const shipped = await pictures(page)
    expect(shipped['wide']!.shown).toBe(false)
    expect(shipped['phone']!.shown).toBe(false)
    expect(shipped['drawn']).toEqual({ box: 640, svg: 640, shown: true, viewBox: '0 0 640 220' })

    await page.raw.evaluate(() => (window as unknown as { hydrate: () => void }).hydrate())
    await page.raw.waitForFunction(() =>
      [...document.querySelectorAll('svg.ts-chart')].every(
        (svg) =>
          svg.getAttribute('viewBox')!.split(' ')[2] ===
          String(Math.round(svg.closest('[data-basalt-box]')!.getBoundingClientRect().width)),
      ),
    )
    await page.settle()
    for (const picture of Object.values(await pictures(page))) {
      expect(picture.shown).toBe(true)
      expect(picture.svg).toBe(picture.box)
    }
  })
})
