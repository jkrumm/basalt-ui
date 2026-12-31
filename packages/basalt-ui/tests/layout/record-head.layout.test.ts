/**
 * A record page's name on a phone: the band's controls drop below it instead of squeezing it until a
 * word breaks.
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
  server = servePlayground('record-head')
  browser = await chromium.launch(testBrowserOptions(readTestBrowser()))
}, BUILD_BUDGET_MS)

afterAll(async () => {
  server?.stop(true)
  await browser?.close()
}, CLOSE_BUDGET_MS)

layout('record head', () => {
  test('at 390 px no word of the record name breaks', async () => {
    const context = await browser!.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.goto(`${server!.url.origin}/ref/suppliers/sup-1`)
    const name = page.locator('[data-slot="page-bar"] h1')
    await name.getByText('Brenner Verbindungstechnik').waitFor({ state: 'attached' })
    // A word that breaks across two lines has two boxes.
    const broken = await name.evaluate((h1) => {
      const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT)
      const out: string[] = []
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        for (const match of (node.textContent ?? '').matchAll(/\S+/g)) {
          const range = document.createRange()
          range.setStart(node, match.index)
          range.setEnd(node, match.index + match[0].length)
          if (range.getClientRects().length > 1) out.push(match[0])
        }
      }
      return out
    })
    expect(broken).toEqual([])
    await context.close()
  })
})
