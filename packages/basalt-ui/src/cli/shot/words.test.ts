/** `readWordsInPage` in real Chrome, and its place in the round's page metrics. */
import { describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { capture, readFactsInPage } from './capture'
import type { PwBrowser } from './playwright'
import { ShotError, resolvePlaywright, withBrowser } from './playwright'
import { SITE_ANCHORS, parseViewport } from './types'
import type { PageWords, ViewportSpec } from './types'
import { PICTURE, readWordsInPage } from './words'

const pw = resolvePlaywright(process.cwd())

const text = (words: number): string => Array.from({ length: words }, () => 'word').join(' ')

const page = (first: string, second = '', third = ''): string => `<!doctype html>
<style>
  body { margin: 0; font: 16px/24px sans-serif; }
  section { height: 900px; overflow: hidden; }
  p, h2 { margin: 0; }
  h2 { font-size: 40px; line-height: 48px; }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; white-space: nowrap; }
</style>
<body>
<section><h2>${text(6)}</h2><p>${text(100)}</p>${first}</section>
<section><p>${text(40)}</p>${second}</section>
<section><p>${text(60)}</p>${third}</section>`

const windowed = page(`<div data-slot="site-window">${text(30)}</div><nav>${text(12)}</nav>`)
const tagged = page(`<div data-shot-picture>${text(30)}</div><nav>${text(12)}</nav>`)

async function inChrome(run: (browser: PwBrowser) => Promise<void>): Promise<void> {
  if (!pw) {
    if (process.env['CI']) throw new Error('no Playwright to run the real-Chrome tests in CI')
    return
  }
  try {
    await withBrowser(pw, run)
  } catch (error) {
    if (!(error instanceof ShotError) || process.env['CI']) throw error
  }
}

async function read(html: string): Promise<PageWords | undefined> {
  let words: PageWords | undefined
  await inChrome(async (browser) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      isMobile: false,
      hasTouch: false,
      colorScheme: 'light',
      reducedMotion: 'reduce',
    })
    const tab = await context.newPage()
    await tab.setContent(html, { waitUntil: 'load' })
    const { anchors } = await tab.evaluate(readFactsInPage, SITE_ANCHORS)
    words = await tab.evaluate(readWordsInPage, { anchors, picture: PICTURE })
    await context.close()
  })
  return words
}

describe('readWordsInPage in real Chrome', () => {
  test.each([
    ['a shipped picture slot', windowed],
    ['data-shot-picture', tagged],
  ])(
    'counts prose per screen and section, and leaves out %s and the nav',
    async (_, html) => {
      const words = await read(html)
      if (!words) return
      expect(words.screens).toEqual([100, 40, 60])
      expect(words.page).toBe(200)
      expect(words.headingWords).toBe(6)
      expect(words.maxWindow).toEqual({ top: 0, words: 100 })
      expect(words.sections.map((s) => [s.anchor, s.words, s.height, s.h2px])).toEqual([
        ['section-1', 100, 900, 40],
        ['section-2', 40, 900, null],
        ['section-3', 60, 900, null],
      ])
      expect(words.sections[0]?.headingWords).toBe(6)
      expect(words.sections[0]?.pictureArea).toBe(words.picture.area)
      expect(words.picture.ratio).toBeGreaterThan(0)
    },
    60_000,
  )

  test('text no reader sees and a control are no prose; a heading in a header is one', async () => {
    const words = await read(
      page(
        `<header><h1>Big title</h1><p>lede under it</p></header>
        <span class="sr-only">read aloud only</span><p style="visibility:hidden">not seen</p>
        <p style="display:none">not there</p><p aria-hidden="true">decoration</p>
        <div data-panel="header"><p>tag</p></div><div data-dialog="header"><p>meta line</p></div>
        <div data-lightbox="header"><p>one of two</p></div><div data-slot="wizard-top-bar"><p>step</p></div>
        <button>press me</button><details><summary>asked</summary><p>answered when opened</p></details>`,
      ),
    )
    if (!words) return
    expect(words.screens[0]).toBe(101)
    expect(words.headingWords).toBe(8)
  }, 60_000)

  test('a round writes words on the selling route only', async () => {
    const server = createServer((_, res) => {
      res.setHeader('content-type', 'text/html')
      res.end(windowed)
    })
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    const dir = mkdtempSync(join(tmpdir(), 'basalt-words-'))
    try {
      await inChrome(async (browser) => {
        const done = await capture({
          browser,
          base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
          routes: ['/', '/docs'],
          landing: ['/'],
          viewports: [parseViewport('1440x900') as ViewportSpec],
          states: [],
          pngDir: dir,
          anchorWaitMs: 0,
          settleMs: 0,
          log: () => undefined,
        })
        const pages = done.pages ?? []
        expect(pages.filter((p) => p.route === '/').map((p) => p.words?.page)).toEqual([200, 200])
        expect(pages.filter((p) => p.route === '/docs').map((p) => p.words)).toEqual([
          undefined,
          undefined,
        ])
      })
    } finally {
      server.close()
      rmSync(dir, { recursive: true, force: true })
    }
  }, 60_000)
})
