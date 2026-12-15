/**
 * The layout tier's `LayoutPage` over a story frame: what a ported file imports instead of `../layout/harness`.
 * Every call goes to `commands.ts`, which runs it with Playwright on the frame, so selectors, auto-waiting and input
 * are the engine's own. A function passed to `evaluate` runs in the story's document, as it did on a page.
 */
import { afterEach, expect, vi } from 'vitest'
import { cdp, commands, page as tester } from 'vitest/browser'
import type { Viewport } from './shared'

declare module 'vitest/browser' {
  interface BrowserCommands {
    story: (op: string, ...args: unknown[]) => Promise<unknown>
  }
}

const call = <T = void>(op: string, ...args: unknown[]): Promise<T> =>
  commands.story(op, ...args) as Promise<T>

type State = 'attached' | 'detached' | 'visible' | 'hidden'
type Step = [method: 'locator' | 'filter' | 'nth', arg: unknown]

function locator(steps: Step[]) {
  return {
    locator: (selector: string) => locator([...steps, ['locator', selector]]),
    filter: (options: { hasText: string }) => locator([...steps, ['filter', options]]),
    nth: (index: number) => locator([...steps, ['nth', index]]),
    first: () => locator([...steps, ['nth', 0]]),
    scrollIntoViewIfNeeded: () => call('locator', steps, 'scrollIntoViewIfNeeded'),
    innerText: () => call<string>('locator', steps, 'innerText'),
    click: () => call('locator', steps, 'click'),
    evaluate: <R, A = undefined>(fn: (el: HTMLElement, arg: A) => R | Promise<R>, arg?: A) =>
      call<R>('locator', steps, 'evaluate', fn.toString(), arg),
  }
}

const raw = {
  evaluate: <R, A = undefined>(fn: (arg: A) => R | Promise<R>, arg?: A): Promise<R> =>
    call<R>('evaluate', fn.toString(), arg),
  waitForFunction: <A = undefined>(fn: (arg: A) => unknown, arg?: A): Promise<void> =>
    call('waitForFunction', fn.toString(), arg),
  $eval: <R, E extends Element = HTMLElement, A = undefined>(
    selector: string,
    fn: (el: E, arg: A) => R | Promise<R>,
    arg?: A,
  ): Promise<R> => call<R>('evalOn', selector, fn.toString(), arg),
  $$: async (selector: string) =>
    (await call<number[]>('queryAll', selector)).map((id) => ({
      click: () => call('handleClick', id),
    })),
  locator: (selector: string) => locator([['locator', selector]]),
  waitForSelector: (selector: string, options?: { state?: State }) =>
    call('waitForSelector', selector, options),
  click: (selector: string, options?: object) => call('click', selector, options),
  tap: (selector: string) => call('tap', selector),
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
  emulateMedia: (options: { reducedMotion: 'reduce' | 'no-preference' }) =>
    call('emulateMedia', options),
  keyboard: {
    press: (key: string) => call('keyboardPress', key),
    type: (text: string) => call('keyboardType', text),
  },
  mouse: {
    move: (x: number, y: number, options?: { steps?: number }) => call('mouseMove', x, y, options),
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
  computed(selector: string, property: string): Promise<string>
  horizontalOverflow(): Promise<HorizontalOverflow>
}

function clear(): void {
  for (const node of document.querySelectorAll('[data-testid="story"], [data-story-edge]'))
    node.remove()
  localStorage.clear()
  sessionStorage.clear()
}

afterEach(clear)

type Win = Window &
  typeof globalThis & {
    mount?: (params: { story: string }) => Promise<void>
  }

/** A fresh document showing one gallery story, as `openFixture` gave a fresh page. */
export async function openStory(
  id: string,
  viewport: Viewport,
  motion: 'reduce' | 'no-preference' = 'reduce',
  pointer: 'coarse' | 'fine' = 'coarse',
): Promise<LayoutPage> {
  clear()
  await call('reset')
  await tester.viewport(viewport.width, viewport.height)
  const coarse = pointer === 'coarse'
  await (cdp() as unknown as { send: (method: string, params: object) => Promise<void> }).send(
    'Emulation.setTouchEmulationEnabled',
    coarse ? { enabled: true, maxTouchPoints: 5 } : { enabled: false },
  )
  const frame = document.createElement('iframe')
  frame.name = 'story'
  frame.dataset['testid'] = 'story'
  frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0'
  document.body.style.margin = '0'
  // A page has nothing to tab into beyond itself: a stop on each side of the frame stands for the browser's own,
  // so Shift+Tab off the first control and Tab back lands on it again.
  const edge = (): HTMLElement => {
    const stop = document.createElement('span')
    stop.tabIndex = 0
    stop.dataset['storyEdge'] = ''
    return stop
  }
  document.body.append(edge(), frame, edge())
  await new Promise((resolve) => {
    frame.onload = resolve
    frame.src = '/gallery.html'
  })
  const win = frame.contentWindow as Win
  await call('emulateMedia', { reducedMotion: motion })
  const mount = await vi.waitUntil(() => win.mount)
  // Vitest rewrites every dynamic import its server serves to go through this runner object.
  Object.assign(win, {
    __vitest_browser_runner__: { wrapDynamicImport: (go: () => unknown) => go() },
  })
  await mount({ story: id })
  win.focus()

  const settle = (): Promise<void> =>
    raw.evaluate(
      () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    )

  return {
    viewport,
    raw,
    settle,
    count: (selector) => raw.evaluate((s) => document.querySelectorAll(s).length, selector),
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
