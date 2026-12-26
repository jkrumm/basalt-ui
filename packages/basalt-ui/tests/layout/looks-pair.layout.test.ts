/**
 * `/kit/looks` draws one set of parts twice, today beside proposed, so the owner can pick a look from
 * the built pair. In light the proposed column has its list and table bodies on the card face, a
 * lighter secondary ink, row names at 500 and one title face; today's column, and dark, stay as shipped.
 *
 * It serves `apps/playground/dist`, which `make check` and CI build before the layout suite.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { chromium } from 'playwright-core'
import type { Browser } from 'playwright-core'
import { readTestBrowser, testBrowserOptions } from '../support/test-browser'
import { closeLayoutSuite, CLOSE_BUDGET_MS, initLayoutSuite } from './harness'
import { BUILD_BUDGET_MS, servePlayground } from './playground-dist'
import type { PlaygroundServer } from './playground-dist'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip
afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

let server: PlaygroundServer | undefined
let browser: Browser | undefined

beforeAll(async () => {
  if (!ready) return
  server = servePlayground('looks-pair')
  browser = await chromium.launch(testBrowserOptions(readTestBrowser()))
}, BUILD_BUDGET_MS)

afterAll(async () => {
  server?.stop(true)
  await browser?.close()
}, CLOSE_BUDGET_MS)

type Look = {
  /** The fill behind each list and table body. */
  bodies: string[]
  /** Contrast of the secondary text on the card face. */
  secondary: number[]
  weights: string[]
  cardTitles: string[]
  sectionTitles: string[]
}

type Measured = { today: Look; proposed: Look; face: string; well: string }

async function measure(scheme: 'light' | 'dark'): Promise<Measured> {
  const context = await browser!.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: scheme,
    reducedMotion: 'reduce',
  })
  try {
    const page = await context.newPage()
    await page.goto(`${server!.url.origin}/kit/looks`)
    await page.waitForSelector('[data-looks="proposed"] [data-slot="table-entity-name"]')
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    return await page.evaluate(() => {
      const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
      /** Any computed color as sRGB bytes, `color-mix` results included. */
      const rgb = (color: string): [number, number, number] => {
        paint.fillStyle = color
        paint.fillRect(0, 0, 1, 1)
        const [r = 0, g = 0, b = 0] = paint.getImageData(0, 0, 1, 1).data
        return [r, g, b]
      }
      const token = (name: string): string => {
        const probe = document.body.appendChild(document.createElement('div'))
        probe.style.backgroundColor = `var(${name})`
        const value = rgb(getComputedStyle(probe).backgroundColor).join()
        probe.remove()
        return value
      }
      const luminance = (color: [number, number, number]): number => {
        const [r, g, b] = color.map((byte) => {
          const c = byte / 255
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
        }) as [number, number, number]
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const face = token('--basalt-card-face')
      const faceLuminance = luminance(face.split(',').map(Number) as [number, number, number])
      const look = (name: string) => {
        const root = document.querySelector(`[data-looks="${name}"]`)!
        const all = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)]
        return {
          bodies: all('[data-slot="row-list-row"], [data-slot="table-root"]').map((body) => {
            const inset = body.closest('[data-slot="inset"]')!
            return rgb(getComputedStyle(inset).backgroundColor).join()
          }),
          secondary: all('[data-slot="row-list-detail"]').map(
            (el) => (faceLuminance + 0.05) / (luminance(rgb(getComputedStyle(el).color)) + 0.05),
          ),
          weights: all('[data-slot="row-list-label"], [data-slot="table-entity-name"]').map(
            (el) => getComputedStyle(el).fontWeight,
          ),
          cardTitles: all('[data-slot="card"] h3').map((el) => getComputedStyle(el).fontFamily),
          sectionTitles: all('h2').map((el) => getComputedStyle(el).fontFamily),
        }
      }
      return {
        today: look('today'),
        proposed: look('proposed'),
        face,
        well: token('--basalt-inset'),
      }
    })
  } finally {
    await context.close()
  }
}

const only = <T>(values: readonly T[]): T[] => [...new Set(values)]

layout('the looks pair at 1440', () => {
  test('light: the proposed column is the proposal, today is as shipped', async () => {
    const { today, proposed, face, well } = await measure('light')
    // Six table rows share one inset with their head, and six suppliers one list.
    expect(proposed.bodies.length).toBeGreaterThan(6)
    expect(only(proposed.bodies)).toEqual([face])
    expect(only(today.bodies)).toEqual([well])

    expect(proposed.secondary.length).toBeGreaterThan(0)
    for (const ratio of proposed.secondary) {
      expect(ratio).toBeGreaterThan(5.2)
      expect(ratio).toBeLessThan(5.8)
    }
    for (const ratio of today.secondary) expect(ratio).toBeGreaterThan(6.5)

    expect(only(proposed.weights)).toEqual(['500'])
    expect(only(today.weights)).toEqual(['400'])

    expect(proposed.cardTitles.length).toBeGreaterThan(2)
    expect(only([...proposed.cardTitles, ...proposed.sectionTitles])).toHaveLength(1)
    expect(only([...today.cardTitles, ...today.sectionTitles])).toHaveLength(2)
  })

  test('dark: both columns are the same', async () => {
    const { today, proposed } = await measure('dark')
    expect(proposed).toEqual(today)
  })

  test('German: the inventory words of the parts table are translated', async () => {
    const context = await browser!.newContext({ viewport: { width: 1440, height: 900 } })
    try {
      const page = await context.newPage()
      const stored = JSON.stringify(JSON.stringify({ v: 1, value: 'de-DE' }))
      await page.addInitScript(`localStorage.setItem('basalt:playground:locale', ${stored})`)
      await page.goto(`${server!.url.origin}/kit/looks`)
      // "In stock" is a word of the reference pages' catalogue, not of the kit's.
      await page
        .locator('[data-looks="proposed"] [data-slot="table-root"]')
        .getByText('Auf Lager')
        .first()
        .waitFor({ timeout: 10_000 })
    } finally {
      await context.close()
    }
  })
})
