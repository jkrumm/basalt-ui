/**
 * `Strips` in a real browser: a click and a tap choose a dot, a right click and a long press open its
 * own menu, and blank ground leaves the press to the card around it.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import {
  BUNDLE_CSS,
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const PHONE_TALL: Viewport = { name: 'phone', width: 390, height: 800 }
const DOT = 'circle[data-ts-key^="dots"]'

let html = ''

beforeAll(async () => {
  html = await compileFixtureDocument({
    name: 'strips-open',
    css: join(FIXTURE_DIR, 'strips-open.css'),
    entry: join(FIXTURE_DIR, 'strips-open-fixture.tsx'),
    sheets: [BUNDLE_CSS],
    define: DEFINE_PROCESS_ENV,
  })
})

async function open(pointer: 'coarse' | 'fine'): Promise<LayoutPage> {
  const page = await openDocument(html, PHONE_TALL, { pointer })
  await page.raw.waitForSelector(DOT)
  await page.settle()
  return page
}

const said = (page: LayoutPage): Promise<string> =>
  page.raw.evaluate(() => document.querySelector('[data-testid="said"]')?.textContent ?? '')

/** The middle of the `i`th dot, and a blank place of the chart's box. */
const places = (page: LayoutPage, i: number) =>
  page.raw.evaluate(
    ([selector, index]) => {
      const dot = document.querySelectorAll(selector as string)[index as number]!
      const box = dot.getBoundingClientRect()
      const chart = document.querySelector('.basalt-chart')!.getBoundingClientRect()
      return {
        dot: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
        blank: { x: chart.x + chart.width / 2, y: chart.y + 6 },
      }
    },
    [DOT, i] as const,
  )

const menu = (page: LayoutPage) => page.raw.locator('[data-slot="point-menu"]:popover-open')

layout('Strips under a mouse', () => {
  test('a click chooses the dot, a right click opens its menu over the card menu', async () => {
    const page = await open('fine')
    const { dot, blank } = await places(page, 1)
    await page.raw.mouse.click(dot.x, dot.y)
    expect(await said(page)).toBe('select:50')
    await page.raw.mouse.click(dot.x, dot.y, { button: 'right' })
    await menu(page).getByRole('button', { name: 'Open change' }).click()
    expect(await said(page)).toBe('select:50 open:50')
    await page.raw.mouse.click(blank.x, blank.y, { button: 'right' })
    await page.raw.getByRole('button', { name: 'Card act' }).waitFor()
    expect(await menu(page).count()).toBe(0)
  })
})

layout('Strips under a finger', () => {
  test('a tap chooses the dot, a long press opens its menu and chooses nothing', async () => {
    const page = await open('coarse')
    const { dot } = await places(page, 2)
    await page.raw.touchscreen.tap(dot.x, dot.y)
    expect(await said(page)).toBe('select:90')
    const cdp = await page.raw.context().newCDPSession(page.raw)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [dot] })
    await menu(page).getByRole('button', { name: 'Open change' }).waitFor()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    expect(await said(page)).toBe('select:90')
    // The press is over: the chart no longer claims the presses beside its dots from the card.
    expect(await page.raw.locator('[data-basalt-chart][data-context-trigger]').count()).toBe(0)
    // Its own menu alone: the card around it leaves the press to the dot. (The other is the tooltip.)
    expect(await page.raw.locator(':popover-open:not([role="tooltip"])').count()).toBe(1)
    await menu(page).getByRole('button', { name: 'Open change' }).tap()
    expect(await said(page)).toBe('select:90 open:90')
  })
})
