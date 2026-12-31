/**
 * What is new in a `Conversation` and where a new answer stands, frame by frame in real Chrome.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { Page } from 'playwright-core'
import {
  CLOSE_BUDGET_MS,
  PHONE,
  basaltSource,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

let html = ''
beforeAll(async () => {
  if (!ready) return
  html = await compileFixtureDocument({
    name: 'conversation-new',
    css: join(import.meta.dirname, 'conversation-new.css'),
    entry: join(import.meta.dirname, 'conversation-new-fixture.tsx'),
    plugins: [basaltSource],
    theme: 'light',
  })
}, 120_000)

const SCROLLER = 'section[aria-label="Conversation"]'
const LINE = '[data-slot="ai-conversation-new"]'
const BUTTON = '[data-slot="ai-conversation-latest"] button'

type Conv = Record<string, (...args: unknown[]) => unknown>

const act = <T = void>(page: Page, name: string, ...args: unknown[]): Promise<T> =>
  page.evaluate(
    ([name, args]) =>
      (window as unknown as { conv: Conv }).conv[name as string]!(...(args as unknown[])) as never,
    [name, args] as const,
  )

const settle = (page: Page): Promise<void> =>
  page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 50))),
      ),
  )

/** Where an element's top stands below the top of the view. */
const top = (page: Page, selector: string): Promise<number> =>
  page.$eval(
    SCROLLER,
    (view, selector) =>
      view.querySelector(selector)!.getBoundingClientRect().top - view.getBoundingClientRect().top,
    selector,
  )

const gap = (page: Page): Promise<number> =>
  page.$eval(SCROLLER, (el) => el.scrollHeight - el.scrollTop - el.clientHeight)

const fresh = async (): Promise<Page> =>
  (await openDocument(html, PHONE, { pointer: 'coarse' })).raw

const opened = async (): Promise<Page> => {
  const page = await fresh()
  await act(page, 'open')
  await settle(page)
  return page
}

layout('what is new in a conversation', () => {
  test('a long answer to his send stands with its first line 16 px below the top', async () => {
    const page = await opened()
    await act(page, 'ask', 'm12', 6, true)
    await settle(page)
    await act(page, 'end', 'm12', 60)
    await settle(page)
    expect(Math.abs((await top(page, '[data-anchor="a12"]')) - 16)).toBeLessThanOrEqual(2)
  })

  test('a short answer to his send leaves his question where it is', async () => {
    const page = await opened()
    await act(page, 'ask', 'm12', 8, true)
    await settle(page)
    await act(page, 'watch')
    await act(page, 'end', 'm12', 2)
    expect(await act<number>(page, 'moved')).toBeLessThanOrEqual(2)
  })

  test('an answer too long for the room under his send takes the top', async () => {
    const page = await opened()
    await act(page, 'ask', 'm12', 0, true)
    await settle(page)
    // Shorter than the view, longer than what his question leaves of it.
    const lines = await page.$eval(SCROLLER, (view) => {
      const line = view.querySelector('[data-line="a11-0"]')!.getBoundingClientRect().height
      return Math.floor((view.clientHeight - 64) / line)
    })
    await act(page, 'end', 'm12', lines)
    await settle(page)
    // From its first line to the end it would fit the view with 16 px to spare: only the room
    // his question takes pushes it under the box.
    const spare = await page.$eval(SCROLLER, (view) => {
      const list = view.querySelector('ol')!.getBoundingClientRect().bottom
      const first = view.querySelector('[data-anchor="a12"]')!.getBoundingClientRect().top
      return view.clientHeight - (list - first)
    })
    expect(spare).toBeGreaterThanOrEqual(16)
    expect(Math.abs((await top(page, '[data-anchor="a12"]')) - 16)).toBeLessThanOrEqual(2)
  })

  test('a short answer he follows ends at the box', async () => {
    const page = await opened()
    await act(page, 'ask', 'm12', 6)
    await settle(page)
    await act(page, 'end', 'm12', 3)
    await settle(page)
    expect(await gap(page)).toBeLessThan(2)
  })

  test('a streamed answer stops at the top, and the end of its turn moves no line', async () => {
    const page = await opened()
    await act(page, 'ask', 'm12', 6)
    for (const lines of [2, 10, 24, 40]) {
      await act(page, 'write', 'm12', lines)
      await settle(page)
    }
    expect(Math.abs((await top(page, '[data-anchor="a12"]')) - 16)).toBeLessThanOrEqual(2)
    await act(page, 'watch')
    await act(page, 'end', 'm12', 40)
    expect(await act<number>(page, 'moved')).toBeLessThanOrEqual(2)
  })

  test('an answer that arrives as the work folds is held from its first frame', async () => {
    const page = await opened()
    await act(page, 'ask', 'm12', 30)
    await settle(page)
    await act(page, 'end', 'm12', 50)
    await act(page, 'watch')
    expect(await act<number>(page, 'moved')).toBeLessThanOrEqual(2)
    expect(Math.abs((await top(page, '[data-anchor="a12"]')) - 16)).toBeLessThanOrEqual(2)
  })

  test('a short answer after a held long one ends at the box', async () => {
    const page = await opened()
    await act(page, 'ask', 'm12', 6)
    await act(page, 'end', 'm12', 60)
    await settle(page)
    await act(page, 'ask', 'm13', 0)
    await act(page, 'end', 'm13', 2)
    await settle(page)
    expect(await gap(page)).toBeLessThan(2)
    expect(await top(page, '[data-anchor="a13"]')).toBeGreaterThan(16)
  })

  test('higher up, the end of a turn moves nothing he reads', async () => {
    const page = await opened()
    await act(page, 'ask', 'm12', 12)
    await settle(page)
    await page.$eval(SCROLLER, (el) => (el.scrollTop -= 500))
    await settle(page)
    await act(page, 'watch')
    await act(page, 'end', 'm12', 50)
    expect(await act<number>(page, 'moved')).toBeLessThanOrEqual(2)
  })

  test('left at its end, it opens at the line before the new', async () => {
    const page = await fresh()
    await act(page, 'mark', 'a6')
    await act(page, 'open')
    await settle(page)
    expect(Math.abs((await top(page, LINE)) - 16)).toBeLessThanOrEqual(2)
    expect(await page.textContent(LINE)).toBe('New since 09:05')
  })

  test('left higher up, it opens there and the button leads to the line', async () => {
    const page = await fresh()
    await act(page, 'place', { id: 'm1', offset: 0 })
    await act(page, 'mark', 'a6')
    await act(page, 'open')
    await settle(page)
    expect(Math.abs(await top(page, '[data-message-id="m1"]'))).toBeLessThanOrEqual(2)
    expect(await page.textContent(BUTTON)).toContain('6 new')
    await page.click(BUTTON)
    await settle(page)
    expect(Math.abs((await top(page, LINE)) - 16)).toBeLessThanOrEqual(2)
  })

  test('a link to a message wins over the line', async () => {
    const page = await fresh()
    await act(page, 'link', 'm2')
    await act(page, 'mark', 'a9')
    await act(page, 'open')
    await settle(page)
    expect(Math.abs((await top(page, '[data-message-id="m2"]')) - 16)).toBeLessThanOrEqual(2)
  })

  test('a line that arrives after the messages takes him there while he has not moved', async () => {
    const page = await opened()
    await act(page, 'mark', 'a6')
    await settle(page)
    expect(Math.abs((await top(page, LINE)) - 16)).toBeLessThanOrEqual(2)
  })

  test('a line that arrives after he scrolled moves nothing he reads', async () => {
    const page = await opened()
    await page.$eval(SCROLLER, (el) => (el.scrollTop -= 300))
    await settle(page)
    await act(page, 'watch')
    await act(page, 'mark', 'a6')
    expect(await act<number>(page, 'moved')).toBeLessThanOrEqual(2)
  })
})
