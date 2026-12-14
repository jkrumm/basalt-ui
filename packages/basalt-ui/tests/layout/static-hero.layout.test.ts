/**
 * `SiteHero`'s one effect in real Chrome, on the site sheet and with no script: under reduced motion
 * the video is gone and its poster stays, the title over the scrim stays readable in both schemes, and
 * no effect widens a phone.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { compile } from 'tailwindcss'
import { SiteHero } from '../../src/static/hero'
import type { SiteHeroProps } from '../../src/static/hero'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const CSS_DIR = join(import.meta.dirname, '..', '..', 'src', 'css')
const require = createRequire(import.meta.url)
const TAILWIND = join(dirname(require.resolve('tailwindcss/package.json')), 'index.css')

/** A flat mid grey, the poster a title is hardest to read over in both schemes at once. */
const GREY =
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="gray"/></svg>'

const hero = (effect: Pick<SiteHeroProps, 'accent'> | Pick<SiteHeroProps, 'video'>): string =>
  renderToStaticMarkup(
    createElement(SiteHero, {
      title: 'Plan a sprint in one call',
      description: 'Estimate together, without an account.',
      actions: [{ href: '/room', label: 'Start a room', primary: true }],
      media: createElement('img', { src: '/poster.svg', alt: 'A planning room' }),
      ...effect,
    } as SiteHeroProps),
  )

const BODIES = {
  beam: hero({ accent: 'beam' }),
  mesh: hero({ accent: 'mesh' }),
  video: hero({ video: { src: '/loop.mp4', type: 'video/mp4', poster: '/poster.svg' } }),
}

let css = ''

beforeAll(async () => {
  const { build } = await compile(readFileSync(join(CSS_DIR, 'static.css'), 'utf8'), {
    base: CSS_DIR,
    loadStylesheet: async (id) => {
      const path = id === 'tailwindcss' ? TAILWIND : join(CSS_DIR, id)
      return { path, base: dirname(path), content: readFileSync(path, 'utf8') }
    },
  })
  css = build(
    [
      ...Object.values(BODIES)
        .join('')
        .matchAll(/class="([^"]+)"/g),
    ].flatMap((m) => m[1]!.replaceAll('&amp;', '&').split(' ')),
  )
})

const open = async (
  body: string,
  {
    theme = 'light',
    reducedMotion = 'no-preference',
    still = false,
  }: { theme?: string; reducedMotion?: 'reduce' | 'no-preference'; still?: boolean } = {},
): Promise<LayoutPage> => {
  const page = await openDocument(
    `<!doctype html><html lang="en" data-theme="${theme}"${still ? ' data-motion="reduced"' : ''}><head>` +
      '<meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />' +
      `<title>static-hero</title><style>${css}</style></head><body>${body}</body></html>`,
    PHONE,
    { reducedMotion },
  )
  await page.raw.route('**/poster.svg', (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: GREY }),
  )
  await page.raw.reload({ waitUntil: 'networkidle' })
  return page
}

const backdrop = (page: LayoutPage) =>
  page.raw.evaluate(() => {
    const poster = document.querySelector<HTMLImageElement>('[data-slot="site-hero"] img')!
    return {
      video: getComputedStyle(document.querySelector('video')!).display,
      poster: poster.checkVisibility() && poster.naturalWidth > 0,
    }
  })

/** The title's lowest contrast against any pixel behind it, with the content hidden. */
const titleContrast = async (page: LayoutPage): Promise<{ lowest: number; shades: number }> => {
  const title = page.raw.locator('h1')
  const ink = await title.evaluate((node) => getComputedStyle(node).color)
  const box = (await title.boundingBox())!
  await page.raw.addStyleTag({
    content: '[data-slot="site-hero"] > div:last-child { visibility: hidden }',
  })
  const png = (await page.raw.screenshot({ clip: box })).toString('base64')
  return page.raw.evaluate(
    async ([data, color]) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d', { willReadFrequently: true })!
      const luminance = (at: number, pixels: Uint8ClampedArray): number => {
        const [x, y, z] = [0, 1, 2].map((channel) => {
          const v = pixels[at + channel]! / 255
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
        }) as [number, number, number]
        return 0.2126 * x + 0.7152 * y + 0.0722 * z
      }
      context.fillStyle = color!
      context.fillRect(0, 0, 1, 1)
      const text = luminance(0, context.getImageData(0, 0, 1, 1).data)
      context.drawImage(image, 0, 0)
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
      let lowest = 21
      const shades = new Set<number>()
      for (let at = 0; at < pixels.length; at += 4) {
        const ground = luminance(at, pixels)
        const [high, low] = text > ground ? [text, ground] : [ground, text]
        lowest = Math.min(lowest, (high + 0.05) / (low + 0.05))
        shades.add(pixels[at]!)
      }
      return { lowest, shades: shades.size }
    },
    [png, ink],
  )
}

layout('SiteHero effects', () => {
  test('under reduced motion the video is gone and the poster stays', async () => {
    expect(await backdrop(await open(BODIES.video))).toEqual({ video: 'block', poster: true })
    for (const options of [{ reducedMotion: 'reduce' as const }, { still: true }]) {
      const page = await open(BODIES.video, options)
      expect(await backdrop(page)).toEqual({ video: 'none', poster: true })
    }
  })

  test('the system setting for less motion never fetches the loop', async () => {
    for (const [reducedMotion, fetched] of [
      ['no-preference', true],
      ['reduce', false],
    ] as const) {
      const page = await open(BODIES.video, { reducedMotion })
      let asked = false
      await page.raw.route('**/loop.mp4', (route) => {
        asked = true
        return route.fulfill({ status: 404 })
      })
      await page.raw.reload({ waitUntil: 'networkidle' })
      expect(asked, reducedMotion).toBe(fetched)
    }
  })

  test('the title over a mid-grey poster keeps 4.5:1 in both schemes', async () => {
    for (const theme of ['light', 'dark']) {
      for (const reducedMotion of ['reduce', 'no-preference'] as const) {
        const page = await open(BODIES.video, { theme, reducedMotion })
        const { lowest, shades } = await titleContrast(page)
        // The scrim is a gradient over the grey: one flat shade would mean no poster behind it.
        expect(shades, `${theme} ${reducedMotion} poster`).toBeGreaterThan(1)
        expect(lowest, `${theme} ${reducedMotion}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  test('no effect widens a phone', async () => {
    for (const [name, body] of Object.entries(BODIES)) {
      const page = await open(body)
      const width = await page.raw.evaluate(() => document.documentElement.scrollWidth)
      expect(width, name).toBeLessThanOrEqual(PHONE.width)
    }
  })

  test('the beam ring shows around an opaque picture and the mesh fills the hero', async () => {
    const beam = await open(BODIES.beam)
    const inset = await beam.raw.evaluate(() => {
      const wrapper = document.querySelector('.border-beam')!.getBoundingClientRect()
      const figure = document.querySelector('.border-beam > *')!.getBoundingClientRect()
      return [figure.left - wrapper.left, wrapper.right - figure.right]
    })
    expect(inset).toEqual([1, 1])

    const mesh = await open(BODIES.mesh)
    const boxes = await mesh.raw.evaluate(() =>
      ['[data-slot="site-hero"]', '.mesh-field'].map((selector) => {
        const box = document.querySelector(selector)!.getBoundingClientRect()
        return [box.width, box.height]
      }),
    )
    expect(boxes[1]).toEqual(boxes[0]!)
  })
})
