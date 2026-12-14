/**
 * `SitePicture` of `basalt-ui/static` in real Chrome, from a document with no script: the page's
 * scheme picks the file that shows, and the other scheme's file is never requested. Only a browser
 * can say what a hidden lazy image fetches, and what height a box has before its file decodes.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SitePicture } from '../../src/static/picture'
import { siteScript } from '../../src/static/site-script'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  closeLayoutSuite,
  initLayoutSuite,
  openDocument,
} from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"/>'

let scratch = ''
let css = ''

beforeAll(() => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'static-picture-'))
  const out = join(scratch, 'static-picture.generated.css')
  const built = Bun.spawnSync(
    [
      join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss'),
      '--input',
      join(import.meta.dirname, 'fixture', 'static-picture.css'),
      '--output',
      out,
    ],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (built.exitCode !== 0)
    throw new Error(`static-picture: tailwind failed:\n${built.stderr.toString()}`)
  css = readFileSync(out, 'utf8')
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

const shot = (name: string) => ({ src: `/shot/${name}.svg`, width: 800, height: 500 })

const BODY = renderToStaticMarkup(
  createElement(SitePicture, {
    alt: 'The dashboard',
    light: shot('light'),
    dark: shot('dark'),
    narrow: { light: shot('light-narrow'), dark: shot('dark-narrow') },
  }),
)

/** The same picture several screens down the page, eager or not. */
const below = (loading: 'lazy' | 'eager') =>
  '<div style="height: 20000px"></div>' +
  renderToStaticMarkup(
    createElement(SitePicture, {
      alt: 'The dashboard',
      light: shot('light'),
      dark: shot('dark'),
      loading,
    }),
  )

const ACCENT_BODY = renderToStaticMarkup(
  createElement(SitePicture, {
    alt: 'The dashboard',
    light: shot('light'),
    dark: shot('dark'),
    accent: {
      violet: { light: shot('violet-light'), dark: shot('violet-dark') },
      teal: { light: shot('teal-light'), dark: shot('teal-dark') },
    },
  }),
)

/** Opens the page and returns it with every picture file it has asked for. */
const open = async (
  theme: 'light' | 'dark' | undefined,
  system: 'light' | 'dark',
  viewport = DESKTOP_1440,
  {
    accent,
    body = BODY,
    script = false,
    lateSheet = false,
  }: { accent?: string | undefined; body?: string; script?: boolean; lateSheet?: boolean } = {},
) => {
  const page = await openDocument(
    `<!doctype html><html lang="en"${theme ? ` data-theme="${theme}"` : ''}${accent ? ` data-accent="${accent}"` : ''}><head><meta charset="utf-8" />` +
      '<meta name="viewport" content="width=device-width, initial-scale=1" /><title>static-picture</title>' +
      `${script ? `<script>${siteScript({}, ['picture'])}</script>` : ''}${lateSheet ? '<link rel="stylesheet" href="/late.css" />' : `<style>${css}</style>`}</head><body>${body}</body></html>`,
    viewport,
  )
  // the harness has already loaded the page under its own scheme: leave it, so that a late request of
  // that load or of the scheme change is not counted, and load it once with both in place
  const url = page.raw.url()
  await page.raw.goto('about:blank')
  await page.raw.emulateMedia({ colorScheme: system })
  const asked: string[] = []
  await page.raw.route('**/shot/*', async (route) => {
    asked.push(new URL(route.request().url()).pathname.slice('/shot/'.length))
    await route.fulfill({ contentType: 'image/svg+xml', body: SVG })
  })
  // a stylesheet that applies after the body is parsed, as one linked behind the script does
  await page.raw.route('**/late.css', async (route) => {
    await Bun.sleep(200)
    await route.fulfill({ contentType: 'text/css', body: css })
  })
  await page.raw.goto(url, { waitUntil: 'networkidle' })
  return { page, asked }
}

/** The files on screen, by what each shown image loaded. */
const shown = (page: Awaited<ReturnType<typeof openDocument>>): Promise<string[]> =>
  page.raw.$$eval('img', (images) =>
    images
      .filter((node) => node.getClientRects().length > 0)
      .map((node) =>
        new URL((node as HTMLImageElement).currentSrc).pathname.slice('/shot/'.length),
      ),
  )

const CROP = 'aspect-4/5 object-cover object-top'

/** A phone capture's page; the image is held back until `release`, so the box is measured undecoded. */
const openHeld = async (imageClassName: string, viewport: typeof PHONE) => {
  const body = renderToStaticMarkup(
    createElement(SitePicture, {
      alt: 'The phone view',
      light: { src: '/shot/light.svg', width: 800, height: 500 },
      dark: { src: '/shot/dark.svg', width: 800, height: 500 },
      narrow: {
        light: { src: '/shot/light-narrow.svg', width: 780, height: 1688 },
        dark: { src: '/shot/dark-narrow.svg', width: 780, height: 1688 },
      },
      imageClassName,
    }),
  )
  const page = await openDocument(
    '<!doctype html><html lang="en"><head><meta charset="utf-8" />' +
      '<meta name="viewport" content="width=device-width, initial-scale=1" /><title>static-picture</title>' +
      `<style>${css}</style></head><body><div style="container-type: inline-size">${body}</div></body></html>`,
    viewport,
  )
  const url = page.raw.url()
  await page.raw.goto('about:blank')
  await page.raw.emulateMedia({ colorScheme: 'light' })
  const { promise: held, resolve: release } = Promise.withResolvers<void>()
  await page.raw.route('**/shot/*', async (route) => {
    await held
    const phone = route.request().url().includes('-narrow')
    await route.fulfill({
      contentType: 'image/svg+xml',
      body: phone ? '<svg xmlns="http://www.w3.org/2000/svg" width="780" height="1688"/>' : SVG,
    })
  })
  await page.raw.goto(url, { waitUntil: 'domcontentloaded' })
  const height = () =>
    page.raw.$eval('picture.block img', (node) => node.getBoundingClientRect().height)
  return { page, release, height }
}

layout('SitePicture', () => {
  test('a phone file keeps its ratio before it decodes under the crop form with aspect-auto', async () => {
    const { page, release, height } = await openHeld(`${CROP} @narrow:aspect-auto`, PHONE)
    const width = await page.raw.$eval(
      'picture.block img',
      (node) => node.getBoundingClientRect().width,
    )
    const expected = (width * 1688) / 780
    expect(Math.abs((await height()) - expected)).toBeLessThan(1)
    release()
    await page.raw.waitForFunction(() =>
      [...document.images].some((node) => node.complete && node.naturalWidth > 0),
    )
    expect(Math.abs((await height()) - expected)).toBeLessThan(1)
  })

  test('the crop form alone is untouched', async () => {
    const { page, release, height } = await openHeld(CROP, DESKTOP_1440)
    const width = await page.raw.$eval(
      'picture.block img',
      (node) => node.getBoundingClientRect().width,
    )
    expect(Math.abs((await height()) - (width * 5) / 4)).toBeLessThan(1)
    release()
  })

  test('a lazy picture far down the page asks for nothing until scrolled to', async () => {
    const { asked } = await open('dark', 'light', DESKTOP_1440, {
      body: below('lazy'),
      script: true,
    })
    expect(asked).toEqual([])
  })

  test('an eager one loads the shown file alone, and the other one after a scheme switch', async () => {
    const { page, asked } = await open('dark', 'light', DESKTOP_1440, {
      body: below('eager'),
      script: true,
    })
    expect(asked).toEqual(['dark.svg'])
    await page.raw.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'))
    await page.raw.waitForFunction(() =>
      [...document.images].every((node) => node.complete && node.naturalWidth > 0),
    )
    expect(asked).toEqual(['dark.svg', 'light.svg'])
  })

  test('an eager picture added after the load fetches the shown file too', async () => {
    const { page, asked } = await open('dark', 'light', DESKTOP_1440, { body: '', script: true })
    await page.raw.evaluate((html) => {
      document.body.innerHTML = html
    }, below('eager'))
    await page.raw.waitForFunction(() =>
      [...document.images].some((node) => node.complete && node.naturalWidth > 0),
    )
    expect(asked).toEqual(['dark.svg'])
  })

  test('an eager picture whose stylesheet applies late still fetches the shown file alone', async () => {
    const { page, asked } = await open('dark', 'light', DESKTOP_1440, {
      body: below('eager'),
      script: true,
      lateSheet: true,
    })
    await page.raw.waitForFunction(() =>
      [...document.images].some((node) => node.complete && node.naturalWidth > 0),
    )
    expect(asked).toEqual(['dark.svg'])
  })

  const CASES = [
    { name: 'a dark choice under a light system', theme: 'dark', system: 'light', file: 'dark' },
    { name: 'a light choice under a dark system', theme: 'light', system: 'dark', file: 'light' },
    { name: 'a dark system without a choice', theme: undefined, system: 'dark', file: 'dark' },
    { name: 'a light system without a choice', theme: undefined, system: 'light', file: 'light' },
  ] as const

  for (const { name, theme, system, file } of CASES) {
    test(`${name} shows and fetches the ${file} file alone`, async () => {
      const { page, asked } = await open(theme, system)
      expect(await shown(page)).toEqual([`${file}.svg`])
      expect(asked).toEqual([`${file}.svg`])
    })
  }

  const ACCENT_CASES = [
    {
      name: 'violet under a light system',
      accent: 'violet',
      theme: undefined,
      system: 'light',
      file: 'violet-light',
    },
    {
      name: 'violet under a dark system',
      accent: 'violet',
      theme: undefined,
      system: 'dark',
      file: 'violet-dark',
    },
    {
      name: 'teal with a light choice under a dark system',
      accent: 'teal',
      theme: 'light',
      system: 'dark',
      file: 'teal-light',
    },
    {
      name: 'violet with a dark choice under a light system',
      accent: 'violet',
      theme: 'dark',
      system: 'light',
      file: 'violet-dark',
    },
    {
      name: 'an accent with no pair under a light system',
      accent: 'rose',
      theme: undefined,
      system: 'light',
      file: 'light',
    },
    {
      name: 'no accent under a dark system',
      accent: undefined,
      theme: undefined,
      system: 'dark',
      file: 'dark',
    },
  ] as const

  for (const { name, accent, theme, system, file } of ACCENT_CASES) {
    test(`${name} shows and fetches the ${file} file alone`, async () => {
      const { page, asked } = await open(theme, system, DESKTOP_1440, { accent, body: ACCENT_BODY })
      expect(await shown(page)).toEqual([`${file}.svg`])
      expect(asked).toEqual([`${file}.svg`])
    })
  }

  test('a phone gets the narrow file of its scheme, and a later switch loads the other', async () => {
    const { page, asked } = await open('dark', 'light', PHONE)
    expect(await shown(page)).toEqual(['dark-narrow.svg'])
    expect(asked).toEqual(['dark-narrow.svg'])
    await page.raw.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'))
    await page.raw.waitForFunction(() => [...document.images].every((node) => node.complete))
    await page.raw.waitForLoadState('networkidle')
    expect(await shown(page)).toEqual(['light-narrow.svg'])
    expect(asked).toEqual(['dark-narrow.svg', 'light-narrow.svg'])
  })
})
