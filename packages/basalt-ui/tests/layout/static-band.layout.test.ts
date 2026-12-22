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
import { emitExtra } from '../../src/cli/tokens-css-extra'
import { Parts, SERIES } from './fixture/static-band-parts'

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
  const app = emitExtra({ series: SERIES }, 'fixture', '')
  if (!app.ok) throw new Error(app.error)
  css = readFileSync(cssOut, 'utf8') + app.css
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
 * Each text's contrast against what is painted behind it: the backgrounds from the root down, under a
 * `field` the tint at its strongest, and under a `mesh` the darkest and the lightest pixel it paints
 * anywhere. A 1px grid or dot line is no text background.
 */
const readings = (page: Page, grounds: Record<string, string[]> = {}): Promise<Reading[]> =>
  page.raw.evaluate((painted) => {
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
      for (const text of band.querySelectorAll<HTMLElement>(
        'h1, p, a, [data-slot="site-highlight"]',
      )) {
        // The backgrounds up to the band are under its backdrop, the content's are over it.
        const under: string[] = []
        const over: string[] = []
        let layer = over
        for (let el: HTMLElement | null = text; el !== null; el = el.parentElement) {
          if (el === band) layer = under
          layer.unshift(getComputedStyle(el).backgroundColor)
        }
        const ratios = (painted[band.id] ?? [tint ?? 'transparent']).map((ground) => {
          const stack = ['white', ...under, ground, ...over]
          const back = paint(stack)
          const ink = paint([...stack, getComputedStyle(text).color])
          const [high, low] = ink > back ? [ink, back] : [back, ink]
          return (high + 0.05) / (low + 0.05)
        })
        found.push({ where: `${band.id} ${text.textContent}`, ratio: Math.min(...ratios) })
      }
    }
    return found
  }, grounds)

/**
 * What a band's picture holds: the furthest any channel is from its surface color (over the whole
 * band, over its last pixel row and over the 24px at both sides), and its darkest and lightest pixel.
 * Hide the content first, so every pixel is backdrop.
 */
const picture = async (
  page: Page,
  id: string,
): Promise<{ anywhere: number; lastRow: number; sides: number; extremes: string[] }> => {
  const band = page.raw.locator(`#${id}`)
  // Whole pixels inside the band: a fraction of a row would show the next band's color.
  const clip = await band.evaluate((el) => {
    const box = el.getBoundingClientRect()
    const x = Math.ceil(box.left)
    const y = Math.ceil(box.top + window.scrollY)
    return {
      x,
      y,
      width: Math.floor(box.right) - x,
      height: Math.floor(box.bottom + window.scrollY) - y,
    }
  })
  const png = (await page.raw.screenshot({ clip, fullPage: true, scale: 'css' })).toString('base64')
  return band.evaluate(async (el, data) => {
    const image = new Image()
    image.src = `data:image/png;base64,${data}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d', { willReadFrequently: true })!
    context.fillStyle = getComputedStyle(el).backgroundColor
    context.fillRect(0, 0, 1, 1)
    const surface = context.getImageData(0, 0, 1, 1).data
    context.drawImage(image, 0, 0)
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    const away = { anywhere: 0, lastRow: 0, sides: 0 }
    let darkest = { sum: Infinity, at: 0 }
    let lightest = { sum: -Infinity, at: 0 }
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4
        const sum = 0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!
        if (sum < darkest.sum) darkest = { sum, at: i }
        if (sum > lightest.sum) lightest = { sum, at: i }
        const off = Math.max(
          Math.abs(pixels[i]! - surface[0]!),
          Math.abs(pixels[i + 1]! - surface[1]!),
          Math.abs(pixels[i + 2]! - surface[2]!),
        )
        away.anywhere = Math.max(away.anywhere, off)
        if (y === canvas.height - 1) away.lastRow = Math.max(away.lastRow, off)
        if (x < 24 || x >= canvas.width - 24) away.sides = Math.max(away.sides, off)
      }
    }
    const extremes = [darkest.at, lightest.at].map(
      (i) => `rgb(${pixels[i]} ${pixels[i + 1]} ${pixels[i + 2]})`,
    )
    return { ...away, extremes }
  }, png)
}

const hideContent = (page: Page): Promise<unknown> =>
  page.raw.addStyleTag({ content: '[data-slot="site-band"] > * { visibility: hidden }' })

/** The darkest and the lightest pixel each `mesh` band paints over its drift, by band id. */
const meshGrounds = async (page: Page): Promise<Record<string, string[]>> => {
  await hideContent(page)
  const ids = await page.raw.$$eval('[data-backdrop="mesh"]', (bands) => bands.map((el) => el.id))
  const grounds: Record<string, string[]> = {}
  for (const id of ids) {
    grounds[id] = []
    for (const at of [0, 30_000, 60_000]) {
      const drifting = await page.raw.locator(`#${id}`).evaluate((el, time) => {
        const animations = el.getAnimations({ subtree: true })
        for (const animation of animations) {
          animation.pause()
          animation.currentTime = time
        }
        return animations.length
      }, at)
      // The lights drift where motion is allowed.
      expect(drifting, id).toBe(1)
      grounds[id].push(...(await picture(page, id)).extremes)
    }
  }
  return grounds
}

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
      const moving = await openDocument(doc(theme), DESKTOP_1440, {
        reducedMotion: 'no-preference',
      })
      await moving.raw.emulateMedia({ colorScheme: scheme })
      await moving.settle()
      const grounds = await meshGrounds(moving)
      expect(Object.keys(grounds)).toHaveLength(5)
      const all = await readings(page, grounds)
      // 25 hero bands, each: title, its highlighted word, description, two actions, brand ink, a
      // primary pair, four inks, a series figure and a card line.
      expect(all).toHaveLength(25 * 13)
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

  test('the highlighted word sits on the brand fill in its ink, and paper prints it plain', async () => {
    for (const theme of ['light', 'dark'] as const) {
      const page = await openDocument(doc(theme), DESKTOP_1440, { reducedMotion: 'reduce' })
      await page.settle()
      const paints = (): Promise<{ got: string[]; want: string[] }[]> =>
        page.raw.$$eval('[data-slot="site-highlight"]', (words) =>
          words.map((word) => {
            // A sibling resolves the band's own tokens, so a `brand` band expects the swapped pair.
            const probe = document.createElement('span')
            probe.style.background = 'var(--basalt-brand-fill)'
            probe.style.color = 'var(--basalt-on-brand)'
            word.parentElement!.append(probe)
            const read = (el: Element): string[] => [
              getComputedStyle(el).backgroundColor,
              getComputedStyle(el).color,
            ]
            const found = { got: read(word), want: read(probe) }
            probe.remove()
            return found
          }),
        )
      const screen = await paints()
      expect(screen).toHaveLength(25)
      for (const { got, want } of screen) {
        expect(got, theme).toEqual(want)
        expect(got[0], theme).not.toBe('rgba(0, 0, 0, 0)')
      }
      await page.raw.emulateMedia({ media: 'print' })
      const paper = await page.raw.$$eval('[data-slot="site-highlight"]', (words) =>
        words.map((word) => [
          getComputedStyle(word).backgroundColor,
          getComputedStyle(word).color === getComputedStyle(word.parentElement!).color,
        ]),
      )
      expect(paper).toEqual(Array(25).fill(['rgba(0, 0, 0, 0)', true]))
    }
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

  test('grid, dots and mesh end on the surface at the bottom edge, and no line reaches a side', async () => {
    for (const theme of ['light', 'dark'] as const) {
      for (const viewport of [PHONE, DESKTOP_1440]) {
        const page = await openDocument(doc(theme), viewport, { reducedMotion: 'reduce' })
        // The backdrop alone: the content is no pattern pixel.
        await hideContent(page)
        await page.settle()
        for (const backdrop of ['grid', 'dots', 'mesh'] as const) {
          const away = await picture(page, `raised-${backdrop}`)
          const where = `${theme} ${viewport.width} ${backdrop}`
          // The backdrop is drawn at all, so the two edges below are not empty by default.
          expect(away.anywhere, where).toBeGreaterThan(2)
          expect(away.lastRow, `${where} bottom row`).toBeLessThanOrEqual(2)
          if (backdrop !== 'mesh') expect(away.sides, `${where} sides`).toBe(0)
        }
      }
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
