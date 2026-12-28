import { afterAll, describe, expect, it } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import satori from 'satori'

import { shareImagePath, siteHeadTags } from './head'
import { basaltAstro } from './index'
import {
  drawShareImages,
  loadShareImageEngine,
  shareColors,
  shareImageFonts,
  shareImageMark,
  shareImageTemplate,
} from './share-image'
import type { ShareImagePage } from './share-image'

const PKG = join(import.meta.dir, '../..')
const roots: string[] = []
const tmp = (files: Record<string, string> = {}): string => {
  const root = mkdtempSync(join(tmpdir(), 'basalt-share-'))
  roots.push(root)
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true })
    writeFileSync(join(root, name), text)
  }
  return root
}
afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

const SITE = 'https://example.com'
const document = (meta: string): string =>
  `<!doctype html><html><head>${meta}</head><body></body></html>`
const property = (name: string, content: string): string =>
  `<meta property="${name}" content="${content}">`

const engine = () =>
  loadShareImageEngine((specifier) =>
    Promise.resolve(specifier === 'satori' ? { default: satori } : { Resvg }),
  )

const page = (title: string): ShareImagePage => ({
  title,
  description: 'One look for dashboards, docs and content sites.',
  siteName: 'Basalt UI',
  pathname: '/',
  colors: shareColors([]),
  mark: undefined,
  fontFamily: shareImageFonts(PKG).fontFamily,
})

/** The text satori lays out, word by word, with the line each word is on. */
async function words(node: ReturnType<typeof shareImageTemplate>) {
  const svg = await satori(node as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts: shareImageFonts(PKG).fonts as Parameters<typeof satori>[1]['fonts'],
    embedFont: false,
  })
  return [...svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].map(([, attrs, text]) => ({
    text: text as string,
    y: Number(/ y="([\d.]+)"/.exec(attrs as string)?.[1]),
    size: Number(/font-size="([\d.]+)"/.exec(attrs as string)?.[1]),
  }))
}

describe('shareImagePath', () => {
  it('names one file per page, whatever the build format and the base', () => {
    expect(shareImagePath('/')).toBe('/og/index.png')
    expect(shareImagePath('/index.html')).toBe('/og/index.png')
    expect(shareImagePath('/docs/colors/')).toBe('/og/docs/colors.png')
    expect(shareImagePath('/docs/colors/index.html')).toBe('/og/docs/colors.png')
    expect(shareImagePath('/404.html')).toBe('/og/404.png')
    expect(shareImagePath('/base/', '/base/')).toBe('/base/og/index.png')
    expect(shareImagePath('/base', '/base/')).toBe('/base/og/index.png')
    expect(shareImagePath('/base/a', '/base/')).toBe('/base/og/a.png')
  })

  it('is what SiteHead writes for a page with no image of its own', () => {
    const where = { site: new URL(SITE), pathname: '/guides/setup/', shareBase: '/' }
    const base = { title: 'Setup', description: 'Install it.' }
    const meta = (tags: ReturnType<typeof siteHeadTags>, key: string) =>
      tags.meta.find((m) => (m.name ?? m.property) === key)?.content
    const drawn = siteHeadTags(base, where)
    expect(meta(drawn, 'og:image')).toBe(`${SITE}/og/guides/setup.png`)
    expect(meta(drawn, 'og:image:width')).toBe('1200')
    expect(meta(drawn, 'twitter:card')).toBe('summary_large_image')
    expect(drawn.warning).toBeNull()
    expect(meta(siteHeadTags({ ...base, image: '/own.png' }, where), 'og:image')).toBe(
      `${SITE}/own.png`,
    )
  })
})

describe('the default template', () => {
  it('wraps a long title onto more lines and cuts none of it', async () => {
    const title =
      'A very long title about how one look carries dashboards, documentation and content sites, with every word of it drawn on the card instead of an ellipsis'
    const drawn = await words(shareImageTemplate(page(title)))
    const largest = Math.max(...drawn.map((w) => w.size))
    const lines = drawn.filter((w) => w.size === largest && w.y > 150)
    expect(
      lines
        .map((w) => w.text)
        .join('')
        .replace(/\s+/g, ''),
    ).toBe(title.replace(/\s+/g, ''))
    expect(new Set(lines.map((w) => w.y)).size).toBeGreaterThan(2)
    expect(Math.max(...drawn.map((w) => w.y))).toBeLessThan(630 - 16)
  })
})

describe('drawShareImages', () => {
  it('writes a distinct picture behind every og:image it owns and names one where a head has none', async () => {
    const own = (path: string, title: string) =>
      property('og:title', title) +
      property('og:site_name', 'Basalt UI') +
      property('og:image', `${SITE}${path}`)
    const outDir = tmp({
      'index.html': document(own('/og/index.png', 'Home')),
      'docs/colors/index.html': document(
        property('og:title', 'Colors &amp; ink | Basalt UI') +
          property('og:site_name', 'Basalt UI') +
          '<meta name="description" content="The roles.">',
      ),
      'own/index.html': document(own('/pictures/own.png', 'Own')),
      'redirect.html': document('<meta http-equiv="refresh" content="0">'),
    })
    const written = await drawShareImages({
      outDir,
      site: SITE,
      base: '/',
      colors: shareColors([]),
      mark: undefined,
      ...shareImageFonts(PKG),
      engine: await engine(),
    })
    expect(written.toSorted()).toEqual(
      ['og/docs/colors.png', 'og/index.png'].map((p) => join(outDir, p)),
    )
    const [colors, home] = written.toSorted().map((p) => readFileSync(p))
    for (const png of [colors, home]) {
      expect(png?.readUInt32BE(16)).toBe(1200)
      expect(png?.readUInt32BE(20)).toBe(630)
    }
    expect(colors?.equals(home as Buffer)).toBe(false)
    const head = readFileSync(join(outDir, 'docs/colors/index.html'), 'utf8')
    expect(head).toContain(`<meta property="og:image" content="${SITE}/og/docs/colors.png">`)
    expect(head).toContain('<meta property="og:image:alt" content="Colors &amp; ink | Basalt UI">')
    expect(head).toContain('<meta name="twitter:card" content="summary_large_image">')
    expect(existsSync(join(outDir, 'pictures/own.png'))).toBe(false)
  })

  it('gives the event loop a turn between pictures, so native memory is freed', async () => {
    const titled = document(property('og:title', 'A page'))
    let turned = false
    const seen: boolean[] = []
    await drawShareImages({
      outDir: tmp({ 'a.html': titled, 'b.html': titled }),
      site: SITE,
      base: '/',
      colors: shareColors([]),
      mark: undefined,
      ...shareImageFonts(PKG),
      engine: () => {
        seen.push(turned)
        setImmediate(() => (turned = true))
        return Promise.resolve(new Uint8Array())
      },
    })
    expect(seen).toEqual([false, true])
  })
})

describe('what a picture is drawn from', () => {
  it('reads the flags of the base token outputs, never a tenant or an extra sheet', () => {
    const own = shareColors([['--accent=#b0306a']])
    expect(own.brand).not.toBe(shareColors([]).brand)
    expect(shareColors([['--accent', '#b0306a']])).toEqual(own)
    expect(
      shareColors([
        ['--accent=#b0306a'],
        ['--selector', ':root[data-x]', '--accent', '#306495'],
        ['--accents', 'violet,teal'],
      ]),
    ).toEqual(own)
    expect(shareColors([['--selector', ':root[data-x]', '--accent', '#306495']])).toEqual(
      shareColors([]),
    )
  })

  it('takes the favicon as the mark and none when there is none', () => {
    const root = tmp({ 'public/favicon.svg': '<svg/>' })
    expect(shareImageMark(root, join(root, 'public'), undefined)).toBe(
      `data:image/svg+xml;base64,${Buffer.from('<svg/>').toString('base64')}`,
    )
    expect(shareImageMark(root, join(root, 'nowhere'), undefined)).toBeUndefined()
    expect(() => shareImageMark(root, join(root, 'public'), 'logo.svg')).toThrow()
  })

  it('ships the heading face byte-equal to the fontsource original', () => {
    const require = createRequire(import.meta.url)
    for (const subset of ['latin', 'latin-ext'])
      for (const weight of [400, 700]) {
        const name = `hubot-sans-${subset}-${weight}-normal.woff`
        const original = join(
          dirname(require.resolve('@fontsource/hubot-sans/package.json')),
          'files',
          name,
        )
        expect(readFileSync(join(import.meta.dir, 'files', name))).toEqual(readFileSync(original))
      }
  })
})

describe('the shareImages option', () => {
  const setup = (config: Record<string, unknown>) =>
    basaltAstro({ shareImages: true, sources: false, fonts: false }).hooks['astro:config:setup']({
      command: 'build',
      config: { root: new URL(`file://${join(PKG, '../../apps/marketing')}/`), ...config },
      updateConfig: () => {},
      addClientDirective: () => {},
      injectScript: () => {},
    })

  it('needs a site URL and a static build', async () => {
    await expect(setup({})).rejects.toThrow('needs `site`')
    await expect(setup({ site: SITE, adapter: {} })).rejects.toThrow('adapter')
  })

  it('names the install command when a peer is missing', async () => {
    await expect(loadShareImageEngine(() => Promise.reject(new Error('no')))).rejects.toThrow(
      'bun add -d satori @resvg/resvg-js',
    )
  })
})
