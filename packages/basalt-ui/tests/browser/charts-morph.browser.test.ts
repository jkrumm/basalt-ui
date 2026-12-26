/**
 * `morph` (Issue 11611) in real Chrome: the marks of a chart that asks for it are still moving 60 ms
 * after its data changed, and every other chart, and every resize, is at its end at once.
 *
 * The page is the gallery story `charts-morph` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { DESKTOP_1440 } from './shared'

const PAIRS = ['morph-on', 'morph-off', 'morph-still'] as const
type Pair = (typeof PAIRS)[number]
type Shapes = Record<Pair, { line: string; bars: string }>

async function open(motion: 'reduce' | 'no-preference'): Promise<LayoutPage> {
  const page = await openStory('charts-morph', DESKTOP_1440, motion, 'fine')
  await page.raw.waitForSelector('[data-testid="morph-still"] rect[data-ts-key*="bars"]')
  await page.raw.waitForTimeout(600)
  return page
}

/** Every mark's geometry, per pair, 60 ms and 600 ms after a click on `button`. */
const after = (page: LayoutPage, button: string): Promise<{ early: Shapes; late: Shapes }> =>
  page.raw.evaluate(
    async ({ button, pairs }) => {
      const read = () =>
        Object.fromEntries(
          pairs.map((pair) => {
            const [lines, bars] = document.querySelectorAll(`[data-testid="${pair}"] svg.ts-chart`)
            const shape = (svg: Element, selector: string, names: string[]) =>
              [...svg.querySelectorAll(selector)]
                .map((el) => names.map((n) => el.getAttribute(n)).join(' '))
                .join('|')
            return [
              pair,
              {
                line: shape(lines!, 'path[data-ts-key*="count"]', ['d']),
                bars: shape(bars!, 'rect[data-ts-key*="bars"]', ['x', 'y', 'width', 'height']),
              },
            ]
          }),
        ) as never
      const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
      document.querySelector<HTMLButtonElement>(`[data-testid="${button}"]`)!.click()
      await wait(60)
      const early = read()
      await wait(540)
      return { early, late: read() }
    },
    { button, pairs: PAIRS },
  )

describe('morph', () => {
  test('the marks glide to new data, only on a chart that asks', async () => {
    const page = await open('no-preference')
    const { early, late } = await after(page, 'morph-next')
    for (const pair of PAIRS) {
      expect(late[pair].line, pair).not.toBe('')
      expect(late[pair].bars, pair).not.toBe('')
    }
    expect(early['morph-on'].line).not.toBe(late['morph-on'].line)
    expect(early['morph-on'].bars).not.toBe(late['morph-on'].bars)
    expect(early['morph-off']).toEqual(late['morph-off'])
    expect(early['morph-still']).toEqual(late['morph-still'])
  })

  test('under reduced motion every chart is at its end at once', async () => {
    const page = await open('reduce')
    const { early, late } = await after(page, 'morph-next')
    expect(early).toEqual(late)
  })

  test('a resize is immediate', async () => {
    const page = await open('no-preference')
    const { early, late } = await after(page, 'morph-narrow')
    expect(early).toEqual(late)
  })
})
