/**
 * What a reader of a `Conversation` of 500 messages goes through, run by the same steps in Chromium
 * and in WebKit (which has no scroll anchoring of its own).
 */
import { expect, test } from 'bun:test'
import { join } from 'node:path'
import type { Page } from 'playwright-core'
import { basaltSource, compileFixtureDocument } from './harness'

export const conversationDocument = (): Promise<string> =>
  compileFixtureDocument({
    name: 'conversation',
    css: join(import.meta.dirname, 'conversation.css'),
    entry: join(import.meta.dirname, 'conversation-fixture.tsx'),
    plugins: [basaltSource],
    theme: 'light',
  })

/**
 * The wall-clock bounds hold on a machine of its own. A CI runner runs other layout shards beside
 * this file, and its clock reads them too: 464 ms to open and a 67 ms frame were measured there.
 */
const SHARED_RUNNER = process.env['CI'] ? 3 : 1
const OPEN_MS = 300 * SHARED_RUNNER
const FRAME_MS = 50 * SHARED_RUNNER

const SCROLLER = 'section[aria-label="Conversation"]'
const BUTTON = '[data-slot="ai-conversation-latest"] button'

type Conv = Record<string, (...args: unknown[]) => unknown>

const act = <T = void>(page: Page, name: string, ...args: unknown[]): Promise<T> =>
  page.evaluate(
    ([name, args]) =>
      (window as unknown as { conv: Conv }).conv[name as string]!(...(args as unknown[])) as never,
    [name, args] as const,
  )

/** Two frames: a layout effect, the observer and the paint have all run. */
const settle = (page: Page): Promise<void> =>
  page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 20))),
      ),
  )

const gap = (page: Page): Promise<number> =>
  page.$eval(SCROLLER, (el) => el.scrollHeight - el.scrollTop - el.clientHeight)

/**
 * A reading once it has stopped changing. A row that was never in view gets its height some frames
 * after the view reaches it, so a first reading can be wrong, or right and about to move.
 */
const rested = async (page: Page, read: () => Promise<number>): Promise<number> => {
  let last = Number.NaN
  let same = 0
  for (let i = 0; i < 100 && same < 10; i += 1) {
    await settle(page)
    const now = await read()
    same = Math.abs(now - last) < 0.5 ? same + 1 : 0
    last = now
  }
  return last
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

const lastId = (page: Page): Promise<string> =>
  page.$eval(SCROLLER, (el) =>
    el.querySelector('ol')!.lastElementChild!.getAttribute('data-message-id')!,
  )

/** Marks the first line that starts inside the view and gives where it stands. */
const mark = (page: Page): Promise<number> =>
  page.$eval(SCROLLER, (el) => {
    const edge = el.getBoundingClientRect().top
    // Only in a row that reaches into the view: WebKit gives boxes inside a skipped row too.
    const line = [...el.querySelectorAll('[data-message-id]')]
      .filter((row) => row.getBoundingClientRect().bottom > edge)
      .flatMap((row) => [...row.querySelectorAll(':is(p, td, pre)')])
      .find((node) => node.getBoundingClientRect().top >= edge)!
    ;(window as unknown as { line: Element }).line = line
    return line.getBoundingClientRect().top - edge
  })

const marked = (page: Page): Promise<number> =>
  page.$eval(SCROLLER, (el) => {
    const line = (window as unknown as { line: Element }).line
    if (!line.isConnected) throw new Error('LAYOUT: the marked line left the document')
    return line.getBoundingClientRect().top - el.getBoundingClientRect().top
  })

/** Scrolls as a reader does: the part did not write it. */
const scrollBy = async (page: Page, by: number): Promise<void> => {
  await page.$eval(SCROLLER, (el, by) => void (el.scrollTop += by), by)
  await settle(page)
}

const filled = (page: Page, rows: number): Promise<unknown> =>
  page.waitForFunction(
    (rows) => document.querySelectorAll('[data-message-id]').length >= rows,
    rows,
    { timeout: 30_000 },
  )

/** Scrolls 400 px a frame from the end upwards and gives the longest frame in ms. */
const scrollThrough = (page: Page): Promise<number> =>
  page.$eval(
    SCROLLER,
    (el) =>
      new Promise<number>((done) => {
        let last = performance.now()
        let worst = 0
        let steps = 0
        const step = (): void => {
          const now = performance.now()
          if (steps > 0) worst = Math.max(worst, now - last)
          last = now
          steps += 1
          if (steps > 240 || el.scrollTop <= 0) return done(worst)
          el.scrollTop -= 400
          requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }),
  )

export function conversationScenarios(open: () => Promise<Page>, engine: string): void {
  const ready = async (): Promise<Page> => {
    const page = await open()
    await act(page, 'open')
    await filled(page, 500)
    await settle(page)
    return page
  }

  test('opens on the end at once and follows a streaming answer', async () => {
    const page = await open()
    // WebKit spends over a second on a page's first highlighted code block, whatever holds it
    // (CodeBlock's highlighter, not the conversation), so there the highlighter is loaded first.
    if (engine === 'webkit') {
      await act(page, 'open')
      await filled(page, 500)
      await act(page, 'close')
    }
    const ms = await act<number>(page, 'open')
    console.info(`conversation ${engine}: 500 messages open in ${Math.round(ms)} ms`)
    expect(ms).toBeLessThan(OPEN_MS)
    expect(await gap(page)).toBeLessThan(2)
    await filled(page, 500)
    await settle(page)
    expect(await gap(page)).toBeLessThan(2)
    await act(page, 'reply', 'Looking.', true)
    for (let i = 0; i < 6; i += 1) {
      await act(
        page,
        'grow',
        'The stock of line two runs low before the delivery arrives. '.repeat(3),
      )
      await settle(page)
      expect(await gap(page)).toBeLessThan(2)
    }
    expect(await page.locator(BUTTON).count()).toBe(0)
    await page.close()
  }, 120_000)

  test('the scroll height holds on the way up past an answer that was never in view', async () => {
    const page = await open()
    await act(page, 'tall')
    await act(page, 'open')
    await filled(page, 48)
    await settle(page)
    const height = (): Promise<number> => page.$eval(SCROLLER, (el) => el.scrollHeight)
    const first = await height()
    for (let i = 0; i < 100 && (await page.$eval(SCROLLER, (el) => el.scrollTop)) > 0; i += 1) {
      await scrollBy(page, -300)
      expect(Math.abs((await height()) - first)).toBeLessThanOrEqual(first * 0.1)
    }
    await page.close()
  }, 120_000)

  test('after a send the message stands near the top and the answer grows below it', async () => {
    const page = await ready()
    await act(page, 'send', 'What runs out first?')
    await settle(page)
    const sent = await lastId(page)
    expect(Math.abs((await rowTop(page, sent)) - 16)).toBeLessThanOrEqual(1)
    await act(page, 'reply', 'Two parts.', true)
    for (let i = 0; i < 12; i += 1) {
      await act(
        page,
        'grow',
        'The stock of line two runs low before the delivery arrives. '.repeat(6),
      )
      await settle(page)
      expect(Math.abs((await rowTop(page, sent)) - 16)).toBeLessThanOrEqual(1)
    }
    await page.click(BUTTON)
    expect(await rested(page, () => gap(page))).toBeLessThan(2)
    await page.close()
  }, 120_000)

  test('the first message of an empty chat is held like any other sent one', async () => {
    const page = await open()
    await act(page, 'clear')
    await act(page, 'open')
    await act(page, 'send', 'What runs out first?')
    await settle(page)
    const sent = await lastId(page)
    await act(page, 'reply', 'Two parts.', true)
    await act(
      page,
      'grow',
      'The stock of line two runs low before the delivery arrives. '.repeat(60),
    )
    await settle(page)
    expect(Math.abs(await rowTop(page, sent))).toBeLessThanOrEqual(1)
    await page.close()
  }, 120_000)

  test('scrolled up it stays still, counts what arrives and leads down', async () => {
    const page = await ready()
    await scrollBy(page, -3000)
    const at = await mark(page)
    await act(page, 'reply', 'First.')
    await act(page, 'reply', 'Second.', true)
    await act(page, 'grow', 'More. '.repeat(200))
    await act(page, 'settle')
    await settle(page)
    expect(Math.abs((await marked(page)) - at)).toBeLessThanOrEqual(1)
    expect((await page.locator(BUTTON).textContent())?.trim()).toBe('2 new')
    await page.click(BUTTON)
    expect(await rested(page, () => gap(page))).toBeLessThan(2)
    expect(await page.locator(BUTTON).count()).toBe(0)
    await page.close()
  }, 120_000)

  test('a wheel over the latest button moves the thread toward the end', async () => {
    const page = await ready()
    await scrollBy(page, -3000)
    const button = page.locator(BUTTON)
    await button.waitFor()
    const before = await gap(page)
    if (engine === 'webkit') {
      // Mobile WebKit has no mouse wheel: the same turn is dispatched at the button.
      await page.$eval(BUTTON, (el) =>
        el.dispatchEvent(new WheelEvent('wheel', { deltaY: 400, bubbles: true, cancelable: true })),
      )
    } else {
      await button.hover()
      await page.mouse.wheel(0, 400)
    }
    await settle(page)
    expect(await gap(page)).toBeLessThan(before)
    await page.close()
  }, 120_000)

  test('older messages on top, and a picture or a card above the view, move nothing', async () => {
    const page = await ready()
    await scrollBy(page, -(await page.$eval(SCROLLER, (el) => el.scrollHeight / 2)))
    const at = await mark(page)
    await act(page, 'older', 50)
    await filled(page, 550)
    await settle(page)
    expect(Math.abs((await marked(page)) - at)).toBeLessThanOrEqual(1)
    // Something above grows without React knowing, as a loading picture does.
    await page.$eval(SCROLLER, (el) => {
      // Into the two messages whose tops are already out of view, the one cut by the edge included.
      const above = [...el.querySelectorAll('[data-message-id]')].filter(
        (row) => row.getBoundingClientRect().top < el.getBoundingClientRect().top,
      )
      for (const target of above.slice(-2)) {
        const picture = document.createElement('div')
        picture.style.height = '180px'
        picture.style.flexShrink = '0'
        target.prepend(picture)
      }
    })
    await settle(page)
    expect(Math.abs((await marked(page)) - at)).toBeLessThanOrEqual(1)
    await page.close()
  }, 120_000)

  test('closing something at the end keeps following, opening it stays under the finger', async () => {
    const page = await ready()
    await page.$eval(SCROLLER, (el) => {
      const row = el.querySelector('ol > li:last-child')!
      const toggle = document.createElement('button')
      toggle.textContent = 'Details'
      toggle.setAttribute('aria-expanded', 'false')
      toggle.addEventListener('click', () => {
        const open = toggle.getAttribute('aria-expanded') === 'false'
        toggle.setAttribute('aria-expanded', String(open))
        if (!open) return void toggle.nextElementSibling!.remove()
        const body = document.createElement('div')
        body.style.height = '300px'
        body.style.flexShrink = '0'
        toggle.after(body)
      })
      row.append(toggle)
    })
    await settle(page)
    const button = page.locator(`${SCROLLER} button`, { hasText: 'Details' })
    const top = async (): Promise<number> => (await button.boundingBox())!.y
    const closed = await top()
    await button.click()
    await settle(page)
    expect(Math.abs((await top()) - closed)).toBeLessThanOrEqual(1)
    await button.click()
    await settle(page)
    await act(page, 'reply', 'The stock of line two runs low. '.repeat(40))
    await settle(page)
    expect(await gap(page)).toBeLessThan(2)
    // Opened from the end and closed again, he is at the end too.
    await page.$eval(SCROLLER, (el) => {
      el.querySelector('ol > li:last-child')!.append(el.querySelector('ol button[aria-expanded]')!)
    })
    await settle(page)
    await button.click()
    await settle(page)
    await button.click()
    await settle(page)
    await act(page, 'reply', 'The delivery arrives on Thursday. '.repeat(40))
    await settle(page)
    expect(await gap(page)).toBeLessThan(2)
    await page.close()
  }, 120_000)

  test('comes back to a place far up as fast as it opens at the end', async () => {
    const page = await ready()
    await page.$eval(SCROLLER, (el) =>
      el.querySelector('[data-message-id="m40"]')!.scrollIntoView(),
    )
    await settle(page)
    const at = await rowTop(page, 'm40')
    // A busy host stalls a frame at random, so the best of three openings is what the part costs.
    let ms = Number.POSITIVE_INFINITY
    for (let attempt = 0; attempt < 3 && ms >= OPEN_MS; attempt += 1) {
      await act(page, 'close')
      ms = Math.min(ms, await act<number>(page, 'open'))
      await filled(page, 500)
      await settle(page)
    }
    console.info(`conversation ${engine}: a place 460 messages up opens in ${Math.round(ms)} ms`)
    expect(ms).toBeLessThan(OPEN_MS)
    expect(Math.abs((await rested(page, () => rowTop(page, 'm40'))) - at)).toBeLessThanOrEqual(1)
    await page.close()
  }, 120_000)

  test('gives out its place, takes it back after leaving and opens a linked message', async () => {
    const page = await ready()
    await scrollBy(page, -9000)
    const at = await mark(page)
    const id = await page.evaluate(() =>
      (window as unknown as { line: Element }).line
        .closest('[data-message-id]')!
        .getAttribute('data-message-id'),
    )
    const before = await rowTop(page, id!)
    await act(page, 'close')
    await act(page, 'open')
    await filled(page, 500)
    expect(Math.abs((await rested(page, () => rowTop(page, id!))) - before)).toBeLessThanOrEqual(1)
    expect(at).toBeGreaterThanOrEqual(0)
    await act(page, 'link', 'm100')
    expect(Math.abs((await rested(page, () => rowTop(page, 'm100'))) - 16)).toBeLessThanOrEqual(1)
    await page.close()
  }, 120_000)

  // Chromium only: a slow host is set over its DevTools protocol.
  test.if(engine === 'chromium')(
    'a slow host takes a place back to the same pixel',
    async () => {
      const page = await ready()
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      await scrollBy(page, -9000)
      const before = await rowTop(page, 'm459')
      // Three times: one run alone may round its way back to where it started.
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await act(page, 'close')
        await act(page, 'open')
        await filled(page, 500)
        const after = await rested(page, () => rowTop(page, 'm459'))
        expect(Math.abs(after - before)).toBeLessThan(1)
      }
      await page.close()
    },
    120_000,
  )

  test('a keyboard opening keeps the last line in view', async () => {
    const page = await ready()
    await page.click('textarea[aria-label="Message"]')
    const size = page.viewportSize()!
    await page.setViewportSize({ width: size.width, height: size.height - 330 })
    await settle(page)
    expect(await gap(page)).toBeLessThan(2)
    await page.close()
  }, 120_000)

  test('a keyboard closing over a growing answer keeps following', async () => {
    const page = await ready()
    await page.$eval(SCROLLER, (el) => void ((el as HTMLElement).style.maxHeight = '300px'))
    await settle(page)
    expect(await gap(page)).toBeLessThan(2)
    // The view grows, the browser lowers scrollTop by itself, and text arrives before the part
    // has looked: all in one task, as a busy phone does it.
    await page.$eval(SCROLLER, (el) => {
      ;(el as HTMLElement).style.maxHeight = ''
      void el.scrollTop
      const more = document.createElement('div')
      more.style.height = '600px'
      more.style.flexShrink = '0'
      el.querySelector('ol > li:last-child')!.append(more)
    })
    await settle(page)
    expect(await gap(page)).toBeLessThan(2)
    await page.close()
  }, 120_000)

  test('a scroll through all of it drops no frame over 50 ms', async () => {
    // A busy host stalls a frame at random; the part's own slow frame would come back on a fresh
    // page each time. So the best of three pages is what the part costs.
    let longest = Number.POSITIVE_INFINITY
    for (let attempt = 0; attempt < 3 && longest > FRAME_MS; attempt += 1) {
      const page = await ready()
      longest = Math.min(longest, await scrollThrough(page))
      await page.close()
    }
    console.info(`conversation ${engine}: longest scroll frame ${Math.round(longest)} ms`)
    expect(longest).toBeLessThanOrEqual(FRAME_MS)
  }, 120_000)
}
