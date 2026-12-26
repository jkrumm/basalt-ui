/**
 * The chat-thread recipe (docs/recipes/chat-thread.md; docs/v3/concepts/ai-mdx.md rows 1 and 13, P12)
 * in real Chrome, mounted as the playground file exports it. One 1400-tick mock stream drives the spike's
 * timeline on `Conversation`: the sent message stands near the top while the answer grows, the button
 * leads to the end, the thread follows there, a user scroll-up is not yanked back, returning to the
 * bottom re-pins, a late image and a 390 px keyboard resize keep the last line visible. Short
 * streams cover the composer laws (Enter, Shift+Enter, IME, optimistic restore), the one polite
 * live region, `data-state` / `aria-busy`, and axe in both schemes at both viewports.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { axeViolations } from '../browser/axe'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  basaltSource,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const SCROLLER = 'section[aria-label="Conversation"]'
const LATEST = '[data-slot="ai-conversation-latest"] button'
const BOX = 'textarea[aria-label="Message"]'
const LIVE = '[data-slot="ai-conversation"] > [aria-live]'
const TURN = '[data-message-id] > [data-state]'
const STREAMING = '[data-message-id] > [data-state="streaming"]'
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

let html = ''
beforeAll(async () => {
  if (!ready) return
  html = await compileFixtureDocument({
    name: 'chat-thread',
    css: join(import.meta.dirname, 'chat-thread.css'),
    entry: join(
      import.meta.dirname,
      '..',
      '..',
      '..',
      '..',
      'apps',
      'playground',
      'src',
      'recipes',
      'chat-thread-fixture.tsx',
    ),
    plugins: [basaltSource],
    theme: 'light',
  })
})

const axeSource = await Bun.file(
  new URL('../../../../node_modules/axe-core/axe.min.js', import.meta.url).pathname,
).text()

async function open(viewport: Viewport, mock: object = {}): Promise<LayoutPage> {
  const page = await openDocument(html, viewport)
  await page.raw.waitForSelector(SCROLLER)
  await page.raw.evaluate(
    (m) => Object.assign((window as never as { chatMock: object }).chatMock, m),
    mock,
  )
  return page
}

const gap = (page: LayoutPage): Promise<number> =>
  page.raw.evaluate((sel) => {
    const el = document.querySelector(sel)!
    return el.scrollHeight - el.scrollTop - el.clientHeight
  }, SCROLLER)

/**
 * The gap to the bottom once the thread has caught up: a pinned thread re-pins on the frame after the
 * content grew, and a starved host can sit more than a frame behind when the test looks. Poll up to `within`
 * ms for a gap of at most 1 px and return the last read: a thread that never re-pins still fails the caller's
 * expectation, only a late frame no longer does.
 */
async function pinnedGap(page: LayoutPage, within = 2000): Promise<number> {
  const until = Date.now() + within
  let last = await gap(page)
  while (last > 1 && Date.now() < until) {
    await sleep(50)
    last = await gap(page)
  }
  return last
}

const scrollTop = (page: LayoutPage): Promise<number> =>
  page.raw.evaluate((sel) => document.querySelector(sel)!.scrollTop, SCROLLER)

/** Wait until a held stream has rendered all it sent: `scrollHeight` the same 150 ms apart. */
async function heldHeight(page: LayoutPage): Promise<void> {
  const height = (): Promise<number> =>
    page.raw.evaluate((sel) => document.querySelector(sel)!.scrollHeight, SCROLLER)
  let last = await height()
  for (let i = 0; i < 40; i++) {
    await sleep(150)
    const now = await height()
    if (now === last) return
    last = now
  }
  throw new Error('the held stream still grows')
}

/**
 * The wheel's scroll animation runs on the compositor and a loaded host stretches it past any fixed
 * sleep, start included: wait (at most 3 s) for `scrollTop` to drop below `from`, the value before
 * the upward wheel (a pinned stream only ever grows it), then read it until two reads 150 ms apart agree (at most 3 s more) and return it.
 */
async function settledScrollTop(page: LayoutPage, from: number): Promise<number> {
  let last = await scrollTop(page)
  for (let i = 0; i < 20 && last >= from; i++) {
    await sleep(150)
    last = await scrollTop(page)
  }
  for (let i = 0; i < 20; i++) {
    await sleep(150)
    const now = await scrollTop(page)
    if (now === last) return now
    last = now
  }
  return last
}

async function send(page: LayoutPage, text: string): Promise<void> {
  await page.raw.fill(BOX, text)
  await page.raw.keyboard.press('Enter')
}

/**
 * A test that reads the streaming state opens the thread with `pauseAfter`, which holds the mock stream
 * mid-answer; the stream resumes here. The state under test then lasts as long as the test needs it, however
 * slowly the host runs the page, and no wall-clock length of stream has to outlast an axe run.
 */
const release = (page: LayoutPage): Promise<void> =>
  page.raw.evaluate(() => {
    delete (window as never as { chatMock: { pauseAfter?: number } }).chatMock.pauseAfter
  })

const status = (page: LayoutPage): Promise<string> =>
  page.raw.evaluate((sel) => document.querySelector(sel)?.textContent ?? '', LIVE)

const waitSettled = (page: LayoutPage): Promise<unknown> =>
  page.raw.waitForFunction(
    ([live, streaming]) =>
      document.querySelector(live!)?.textContent !== '' &&
      document.querySelector(streaming!) === null,
    [LIVE, STREAMING],
    { timeout: 20_000 },
  )

async function axeSerious(page: LayoutPage): Promise<string[]> {
  const violations = await axeViolations(page, axeSource, {
    options: {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
    },
  })
  return violations.map(
    (v) =>
      `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')} ${JSON.stringify(v.nodes.map((n) => n.html.slice(0, 160)))}`,
  )
}

layout('chat-thread: the scroller over a long stream (P12)', () => {
  test('holds the sent message, then follows, releases on scroll-up, re-pins, follows a late image and a keyboard resize', async () => {
    // The spike's timeline at a quarter of its tick, after the answer outgrew the view.
    const tickMs = 25
    const page = await open(PHONE, { tickMs, ticks: 1400 })
    await send(page, 'Stream a long answer.')
    await page.raw.mouse.move(PHONE.width / 2, PHONE.height / 3)

    // The sent message stands near the top and stays there while the answer grows below it.
    const sentTop = (): Promise<number> =>
      page.raw.evaluate((sel) => {
        const view = document.querySelector(sel)!
        const rows = [...view.querySelectorAll('[data-message-id]')]
        const sent = rows.findLast((row) => row.textContent?.includes('Stream a long answer.'))!
        return sent.getBoundingClientRect().top - view.getBoundingClientRect().top
      }, SCROLLER)
    await page.raw.waitForSelector(STREAMING)
    const held = await sentTop()
    expect(held, 'the sent message near the top').toBeGreaterThanOrEqual(0)
    expect(held, 'the sent message near the top').toBeLessThanOrEqual(24)
    await page.raw.waitForSelector(LATEST, { timeout: 20_000 })
    expect(Math.abs((await sentTop()) - held), 'the sent message stays').toBeLessThanOrEqual(2)
    await page.raw.click(LATEST)
    // Back over the thread: the button shows again on a scroll-up, and a wheel over it does not scroll.
    await page.raw.mouse.move(PHONE.width / 2, PHONE.height / 3)
    const start = Date.now()
    // `s` is the spike's timeline, in seconds at its 100 ms tick. The waits between a step and its
    // read are the page's own time and do not scale with the tick.
    const at = (s: number): Promise<void> =>
      sleep(Math.max(0, start + s * 10 * tickMs - Date.now()))
    const streaming = async (step: string): Promise<void> =>
      expect(await page.count(STREAMING), `streaming ${step}`).toBe(1)
    const pinnedGaps: number[] = []
    const sample = async (): Promise<void> => void pinnedGaps.push(await pinnedGap(page))

    // At the end it follows: every sample is within 1 px of the bottom.
    for (let s = 2; s <= 9; s++) {
      await at(s)
      await sample()
    }

    // t=10: a user scroll-up releases the pin and nothing scrolls the thread back.
    await at(10)
    await streaming('at the scroll-up')
    const beforeWheel = await scrollTop(page)
    await page.raw.mouse.wheel(0, -700)
    const released = await settledScrollTop(page, beforeWheel)
    await sleep(1000)
    expect(
      Math.abs((await scrollTop(page)) - released),
      'scrollTop while released',
    ).toBeLessThanOrEqual(2)
    expect(await gap(page), 'gap while released').toBeGreaterThan(8)

    // t=14: back to the bottom re-pins. The stream is held for the wheel: unheld, one render adds
    // a line and the wheel stops short of the end.
    await at(14)
    await page.raw.evaluate(() => {
      ;(window as never as { chatMock: { pauseAfter?: number } }).chatMock.pauseAfter = 0
    })
    await heldHeight(page)
    await page.raw.mouse.wheel(0, (await gap(page)) + 100)
    await page.raw.waitForFunction(
      (sel) => {
        const el = document.querySelector(sel)!
        return el.scrollHeight - el.scrollTop - el.clientHeight < 2
      },
      SCROLLER,
      { timeout: 10_000 },
    )
    await release(page)
    await sleep(1200)
    expect(await pinnedGap(page, 4000), 'gap after the return').toBeLessThanOrEqual(1)
    for (let s = 16; s <= 29; s += 1) {
      await at(s)
      await sample()
    }

    // t=30: a late image above the stream grows from 0 to 220 px (reflow React did not cause).
    await at(30)
    await streaming('at the late image')
    await page.raw.evaluate((sel) => {
      const list = document.querySelector(`${sel} ol`)!
      const img = document.createElement('img')
      img.alt = ''
      img.id = 'late'
      img.style.cssText = 'display:block;height:0;width:100%'
      list.insertBefore(img, list.children[1] ?? null)
      setTimeout(() => (img.style.height = '220px'), 400)
    }, SCROLLER)
    await sleep(1600)
    await page.raw.waitForFunction(
      () => document.querySelector('#late')!.getBoundingClientRect().height === 220,
    )
    expect(await pinnedGap(page, 4000), 'gap after the image reflow').toBeLessThanOrEqual(1)
    for (let s = 33; s <= 49; s += 1) {
      await at(s)
      await sample()
    }

    // t=50: the soft keyboard opens (390x484), t=60 it closes; the last line stays visible both ways.
    await at(50)
    await streaming('at the keyboard')
    await page.raw.setViewportSize({ width: PHONE.width, height: 484 })
    await sleep(1200)
    expect(await pinnedGap(page, 4000), 'gap with the keyboard open').toBeLessThanOrEqual(1)
    await at(60)
    await streaming('as the keyboard closes')
    await page.raw.setViewportSize({ width: PHONE.width, height: PHONE.height })
    await sleep(1600)
    expect(await pinnedGap(page, 4000), 'gap after the keyboard closes').toBeLessThanOrEqual(1)
    for (let s = 63; s <= 88; s += 1) {
      await at(s)
      await sample()
    }

    expect(Math.max(...pinnedGaps), `pinned samples ${pinnedGaps.join(',')}`).toBeLessThanOrEqual(1)

    // The stream ends: it settles, the block drops aria-busy, the live region speaks once.
    await page.raw.waitForFunction((sel) => document.querySelector(sel) === null, STREAMING, {
      timeout: 20_000,
    })
    expect(await pinnedGap(page, 4000), 'gap once settled').toBeLessThanOrEqual(1)
    expect((await status(page)).length).toBeGreaterThan(500)
  }, 150_000)
})

layout('chat-thread: composer, live region and axe', () => {
  test('Enter sends, Shift+Enter is a newline, an IME Enter does nothing', async () => {
    const page = await open(PHONE, { tickMs: 20, ticks: 20, pauseAfter: 5 })
    await page.raw.fill(BOX, 'line one')
    await page.raw.keyboard.press('Shift+Enter')
    await page.raw.keyboard.type('line two')
    expect(await page.raw.inputValue(BOX)).toBe('line one\nline two')
    expect(await page.count(STREAMING)).toBe(0)

    await page.raw.evaluate((sel) => {
      document.querySelector(sel)!.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          isComposing: true,
          bubbles: true,
          cancelable: true,
        }),
      )
    }, BOX)
    await sleep(150)
    expect(await page.raw.inputValue(BOX), 'an IME Enter leaves the draft').toBe(
      'line one\nline two',
    )
    expect(await page.count(TURN), 'no message was sent').toBe(5)

    await page.raw.keyboard.press('Enter')
    await page.raw.waitForSelector(STREAMING)
    expect(await page.raw.inputValue(BOX), 'the draft clears on send').toBe('')
    expect(await page.raw.getAttribute(STREAMING, 'aria-busy')).toBe('true')
    await release(page)
    await waitSettled(page)
    expect(await page.count('[data-message-id] > [aria-busy="true"]')).toBe(0)
  })

  test('a failed send gives the text back', async () => {
    const page = await open(PHONE, { fail: true })
    await send(page, 'will fail')
    await page.raw.waitForFunction(
      (sel) => (document.querySelector(sel) as HTMLTextAreaElement).value === 'will fail',
      BOX,
      { timeout: 20_000 },
    )
  })

  for (const viewport of [PHONE, DESKTOP_1440]) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`axe: 0 serious, one polite region, settled and streaming (${viewport.name}, ${scheme})`, async () => {
        const page = await open(viewport, { tickMs: 50, ticks: 60, pauseAfter: 10 })
        await page.raw.evaluate(
          (s) => document.documentElement.setAttribute('data-theme', s),
          scheme,
        )
        await sleep(500) // a color transition in flight would be measured mid-way
        // The thread's own region. A CodeBlock keeps a copy confirmation of its own, empty until a click.
        const live = (): Promise<number> =>
          page.count(
            'output:not([data-slot="code-block"] *), [role="status"]:not([data-slot="code-block"] *), [role="alert"], [aria-live]:not([aria-live="off"]):not([data-slot="code-block"] *)',
          )
        expect(await live(), 'one live region before a send').toBe(1)
        expect(
          await page.raw.evaluate(() =>
            [...document.querySelectorAll('[data-slot="code-block"] output')].map(
              (e) => e.textContent,
            ),
          ),
          'code block regions are silent',
        ).toEqual([''])
        expect(await axeSerious(page), 'seeded thread').toEqual([])

        await send(page, 'Go.')
        await page.raw.waitForSelector(STREAMING)
        expect(await status(page), 'silent while streaming').toBe('')
        expect(await axeSerious(page), 'streaming').toEqual([])

        await release(page)
        await waitSettled(page)
        expect(await live(), 'still exactly one live region').toBe(1)
        expect((await status(page)).length).toBeGreaterThan(20)
        expect(await axeSerious(page), 'settled').toEqual([])
        const overflow = await page.horizontalOverflow()
        expect(overflow.documentScrollWidth).toBeLessThanOrEqual(overflow.viewportWidth)
      })
    }
  }
})
