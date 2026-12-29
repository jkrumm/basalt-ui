/**
 * The ruler of a `Conversation`: ticks beside a wide one, none on a phone, and a press goes to
 * the turn.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { Page } from 'playwright-core'
import { conversationDocument } from './conversation-scenarios'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

let html = ''
beforeAll(async () => {
  if (ready) html = await conversationDocument()
}, 120_000)

const WIDE = { name: 'pane 1280', width: 1280, height: 800 }
const SCROLLER = 'section[aria-label="Conversation"]'
const TICKS = '[data-slot="ai-conversation-ruler"] button'

type Conv = Record<string, (...args: unknown[]) => unknown>

const opened = async (viewport: typeof WIDE, count?: number): Promise<Page> => {
  const page = (await openDocument(html, viewport, { pointer: 'fine' })).raw
  await page.evaluate(async (count) => {
    const conv = (window as unknown as { conv: Conv }).conv
    conv['rule']!(count)
    await conv['open']!()
  }, count)
  return page
}

/** Where a message's top stands below the top of the view. */
const rowTop = (page: Page, id: string): Promise<number> =>
  page.$eval(
    SCROLLER,
    (el, id) =>
      el.querySelector(`[data-message-id="${id}"]`)!.getBoundingClientRect().top -
      el.getBoundingClientRect().top,
    id,
  )

layout('conversation ruler', () => {
  test('ten turns show ten ticks in a wide pane, and a press brings the turn into view', async () => {
    const page = await opened(WIDE, 20)
    const ticks = page.locator(TICKS)
    expect(await ticks.count()).toBe(10)
    expect(await ticks.first().isVisible()).toBe(true)
    expect(await ticks.last().getAttribute('aria-current')).toBe('true')
    await ticks.nth(2).click()
    // A scroll offset is rounded to a device pixel, so the row lands within one of its place.
    await expect.poll(async () => Math.abs((await rowTop(page, 'm4')) - 16)).toBeLessThanOrEqual(1)
    expect(await ticks.nth(2).getAttribute('aria-current')).toBe('true')
    const box = (await ticks.first().boundingBox())!
    const row = (await page.locator('[data-message-id="m4"] article').boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(row.x)
  })

  test('a press reaches a turn of a long history', async () => {
    const page = await opened(WIDE)
    await page.locator(TICKS).first().click()
    await expect.poll(() => rowTop(page, 'm0')).toBeGreaterThanOrEqual(0)
  })

  test('no tick shows at 390', async () => {
    const page = await opened(PHONE, 20)
    expect(await page.locator(TICKS).first().isVisible()).toBe(false)
  })
})
