/**
 * The layout tier's `LayoutPage` over a story frame: what a ported file imports instead of `../layout/harness`.
 * Every call goes to `commands.ts`, which runs it with Playwright on the frame, so selectors, auto-waiting and input
 * are the engine's own. A function passed to `evaluate` runs in the story's document, as it did on a page.
 */
import { afterEach, expect } from 'vitest'
import { commands } from 'vitest/browser'
import type { readScaleInPage } from '../../src/cli/shot/capture'
import type { detectFindings as shotFindings } from '../../src/cli/shot/detect'
import type { ShotMetrics } from '../../src/cli/shot/types'
import { closeFrames, mountStory, openFrame } from './frame'
import type { Viewport } from './shared'

declare module 'vitest/browser' {
  interface BrowserCommands {
    story: (op: string, ...args: unknown[]) => Promise<unknown>
  }
}

const call = <T = void>(op: string, ...args: unknown[]): Promise<T> =>
  commands.story(op, ...args) as Promise<T>

type State = 'attached' | 'detached' | 'visible' | 'hidden'
type Step = [method: 'locator' | 'filter' | 'nth' | 'getByText', arg: unknown]

/** A page function as source; a string is an expression, as `page.evaluate` reads one. */
const source = (fn: string | { toString(): string }): string =>
  typeof fn === 'string' ? `() => (${fn})` : fn.toString()

function locator(steps: Step[]) {
  return {
    locator: (selector: string) => locator([...steps, ['locator', selector]]),
    filter: (options: { hasText: string }) => locator([...steps, ['filter', options]]),
    nth: (index: number) => locator([...steps, ['nth', index]]),
    first: () => locator([...steps, ['nth', 0]]),
    getByText: (text: string, options?: { exact: boolean }) =>
      locator([...steps, ['getByText', [text, options]]]),
    focus: () => call('locator', steps, 'focus'),
    isHidden: () => call<boolean>('locator', steps, 'isHidden'),
    scrollIntoViewIfNeeded: () => call('locator', steps, 'scrollIntoViewIfNeeded'),
    innerText: () => call<string>('locator', steps, 'innerText'),
    click: () => call('locator', steps, 'click'),
    hover: () => call('locator', steps, 'hover'),
    count: () => call<number>('locator', steps, 'count'),
    getAttribute: (name: string) =>
      call<string | null>(
        'locator',
        steps,
        'evaluate',
        source((el: HTMLElement, attr: string) => el.getAttribute(attr)),
        name,
      ),
    /** The box in the story's own viewport, the coordinates `mouse.move` takes. */
    boundingBox: () =>
      call<Box>(
        'locator',
        steps,
        'evaluate',
        source((el: HTMLElement) => el.getBoundingClientRect().toJSON()),
      ),
    evaluateAll: <R>(fn: (els: HTMLElement[]) => R | Promise<R>) =>
      call<R>('locator', steps, 'evaluateAll', source(fn)),
    evaluate: <R, A = undefined>(fn: (el: HTMLElement, arg: A) => R | Promise<R>, arg?: A) =>
      call<R>('locator', steps, 'evaluate', source(fn), arg),
  }
}

const raw = {
  evaluate: <R, A = undefined>(fn: string | ((arg: A) => R | Promise<R>), arg?: A): Promise<R> =>
    call<R>('evaluate', source(fn), arg),
  waitForFunction: <A = undefined>(fn: string | ((arg: A) => unknown), arg?: A): Promise<void> =>
    call('waitForFunction', source(fn), arg),
  $eval: <R, E extends Element = HTMLElement, A = undefined>(
    selector: string,
    fn: (el: E, arg: A) => R | Promise<R>,
    arg?: A,
  ): Promise<R> => call<R>('evalOn', selector, fn.toString(), arg),
  $$: async (selector: string) =>
    (await call<number[]>('queryAll', selector)).map((id) => ({
      click: () => call('handleClick', id),
    })),
  $$eval: <R, E extends HTMLElement | SVGElement = HTMLElement | SVGElement, A = undefined>(
    selector: string,
    fn: (els: E[], arg: A) => R | Promise<R>,
    arg?: A,
  ): Promise<R> => call<R>('evalAll', selector, fn.toString(), arg),
  locator: (selector: string) => locator([['locator', selector]]),
  waitForSelector: (selector: string, options?: { state?: State; timeout?: number }) =>
    call('waitForSelector', selector, options),
  click: (selector: string, options?: object) => call('click', selector, options),
  dblclick: (selector: string) => call('dblclick', selector),
  dragAndDrop: (
    source: string,
    target: string,
    options?: { targetPosition?: { x: number; y: number } },
  ) => call('dragAndDrop', source, target, options),
  tap: (selector: string) => call('tap', selector),
  swipeUp: (selector: string, distance: number) => call('swipeUp', selector, distance),
  focus: (selector: string) => call('focus', selector),
  hover: (selector: string, options?: object) => call('hover', selector, options),
  fill: (selector: string, value: string) => call('fill', selector, value),
  getAttribute: (selector: string, name: string) =>
    call<string | null>('getAttribute', selector, name),
  textContent: (selector: string) => call<string | null>('textContent', selector),
  inputValue: (selector: string, options?: { timeout: number }) =>
    call<string>('inputValue', selector, options),
  addScriptTag: (options: { content: string }) => call('addScriptTag', options),
  waitForTimeout: (ms: number) => call('waitForTimeout', ms),
  screenshot: (options: { path: string; fullPage?: boolean }) => call('screenshot', options),
  /** The PNG of the first element matching `selector`, base64. */
  screenshotData: (selector: string) => call<string>('screenshotData', selector),
  emulateMedia: (options: { reducedMotion: 'reduce' | 'no-preference' }) =>
    call('emulateMedia', options),
  keyboard: {
    press: (key: string) => call('keyboardPress', key),
    type: (text: string) => call('keyboardType', text),
  },
  mouse: {
    move: (x: number, y: number, options?: { steps?: number }) => call('mouseMove', x, y, options),
    click: (x: number, y: number) => call('mouseClick', x, y),
    wheel: (dx: number, dy: number) => call('mouseWheel', dx, dy),
    down: () => call('mouseDown'),
    up: () => call('mouseUp'),
  },
}

/** Horizontal scroll geometry of the document and of the shell's scrollport. */
export type HorizontalOverflow = {
  readonly innerWidth: number
  readonly documentScrollWidth: number
  readonly main: { readonly scrollWidth: number; readonly clientWidth: number } | null
  readonly offenders: readonly string[]
}

export function expectNoHorizontalOverflow(
  overflow: HorizontalOverflow,
  why: string,
  viewport?: Viewport,
): void {
  const breaches = [
    overflow.documentScrollWidth > overflow.innerWidth + 0.5
      ? `document.scrollWidth = ${overflow.documentScrollWidth} > innerWidth ${overflow.innerWidth}`
      : '',
    overflow.main !== null && overflow.main.scrollWidth > overflow.main.clientWidth + 0.5
      ? `main.scrollWidth = ${overflow.main.scrollWidth} > clientWidth ${overflow.main.clientWidth}`
      : '',
  ].filter(Boolean)
  expect(
    breaches,
    `${why}${viewport ? ` at ${viewport.name}` : ''}: ${overflow.offenders.join(' | ')}`,
  ).toEqual([])
}

export type LayoutPage = {
  readonly viewport: Viewport
  readonly raw: typeof raw
  settle(): Promise<void>
  count(selector: string): Promise<number>
  /** The scroll box of one node (`'page'` is the document's scrolling element). */
  scroll(
    selector: string,
  ): Promise<{ readonly scrollHeight: number; readonly clientHeight: number }>
  computed(selector: string, property: string): Promise<string>
  horizontalOverflow(): Promise<HorizontalOverflow>
  box(name: string, selector: string): Promise<{ readonly name: string; readonly box: Box }>
  /** Resolves once the DOM has had no mutation for 50 ms, or after `timeoutMs`. */
  quiesce(timeoutMs?: number): Promise<void>
}

export type Box = {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly left: number
}

afterEach(closeFrames)

/** `shot`'s token scale, read off the story's sheets. */
export const readScale = () => call<ReturnType<typeof readScaleInPage>>('readScale')

export const detectFindings = (metrics: ShotMetrics) =>
  call<ReturnType<typeof shotFindings>>('detectFindings', metrics)

/** A fresh document showing one gallery story, as `openFixture` gave a fresh page. */
export async function openStory(
  id: string,
  viewport: Viewport,
  motion: 'reduce' | 'no-preference' = 'reduce',
  pointer: 'coarse' | 'fine' = 'coarse',
  /** The query string the story reads, as a fixture document's URL carried it. */
  search = '',
): Promise<LayoutPage> {
  closeFrames()
  await call('reset')
  const frame = await openFrame(viewport, '/gallery.html', pointer === 'coarse')
  await call('emulateMedia', { reducedMotion: motion })
  await mountStory(frame, id, search ? { search } : undefined)
  frame.win.focus()

  const settle = (): Promise<void> =>
    raw.evaluate(
      () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    )

  return {
    viewport,
    raw,
    settle,
    async box(name, selector) {
      const box = await raw.evaluate((sel) => {
        const element = document.querySelector(sel)
        if (!element) return null
        const r = element.getBoundingClientRect()
        const { x, y, width, height, top, right, bottom, left } = r
        return { x, y, width, height, top, right, bottom, left }
      }, selector)
      if (!box) throw new Error(`LAYOUT: no element matched \`${selector}\``)
      return { name, box }
    },
    quiesce: (timeoutMs = 1000) =>
      raw.evaluate(
        (timeout) =>
          new Promise<void>((resolve) => {
            const deadline = Date.now() + timeout
            let lastMutation = Date.now()
            const observer = new MutationObserver(() => {
              lastMutation = Date.now()
            })
            observer.observe(document.body, { childList: true, subtree: true, attributes: true })
            const poll = () => {
              const now = Date.now()
              if (now - lastMutation >= 50 || now >= deadline) {
                observer.disconnect()
                resolve()
                return
              }
              setTimeout(poll, 20)
            }
            setTimeout(poll, 20)
          }),
        timeoutMs,
      ),
    count: (selector) => raw.evaluate((s) => document.querySelectorAll(s).length, selector),
    scroll: (selector) =>
      raw.evaluate((s) => {
        const element =
          s === 'page' ? document.scrollingElement : (document.querySelector(s) as Element | null)
        if (!element) throw new Error(`LAYOUT: no scroll container matched \`${s}\``)
        return { scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }
      }, selector),
    computed: (selector, property) =>
      raw.evaluate(
        ([sel, prop]) => {
          const element = document.querySelector(sel)
          if (!element) throw new Error(`LAYOUT: no element matched \`${sel}\``)
          return getComputedStyle(element).getPropertyValue(prop)
        },
        [selector, property] as [string, string],
      ),
    horizontalOverflow: () =>
      raw.evaluate(() => {
        const innerWidth = window.innerWidth
        const main = document.querySelector('[data-basalt-scrollport]')
        const offenders: string[] = []
        for (const element of document.querySelectorAll('*')) {
          const rect = element.getBoundingClientRect()
          if (rect.width === 0 || rect.height === 0) continue
          if (rect.right <= innerWidth + 0.5) continue
          offenders.push(
            `${element.tagName.toLowerCase()} right=${rect.right.toFixed(1)} width=${rect.width.toFixed(1)}`,
          )
        }
        return {
          innerWidth,
          documentScrollWidth: document.documentElement.scrollWidth,
          main:
            main === null ? null : { scrollWidth: main.scrollWidth, clientWidth: main.clientWidth },
          offenders: offenders.slice(-8),
        }
      }),
  }
}
