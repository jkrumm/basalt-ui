/**
 * `SiteBand` of `basalt-ui/static` in real Chrome, from a document with no script: every ink reads at
 * 4.5:1 or more on every tone and backdrop in both schemes, and paper and forced colors drop the
 * pattern. A jsdom run cannot see this: the colors are mixed by the compiled sheet.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  closeLayoutSuite,
  initLayoutSuite,
  openDocument,
} from './harness'
import { Parts } from './fixture/static-band-parts'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

let scratch = ''
let css = ''

beforeAll(() => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'static-band-'))
  const cssOut = join(scratch, 'static-band.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const built = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'static-band.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (built.exitCode !== 0)
    throw new Error(`static-band: tailwind failed:\n${built.stderr.toString()}`)
  css = readFileSync(cssOut, 'utf8')
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

/** `theme` undefined leaves `data-theme` unset, so the system scheme applies. */
const doc = (theme: 'light' | 'dark' | undefined): string =>
  `<!doctype html><html lang="en"${theme === undefined ? '' : ` data-theme="${theme}"`}>` +
  '<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />' +
  `<title>static-band</title><style>${css}</style></head><body>${renderToString(createElement(Parts))}</body></html>`

type Page = Awaited<ReturnType<typeof openDocument>>

type Reading = { where: string; ratio: number }

/**
 * Each text's contrast against what is painted behind it: the backgrounds from the root down, and
 * under a `field` the tint at its strongest. A 1px grid or dot line is no text background.
 */
const readings = (page: Page): Promise<Reading[]> =>
  page.raw.evaluate(() => {
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const paint = (colors: readonly string[]): number => {
      for (const color of colors) {
        context.fillStyle = color
        context.fillRect(0, 0, 1, 1)
      }
      const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data]
        .slice(0, 3)
        .map((v) => v / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
    }
    const found: { where: string; ratio: number }[] = []
    for (const band of document.querySelectorAll<HTMLElement>('[data-slot="site-band"]')) {
      const tint =
        band.dataset['backdrop'] === 'field'
          ? getComputedStyle(band, '::before')
              .backgroundImage.match(/(?:rgba?|color|oklab)\([^()]*\)/g)
              ?.at(-1)
          : undefined
      for (const text of band.querySelectorAll<HTMLElement>('h1, p, a')) {
        const behind: string[] = []
        for (let el: HTMLElement | null = text; el !== null; el = el.parentElement) {
          behind.unshift(getComputedStyle(el).backgroundColor)
          if (el === band && tint !== undefined) behind.splice(1, 0, tint)
        }
        const back = paint(['white', ...behind])
        const ink = paint(['white', ...behind, getComputedStyle(text).color])
        const [high, low] = ink > back ? [ink, back] : [back, ink]
        found.push({
          where: `${band.id} ${text.textContent}`,
          ratio: (high + 0.05) / (low + 0.05),
        })
      }
    }
    return found
  })

const canvasOf = (page: Page, id: string): Promise<string> =>
  page.raw.$eval(`#${id}`, (el) => getComputedStyle(el).backgroundColor)

const patterns = (page: Page): Promise<string[]> =>
  page.raw.$$eval('[data-slot="site-band"]', (bands) =>
    bands
      .filter((el) => (el as HTMLElement).dataset['backdrop'] !== 'none')
      .map((el) => getComputedStyle(el, '::before').display),
  )

layout('static band', () => {
  test('every ink reads at 4.5:1 or more on every tone and backdrop in both schemes', async () => {
    const canvases: Record<string, string[]> = {}
    const nights: string[] = []
    for (const [name, theme, scheme] of [
      ['light', 'light', 'light'],
      ['dark', 'dark', 'dark'],
      ['system light', undefined, 'light'],
      ['system dark', undefined, 'dark'],
    ] as const) {
      const page = await openDocument(doc(theme), DESKTOP_1440, { reducedMotion: 'reduce' })
      await page.raw.emulateMedia({ colorScheme: scheme })
      await page.settle()
      const all = await readings(page)
      // 20 hero bands, each: title, description, two actions, brand ink, a primary pair, four inks and a card line.
      expect(all).toHaveLength(20 * 11)
      expect(
        all.filter((r) => r.ratio < 4.5).map((r) => `${name} ${r.where} ${r.ratio.toFixed(2)}`),
      ).toEqual([])
      canvases[name] = [await canvasOf(page, 'canvas-none'), await canvasOf(page, 'inverted-none')]
      nights.push(await canvasOf(page, 'night-none'))
    }
    // `inverted` is the other scheme's canvas, under the attribute and under the system scheme.
    expect(canvases['light']).toEqual((canvases['dark'] ?? []).toReversed())
    expect(canvases['system light']).toEqual(canvases['light'] ?? [])
    expect(canvases['system dark']).toEqual(canvases['dark'] ?? [])
    // `night` is the dark canvas in every scheme: `inverted`'s canvas on a light page.
    expect(canvases['light']?.[0]).not.toEqual(canvases['light']?.[1])
    expect(nights).toEqual(Array(4).fill(canvases['light']?.[1]))
  })

  test('the padding grows from a phone to a wide screen, and a field ends with its product', async () => {
    for (const [viewport, top] of [
      [PHONE, 48],
      [DESKTOP_1440, 115.2],
    ] as const) {
      const page = await openDocument(doc('light'), viewport, { reducedMotion: 'reduce' })
      await page.settle()
      const pad = await page.raw.$$eval('#canvas-grid, #canvas-field', (bands) =>
        bands.map((band) => {
          const style = getComputedStyle(band)
          const block = band.querySelector('section > div')!
          return [
            Number.parseFloat(style.paddingTop),
            Number.parseFloat(style.paddingBottom),
            Number.parseFloat(getComputedStyle(block).paddingTop),
          ]
        }),
      )
      expect(pad[0]?.[0]).toBeCloseTo(top, 0)
      expect(pad[0]?.[1]).toBeCloseTo(top, 0)
      expect(pad[0]?.[2]).toBe(0)
      expect(pad[1]?.[1]).toBe(0)
      // On `brand` there is no field to end with, so the padding stays.
      for (const [selector, side, expected] of [
        ['#brand-field', 'paddingBottom', top],
        ['#facts dl', 'paddingTop', 0],
      ] as const) {
        const px = await page.raw.$eval(
          selector,
          (el, edge) => Number.parseFloat(getComputedStyle(el)[edge]),
          side,
        )
        expect(px).toBeCloseTo(expected, 0)
      }
      // The phone's screen is no landing block: it keeps its own padding.
      expect(
        await page.raw.$eval('#phone [data-slot="site-phone-frame"] > div', (screen) =>
          Number.parseFloat(getComputedStyle(screen).paddingTop),
        ),
      ).toBe(24)
    }
  })

  test('paper and forced colors drop the pattern, and paper keeps the page light', async () => {
    const page = await openDocument(doc('dark'), DESKTOP_1440, { reducedMotion: 'reduce' })
    await page.settle()
    expect(new Set(await patterns(page))).toEqual(new Set(['block']))
    await page.raw.emulateMedia({ forcedColors: 'active' })
    expect(new Set(await patterns(page))).toEqual(new Set(['none']))
    await page.raw.emulateMedia({ forcedColors: 'none', media: 'print' })
    expect(new Set(await patterns(page))).toEqual(new Set(['none']))
    const inks = await page.raw.$$eval('h1', (titles) =>
      titles.map((el) => getComputedStyle(el).color),
    )
    expect(new Set(inks).size).toBe(1)
    const paper = await readings(page)
    expect(paper.filter((r) => r.ratio < 4.5)).toEqual([])
  })
})
