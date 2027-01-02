/**
 * A tile's label breaks between words before it is hyphenated: on a German page, three tiles at
 * 333 px draw "laufen gerade" as two whole words, and a compound longer than the tile still breaks
 * inside it. Chromium and WebKit, since a native shell draws the page in a WKWebView.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { Browser, Page } from 'playwright-core'
import { launchWebkit } from '../quality/webkit/webkit'
import {
  BUNDLE_CSS,
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'
import type { Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const PHONE: Viewport = { name: 'phone', width: 402, height: 874 }

let chromium: Page
let webkit: Browser | null = null
let url = ''

beforeAll(async () => {
  if (!ready) return
  const document = await compileFixtureDocument({
    name: 'tile-words',
    css: join(FIXTURE_DIR, 'tile-words.css'),
    entry: join(FIXTURE_DIR, 'tile-words-fixture.tsx'),
    sheets: [BUNDLE_CSS],
    define: DEFINE_PROCESS_ENV,
  })
  chromium = (await openDocument(document, PHONE)).raw
  url = chromium.url()
  webkit = await launchWebkit()
}, 180_000)

afterAll(async () => {
  await webkit?.close()
  await closeLayoutSuite()
}, CLOSE_BUDGET_MS)

/** Each word of the tiles' labels with the number of lines it is drawn on and its top. */
const words = (page: Page) =>
  page.evaluate(() => {
    const out: { word: string; lines: number; top: number; inside: boolean; label: number }[] = []
    let label = 0
    const labels = document.querySelectorAll(
      '[data-slot="stat-caption"] p, [data-slot="stat-base"] p, [data-slot="stat-foot"] p, [data-slot="stat-status"]',
    )
    for (const el of labels) {
      label += 1
      const cell = el.closest('[data-slot="stat-cell"]')!.getBoundingClientRect()
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        for (const match of node.textContent!.matchAll(/\S+/g)) {
          const range = document.createRange()
          range.setStart(node, match.index)
          range.setEnd(node, match.index + match[0].length)
          const rects = [...range.getClientRects()].filter((r) => r.width > 0)
          out.push({
            word: match[0].replaceAll('\u00AD', ''),
            lines: new Set(rects.map((r) => Math.round(r.top))).size,
            top: Math.round(rects[0]!.top),
            inside: rects.every((r) => r.left >= cell.left - 0.5 && r.right <= cell.right + 0.5),
            label,
          })
        }
      }
    }
    return out
  })

layout("a tile's label breaks between words before it is hyphenated", () => {
  for (const engine of ['chromium', 'webkit'] as const) {
    test(
      engine,
      async () => {
        const context =
          engine === 'webkit'
            ? await webkit!.newContext({ viewport: PHONE, reducedMotion: 'reduce' })
            : null
        const page = context ? await context.newPage() : chromium
        try {
          if (context) await page.goto(url)
          await page.waitForSelector('[data-slot="stat-foot"] p')
          const got = await words(page)
          const short = got.filter((w) => w.word === 'laufen' || w.word === 'gerade')
          expect(short.length).toBe(12)
          expect(short.filter((w) => w.lines !== 1)).toEqual([])
          // Too wide for one line together: the second word stands under the first.
          for (const label of new Set(short.map((w) => w.label))) {
            const [first, second] = short.filter((w) => w.label === label)
            expect(second!.top).toBeGreaterThan(first!.top)
          }
          const compounds = got.filter((w) => w.word === 'Wiederherstellungszeit')
          expect(compounds.length).toBe(2)
          // A word with no hyphenation point still breaks inside the tile.
          expect(got.filter((w) => w.word.startsWith('XXXX')).length).toBe(1)
          expect(compounds.filter((w) => w.lines < 2)).toEqual([])
          expect(got.filter((w) => !w.inside)).toEqual([])
        } finally {
          await context?.close()
        }
      },
      30_000,
    )
  }
})
