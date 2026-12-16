/**
 * `SiteBento` of `basalt-ui/static` in real Chrome, on the sheet a page loads: the asymmetric recipe's
 * twelve columns at a desktop width, no tile past a phone's edge, a part body's floor, the hover light,
 * and every tile there at load with reduced motion.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { compile } from 'tailwindcss'
import { SiteBento, SiteFeature } from '../../src/static/bento'
import type { SiteBentoProps } from '../../src/static/bento'
import { siteScript } from '../../src/static/site-script'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const CSS_DIR = join(import.meta.dirname, '..', '..', 'src', 'css')
const require = createRequire(import.meta.url)
const TAILWIND = join(dirname(require.resolve('tailwindcss/package.json')), 'index.css')
const DESKTOP: Viewport = { name: 'desktop', width: 1440, height: 900 }

/** An 8 and 4 row, a 4, 4 and 4 row, then the two-row spans. */
const bento = (props: Partial<SiteBentoProps>): string =>
  renderToStaticMarkup(
    h(SiteBento, {
      title: 'What you get',
      recipe: 'asymmetric',
      ...props,
      children: [
        h(SiteFeature, {
          key: 'wide',
          title: 'Wide',
          span: 'wide',
          body: 'part',
          children: h('p', null, 'A part'),
        }),
        h(SiteFeature, { key: 'a', title: 'A' }),
        h(SiteFeature, { key: 'b', title: 'B' }),
        h(SiteFeature, { key: 'c', title: 'C', description: 'Text under the title.' }),
        h(SiteFeature, { key: 'd', title: 'D' }),
        h(SiteFeature, { key: 'large', title: 'Large', span: 'large' }),
        h(SiteFeature, { key: 'tall', title: 'Tall', span: 'tall' }),
      ],
    }),
  )

const BODIES = { open: bento({}), joined: bento({ joined: true }) }
const FOLLOW = bento({ light: 'follow' })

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
    [...[...Object.values(BODIES), FOLLOW].join('').matchAll(/class="([^"]+)"/g)].flatMap((m) =>
      m[1]!.replaceAll('&amp;', '&').replaceAll('&gt;', '>').split(' '),
    ),
  )
})

const open = (
  body: string,
  viewport: Viewport,
  reducedMotion: 'reduce' | 'no-preference' = 'reduce',
): Promise<LayoutPage> =>
  openDocument(
    '<!doctype html><html lang="en"><head><meta charset="utf-8" />' +
      '<meta name="viewport" content="width=device-width, initial-scale=1" />' +
      `<title>static-bento</title><style>${css}</style></head><body>${body}</body></html>`,
    viewport,
    { reducedMotion, pointer: 'fine' },
  )

const measure = (page: LayoutPage) =>
  page.raw.evaluate(() => {
    const tiles = [...document.querySelectorAll<HTMLElement>('[data-slot="site-feature"]')]
    const grid = getComputedStyle(tiles[0]!.parentElement!)
    return {
      tracks: grid.gridTemplateColumns.split(' ').length,
      gap: Number.parseFloat(grid.columnGap),
      part: tiles[0]!.lastElementChild!.getBoundingClientRect().height,
      scrollWidth: document.documentElement.scrollWidth,
      tiles: tiles.map((tile) => {
        const box = tile.getBoundingClientRect()
        return {
          left: box.left,
          right: box.right,
          width: box.width,
          spills: tile.scrollWidth > tile.clientWidth,
          opacity: getComputedStyle(tile).opacity,
        }
      }),
    }
  })

layout('static bento', () => {
  test('asymmetric has twelve tracks at 1440px and a wide tile takes 8 to a default 4', async () => {
    const page = await open(BODIES.open, DESKTOP)
    const { tracks, gap, tiles, part } = await measure(page)
    const [wide, a, b, c, d, large, tall] = tiles.map((tile) => tile.width)
    expect(tracks).toBe(12)
    for (const width of [b, c, d, tall]) expect(width).toBeCloseTo(a!, 0)
    // Eight columns are two tiles of four and the gap between them.
    expect(Math.abs(wide! - (2 * a! + gap))).toBeLessThanOrEqual(4)
    expect(large).toBeCloseTo(wide!, 0)
    expect(part).toBeGreaterThanOrEqual(256)
  })

  test('joined, with a hairline for a gap, a wide tile is twice a default one', async () => {
    const { tiles } = await measure(await open(BODIES.joined, DESKTOP))
    expect(Math.abs(tiles[0]!.width - 2 * tiles[1]!.width)).toBeLessThanOrEqual(4)
  })

  test('no tile overflows at 390px', async () => {
    for (const body of Object.values(BODIES)) {
      const { tracks, scrollWidth, tiles } = await measure(await open(body, PHONE))
      expect(tracks).toBe(1)
      expect(scrollWidth).toBeLessThanOrEqual(PHONE.width)
      for (const tile of tiles) {
        expect(tile.left).toBeGreaterThanOrEqual(0)
        expect(tile.right).toBeLessThanOrEqual(PHONE.width)
        expect(tile.spills).toBe(false)
      }
    }
  })

  test('with reduced motion every tile is opaque at load', async () => {
    for (const viewport of [PHONE, DESKTOP]) {
      const { tiles } = await measure(await open(BODIES.open, viewport))
      expect(tiles.map((tile) => tile.opacity)).toEqual(tiles.map(() => '1'))
    }
  })

  test('a hovered tile shows its ring of light and the others do not', async () => {
    const page = await open(BODIES.open, DESKTOP)
    const rings = (): Promise<string[]> =>
      page.raw.evaluate(() =>
        [...document.querySelectorAll('[data-slot="site-feature"]')]
          .slice(0, 2)
          .map((tile) => getComputedStyle(tile, '::before').opacity),
      )
    expect(await rings()).toEqual(['0', '0'])
    await page.raw.hover('[data-slot="site-feature"]')
    expect(await rings()).toEqual(['1', '0'])
  })

  test('light="follow" centers the light on the pointer, with no hover shadow', async () => {
    const page = await open(`${FOLLOW}<script>${siteScript({}, ['follow'])}</script>`, DESKTOP)
    const tile = () =>
      page.raw.evaluate(() => {
        const el = document.querySelector<HTMLElement>('[data-slot="site-feature"]')!
        const style = getComputedStyle(el)
        return {
          x: style.getPropertyValue('--basalt-light-x'),
          y: style.getPropertyValue('--basalt-light-y'),
          edge: getComputedStyle(el, '::after').opacity,
          shadow: style.boxShadow,
        }
      })
    const rest = await tile()
    expect(rest.edge).toBe('0')
    const box = await page.raw.evaluate(() => {
      const { left, top } = document
        .querySelector('[data-slot="site-feature"]')!
        .getBoundingClientRect()
      return { left, top }
    })
    await page.raw.mouse.move(box.left + 60, box.top + 40)
    const hovered = await tile()
    expect(hovered).toEqual({ x: '60px', y: '40px', edge: '1', shadow: rest.shadow })
    await page.raw.mouse.move(0, 0)
    expect((await tile()).edge).toBe('0')
  })
})
