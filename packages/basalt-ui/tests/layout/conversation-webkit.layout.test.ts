/**
 * `Conversation` in WebKit, which anchors no scroll of its own: the same 500 messages and the same
 * steps as in Chromium. The harness's Chromium only serves the check that a browser is there.
 */
import { afterAll, beforeAll, describe } from 'bun:test'
import { devices } from 'playwright-core'
import type { Browser } from 'playwright-core'
import { launchWebkit } from '../quality/webkit/webkit'
import { conversationDocument, conversationScenarios } from './conversation-scenarios'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

let browser: Browser | null = null
let url = ''
const closing: Promise<void>[] = []
beforeAll(async () => {
  if (!ready) return
  // The harness serves the document; its own Chromium page only gives the address.
  url = (await openDocument(await conversationDocument(), PHONE)).raw.url()
  browser = await launchWebkit()
}, 180_000)

afterAll(async () => {
  // A context still closing when the browser goes fails the file with no test to blame.
  await Promise.all(closing)
  await browser?.close()
  await closeLayoutSuite()
}, CLOSE_BUDGET_MS)

layout('conversation in WebKit', () => {
  conversationScenarios(async () => {
    const context = await browser!.newContext({ ...devices['iPhone 14'], reducedMotion: 'reduce' })
    const page = await context.newPage()
    await page.goto(url)
    await page.waitForFunction(() => 'conv' in window)
    page.once('close', () => closing.push(context.close()))
    return page
  }, 'webkit')
})
