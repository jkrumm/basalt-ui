/**
 * `ux`: browser-lane checks for the faults a green test suite lets through: focus lost after an overlay,
 * two quick edits racing, a failed write nobody hears of, controls out of reach on a narrow screen and a
 * page that grows with every visit. Like `quality`, every function takes a structural page, so a Playwright
 * `Page` fits without this module importing Playwright, and each resolves on success or throws an `Error`
 * that names what broke.
 */

import { documentOverflow } from './quality'

/** The part of a Playwright `Route` the write checks use. */
export interface UxRoute {
  request(): { method(): string; response(): Promise<unknown> }
  fallback(): Promise<unknown>
  fulfill(options: { status?: number; contentType?: string; body?: string }): Promise<unknown>
}

/** The part of a Playwright `Page` the checks read. A real `Page` is assignable to it. */
export interface UxPage {
  evaluate(fn: never, arg?: unknown): Promise<unknown>
  keyboard: { press(key: string): Promise<unknown> }
  reload(): Promise<unknown>
  setViewportSize(size: { width: number; height: number }): Promise<unknown>
  viewportSize(): { width: number; height: number } | null
  waitForFunction(fn: never, arg?: unknown, options?: { timeout?: number }): Promise<unknown>
  waitForLoadState(state: 'networkidle', options?: { timeout?: number }): Promise<unknown>
  route(url: string | RegExp, handler: (route: UxRoute) => Promise<void>): Promise<unknown>
  unroute(url: string | RegExp, handler?: (route: UxRoute) => Promise<void>): Promise<unknown>
}

export interface FocusReturnsOptions {
  /** CSS selector of the control that opens the overlay; the first match is used. */
  open: string
}

export interface WriteOptions {
  /** The URL of the write requests, as `page.route` takes it. `GET`, `HEAD` and `OPTIONS` pass untouched. */
  writes: string | RegExp
  /** Makes one edit in the UI. It must not wait for the server's answer. */
  edit: (value: string) => Promise<unknown>
  /** The value the page shows as saved. */
  read: () => Promise<string>
}

export interface LastEditWinsOptions extends WriteOptions {
  /** The two values, in edit order. Default `ux first` and `ux second`. */
  values?: readonly [string, string]
}

export interface FailedWriteOptions extends WriteOptions {
  /** The value of the edit that fails. Default `ux failed`. */
  value?: string
  /** CSS selector of what counts as a message. Default alerts, assertive live regions and toasts. */
  message?: string
  /** How long the message must stay on screen, in ms. Default 2000. */
  staysMs?: number
}

export interface ReachableOptions {
  /** Viewport width. Default 320. */
  width?: number
}

export interface VisitsOptions {
  /** Performs one visit: leave the page or the view and come back. */
  visit: () => Promise<unknown>
  /** Visits to make, more than 5. Default 20. */
  times?: number
}

/** How long one step of a check may take. */
const LIMIT_MS = 5_000

function run<R, A = undefined>(page: UxPage, fn: (arg: A) => R, arg?: A): Promise<Awaited<R>> {
  return page.evaluate(fn as never, arg) as Promise<Awaited<R>>
}

const pause = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

/** Polls `done` until it holds; false when the limit passes first. */
async function within(done: () => boolean | Promise<boolean>, ms = LIMIT_MS): Promise<boolean> {
  const end = Date.now() + ms
  for (;;) {
    if (await done()) return true
    if (Date.now() >= end) return false
    await pause(25)
  }
}

/** A page with a socket or a poll never goes idle: the wait is a courtesy, not a condition. */
async function idle(page: UxPage): Promise<void> {
  try {
    await page.waitForLoadState('networkidle', { timeout: LIMIT_MS })
  } catch {
    // carry on: what follows polls for what it needs
  }
}

async function waitsFor(page: UxPage, fn: (arg: string) => boolean, arg: string): Promise<boolean> {
  try {
    await page.waitForFunction(fn as never, arg, { timeout: LIMIT_MS })
    return true
  } catch {
    return false
  }
}

async function focusReturns(page: UxPage, options: FocusReturnsOptions): Promise<void> {
  const { open } = options
  const focused = await run(
    page,
    (selector: string) => {
      const opener = document.querySelector<HTMLElement>(selector)
      opener?.focus()
      return opener !== null && document.activeElement === opener
    },
    open,
  )
  if (!focused) throw new Error(`ux.focusReturns: no focusable element matches ${open}`)
  await page.keyboard.press('Enter')
  const moved = await waitsFor(
    page,
    (selector) => {
      const active = document.activeElement
      return (
        active !== null && active !== document.body && active !== document.querySelector(selector)
      )
    },
    open,
  )
  if (!moved) throw new Error(`ux.focusReturns: Enter on ${open} opened nothing that took focus`)
  await page.keyboard.press('Escape')
  const back = await waitsFor(
    page,
    (selector) => document.activeElement === document.querySelector(selector),
    open,
  )
  // And it stays: a re-render or a refetch on close can drop it a moment later.
  if (back) {
    await pause(500)
    const held = await run(
      page,
      (selector: string) => document.activeElement === document.querySelector(selector),
      open,
    )
    if (held) return
  }
  const got = await run(page, () => {
    const el = document.activeElement
    if (el === null || el === document.body) return 'the body'
    const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40)
    return `${el.tagName.toLowerCase()} "${name}"`
  })
  throw new Error(`ux.focusReturns: after Escape focus is on ${got}, not on ${open}`)
}

const READS = new Set(['GET', 'HEAD', 'OPTIONS'])

/** Reads until the value is `want`; returns the last value read. */
async function settles(read: () => Promise<string>, want: string): Promise<string> {
  let last = ''
  await within(async () => {
    last = await read()
    return last === want
  })
  return last
}

async function lastEditWins(page: UxPage, options: LastEditWinsOptions): Promise<void> {
  const { writes, edit, read } = options
  const [first, second] = options.values ?? ['ux first', 'ux second']
  let seen = 0
  let answered = 0
  let secondSent: () => void = () => {}
  const secondArrived = new Promise<void>((done) => {
    secondSent = done
  })
  const handler = async (route: UxRoute): Promise<void> => {
    const request = route.request()
    if (READS.has(request.method())) {
      await route.fallback()
      return
    }
    const nth = ++seen
    // The first write is held back until the second reached the server, so an app that sends both at
    // once has them arrive in the wrong order. An app that queues sends no second one meanwhile.
    if (nth === 1) await Promise.race([secondArrived, pause(1000)])
    // Not awaited here: Playwright sends a request on only once its handler has returned.
    void request
      .response()
      .catch(() => null)
      .then(() => {
        answered++
        if (nth === 2) secondSent()
      })
    try {
      await route.fallback()
    } catch {
      // the app aborted the request: it never reaches the server
    }
  }
  await page.route(writes, handler)
  try {
    await edit(first)
    if (!(await within(() => seen > 0))) {
      throw new Error(`ux.lastEditWins: the first edit sent no write to ${String(writes)}`)
    }
    await edit(second)
    // An app may fold both edits into one write: no second request is no failure by itself.
    await within(() => seen > 1)
    if (!(await within(() => answered === seen))) {
      throw new Error(`ux.lastEditWins: a write to ${String(writes)} got no answer`)
    }
  } finally {
    await page.unroute(writes, handler)
  }
  await page.reload()
  await idle(page)
  const got = await settles(read, second)
  if (got !== second) {
    throw new Error(
      `ux.lastEditWins: after a reload the value is "${got}", not the second edit "${second}"`,
    )
  }
}

const MESSAGES = '[role="alert"], [aria-live="assertive"], [data-slot="toast"]'

/** The texts of the messages on screen. */
function messages(selector: string): string[] {
  return Array.from(document.querySelectorAll<HTMLElement>(selector))
    .filter((el) => {
      const box = el.getBoundingClientRect()
      return (
        box.width > 1 &&
        box.height > 1 &&
        el.checkVisibility({ visibilityProperty: true, opacityProperty: true })
      )
    })
    .map((el) => (el.textContent ?? '').trim())
    .filter((text) => text !== '')
}

async function failedWriteShown(page: UxPage, options: FailedWriteOptions): Promise<void> {
  const { writes, edit, read, message = MESSAGES, staysMs = 2000 } = options
  const value = options.value ?? 'ux failed'
  const old = await read()
  const before = new Set(await run(page, messages, message))
  let failed = 0
  const handler = async (route: UxRoute): Promise<void> => {
    if (READS.has(route.request().method())) {
      await route.fallback()
      return
    }
    failed++
    await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' })
  }
  await page.route(writes, handler)
  try {
    await edit(value)
    if (!(await within(() => failed > 0))) {
      throw new Error(`ux.failedWriteShown: the edit sent no write to ${String(writes)}`)
    }
    const fresh = async (): Promise<boolean> =>
      (await run(page, messages, message)).some((text) => !before.has(text))
    if (!(await within(fresh))) {
      throw new Error(`ux.failedWriteShown: the write failed and no message appeared (${message})`)
    }
    await pause(staysMs)
    if (!(await fresh())) {
      throw new Error(`ux.failedWriteShown: the message was gone within ${staysMs} ms`)
    }
    const got = await settles(read, old)
    if (got !== old) {
      throw new Error(
        `ux.failedWriteShown: after the failed write the value is "${got}", not the old "${old}"`,
      )
    }
  } finally {
    await page.unroute(writes, handler)
  }
}

/** The in-page body of {@link reachableAt}: one line per control no hit test finds. */
function unreachable(): { controls: number; problems: string[] } {
  const CONTROLS =
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"]), ' +
    ['button', 'link', 'tab', 'checkbox', 'radio', 'switch', 'menuitem', 'combobox', 'slider']
      .map((role) => `[role="${role}"]`)
      .join(', ')
  const skipped = (el: HTMLElement): boolean => {
    if (el.matches(':disabled, [aria-disabled="true"]')) return true
    if (el.closest('[inert], [aria-hidden="true"]') !== null) return true
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return true
    const box = el.getBoundingClientRect()
    if (box.width <= 1 || box.height <= 1) return true
    // A skip link waits off screen until it has focus.
    const position = getComputedStyle(el).position
    if ((position === 'absolute' || position === 'fixed') && (box.right <= 0 || box.bottom <= 0))
      return true
    // The content of a collapsed panel.
    for (let p = el.parentElement; p !== null && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflow === 'visible') continue
      const outer = p.getBoundingClientRect()
      if (outer.width <= 1 || outer.height <= 1) return true
    }
    return false
  }
  const problems: string[] = []
  let controls = 0
  for (const el of document.querySelectorAll<HTMLElement>(CONTROLS)) {
    if (skipped(el)) continue
    controls++
    // `scrollIntoView` also scrolls a box that hides its overflow, which no reader can: put those back.
    const held: [Element, number, number][] = []
    for (let p = el.parentElement; p !== null; p = p.parentElement) {
      const style = getComputedStyle(p)
      if (style.overflowX === 'hidden' || style.overflowY === 'hidden')
        held.push([p, p.scrollLeft, p.scrollTop])
    }
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
    for (const [p, left, top] of held) {
      const style = getComputedStyle(p)
      if (style.overflowX === 'hidden') p.scrollLeft = left
      if (style.overflowY === 'hidden') p.scrollTop = top
    }
    // The first line box: the centre of a wrapped link can lie between its two lines.
    const r = el.getClientRects()[0] ?? el.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    const found = (): boolean => {
      const at = document.elementFromPoint(x, y)
      return at !== null && (el.contains(at) || at.closest('label')?.control === el)
    }
    if (found()) continue
    // A skip link lies under the header until it has focus.
    if (el.matches('a[href^="#"]')) {
      el.focus({ preventScroll: true })
      const box = el.getBoundingClientRect()
      const shown = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      el.blur()
      if (shown !== null && el.contains(shown)) continue
    }
    const hit = document.elementFromPoint(x, y)
    const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 32)
    const slot = el.getAttribute('data-slot')
    problems.push(
      `${el.tagName.toLowerCase()}${slot === null ? '' : `[${slot}]`} "${name}" at (${Math.round(x)},${Math.round(y)}): ` +
        (hit === null ? 'off screen' : `covered by ${hit.tagName.toLowerCase()}`),
    )
  }
  return { controls, problems }
}

async function reachableAt(page: UxPage, options: ReachableOptions = {}): Promise<void> {
  const width = options.width ?? 320
  const original = page.viewportSize()
  await page.setViewportSize({ width, height: original?.height ?? 800 })
  try {
    await page.reload()
    await idle(page)
    await run(page, () => document.fonts.ready.then(() => undefined))
    const overflow = await run(page, documentOverflow)
    if (overflow !== null) {
      throw new Error(
        `ux.reachableAt: at ${width}px the document is ${overflow.scrollWidth}px wide (${overflow.names.join('; ')})`,
      )
    }
    const { controls, problems } = await run(page, unreachable)
    if (controls === 0) throw new Error('ux.reachableAt: the page has no control to test')
    if (problems.length > 0) {
      throw new Error(
        `ux.reachableAt: ${problems.length} of ${controls} control(s) out of reach at ${width}px\n  ${problems.slice(0, 10).join('\n  ')}`,
      )
    }
  } finally {
    if (original !== null) await page.setViewportSize(original)
  }
}

async function visitsDoNotGrow(page: UxPage, options: VisitsOptions): Promise<void> {
  const { visit, times = 20 } = options
  if (times <= 5) throw new Error(`ux.visitsDoNotGrow: times must be more than 5, got ${times}`)
  const count = async (): Promise<number> => {
    await idle(page)
    // Two frames and a beat: what a closed view leaves behind has had its chance to unmount.
    await run(
      page,
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 100))),
        ),
    )
    return run(page, () => document.getElementsByTagName('*').length)
  }
  let fifth = 0
  for (let i = 1; i <= times; i++) {
    await visit()
    if (i === 5) fifth = await count()
  }
  const last = await count()
  if (last > fifth * 1.05) {
    throw new Error(
      `ux.visitsDoNotGrow: ${fifth} DOM nodes after visit 5, ${last} after visit ${times}: more than 5 % growth`,
    )
  }
}

/** The checks `ux` carries; each resolves on success and throws an `Error` naming the fault. */
export interface Ux {
  focusReturns(page: UxPage, options: FocusReturnsOptions): Promise<void>
  lastEditWins(page: UxPage, options: LastEditWinsOptions): Promise<void>
  failedWriteShown(page: UxPage, options: FailedWriteOptions): Promise<void>
  reachableAt(page: UxPage, options?: ReachableOptions): Promise<void>
  visitsDoNotGrow(page: UxPage, options: VisitsOptions): Promise<void>
}

/**
 * ```ts
 * // Behaviour checks a page passes or fails as a whole. Every function takes a Playwright `Page`.
 * import { ux } from 'basalt-ui/testing'
 * await page.goto('/projects')
 * await ux.focusReturns(page, { open: '[aria-haspopup="dialog"]' }) // open, Escape, focus is back
 * const writes = '**\/api/projects/*'
 * const name = page.getByLabel('Name')
 * const edit = async (value: string) => {
 *   await name.fill(value)
 *   await name.press('Enter') // never await the server here
 * }
 * const read = () => name.inputValue()
 * await ux.lastEditWins(page, { writes, edit, read }) // two quick edits: the second one is saved
 * await ux.failedWriteShown(page, { writes, edit, read }) // a 500 shows a message, the old value returns
 * await ux.reachableAt(page) // 320px: no sideways scroll, every control can be hit
 * // Counts DOM nodes, so it sees only what JavaScript leaves in the document. It does not see the
 * // memory a native WebView holds (WKWebView): measure that in the real app.
 * await ux.visitsDoNotGrow(page, {
 *   visit: async () => {
 *     await page.getByRole('link', { name: 'Settings' }).click()
 *     await page.getByRole('link', { name: 'Projects' }).click()
 *   },
 * })
 * ```
 *
 * @useWhen a browser test must prove focus returns, quick edits and failed writes end right, controls stay in reach at 320px or repeat visits do not grow the page
 * @neverWhen the test runs in jsdom or happy-dom, or measures the memory of a native WebView
 * @instead quality, expectShellInvariants
 */
export const ux: Ux = Object.freeze({
  focusReturns,
  lastEditWins,
  failedWriteShown,
  reachableAt,
  visitsDoNotGrow,
})
