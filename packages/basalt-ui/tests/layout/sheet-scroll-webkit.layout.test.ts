/**
 * A control far down a bottom sheet's body, focused or scrolled into view (Issue 11889): only the
 * body scrolls, and the sheet stays where it rests. A sheet below its highest rest is translated
 * past the viewport's edge, which makes every `overflow: hidden` box above it scrollable.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { Browser, Page } from 'playwright-core'
import { launchWebkit } from '../quality/webkit/webkit'
import {
  CLOSE_BUDGET_MS,
  basaltSource,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'

const VIEWPORT = { name: 'small-phone', width: 360, height: 640 }

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

let chromium: Page
let browser: Browser | null = null
let url = ''

beforeAll(async () => {
  if (!ready) return
  const html = await compileFixtureDocument({
    name: 'sheet-scroll',
    css: join(import.meta.dirname, 'sheet-scroll.css'),
    entry: join(import.meta.dirname, 'sheet-scroll-fixture.tsx'),
    plugins: [basaltSource],
    theme: 'light',
  })
  const opened = await openDocument(html, VIEWPORT)
  chromium = opened.raw
  url = chromium.url()
  browser = await launchWebkit()
}, 180_000)

afterAll(async () => {
  await browser?.close()
  await closeLayoutSuite()
}, CLOSE_BUDGET_MS)

/** The sheet's top edge, and every box above the control that has scrolled, by its `data-*` name. */
const read = (page: Page) =>
  page.evaluate(() => {
    const popup = document.querySelector<HTMLElement>('[data-name="sheet-content"]')!
    const scrolled: string[] = []
    for (let el = document.getElementById('row-30')!.parentElement; el; el = el.parentElement) {
      if (el.scrollTop === 0) continue
      scrolled.push(el.getAttribute('data-slot') ?? el.getAttribute('data-panel') ?? el.className)
    }
    return { top: popup.getBoundingClientRect().top, scrolled }
  })

/**
 * The sheet is on screen and two reads of its top edge 100 ms apart agree: it has come to rest. Before
 * it enters it holds still too, one viewport down, so stillness alone reads that as rest.
 */
const rested = async (page: Page): Promise<void> => {
  await page.waitForSelector('#row-30', { state: 'attached' })
  // UI SDK fades a sheet in under reduced motion: it has not arrived while that runs.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)))
  // The loop is in the page: `waitForFunction` takes a returned promise as met and never polls again.
  await page.evaluate(async () => {
    const top = () =>
      document.querySelector('[data-name="sheet-content"]')!.getBoundingClientRect().top
    for (;;) {
      const before = top()
      await new Promise((done) => setTimeout(done, 100))
      if (before < window.innerHeight && Math.abs(top() - before) < 0.5) return
    }
  })
}

const REACH = {
  scrollIntoView: (el: Element) => el.scrollIntoView({ block: 'center' }),
  focus: (el: Element) => (el as HTMLElement).focus(),
}

layout('a control far down a sheet at its lowest rest', () => {
  for (const engine of ['chromium', 'webkit'] as const) {
    for (const [name, body] of [
      ['panel', 'sheet body'],
      ['plain', 'scroll-area'],
    ] as const) {
      for (const [way, reach] of Object.entries(REACH)) {
        test(`${engine}, ${name} sheet, ${way}: only the body scrolls`, async () => {
          const context =
            engine === 'webkit'
              ? await browser!.newContext({
                  viewport: VIEWPORT,
                  hasTouch: true,
                  reducedMotion: 'reduce',
                })
              : null
          const page = context ? await context.newPage() : chromium
          try {
            const at = new URL(url)
            at.searchParams.set('case', name)
            await page.goto(at.href)
            // Stillness alone can read a stalled entrance as rest: wait for the third it opens at.
            await page.waitForFunction(
              (rest) => {
                const popup = document.querySelector('[data-name="sheet-content"]')
                return popup !== null && Math.abs(popup.getBoundingClientRect().top - rest) < 1
              },
              (VIEWPORT.height * 2) / 3,
            )
            await rested(page)
            const before = await read(page)
            expect(before.scrolled).toEqual([])
            await page.locator('#row-30').evaluate(reach)
            await rested(page)
            const after = await read(page)
            expect(after).toEqual({
              top: before.top,
              scrolled: [body === 'sheet body' ? 'body' : body],
            })
          } finally {
            await context?.close()
          }
        }, 30_000)
      }
    }
  }
})
