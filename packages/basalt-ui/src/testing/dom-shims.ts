/**
 * `installDomShims()`: the browser APIs Base UI and floating-ui touch on mount that jsdom and
 * happy-dom do not ship (docs/v3/concepts/quality-contract.md section 7). A consumer calls it once
 * from its test preload instead of hand-rolling `ResizeObserver` and `matchMedia` stubs.
 *
 * Idempotent: every shim installs only where the API is missing (or, for `scrollTo`, where jsdom's
 * "not implemented" stub sits), so a second call, or a runtime that ships the API itself, leaves
 * the globals exactly as they were. Geometry stays zero: the shims make a mount not throw, they do
 * not lay anything out, which is why floating geometry is a browser-lane assertion.
 *
 * Only jsdom and happy-dom are supported. Any other runtime (a real browser, `node` with no DOM)
 * throws at once: shimming a browser would hide the real API, and a missing document is a setup bug.
 */

type Win = typeof globalThis & Window

const INSTALLED = Symbol.for('basalt-ui.testing.dom-shims')

type Shimmed = { [INSTALLED]?: true }

const mark = <T extends object>(value: T): T => {
  ;(value as Shimmed)[INSTALLED] = true
  return value
}

const isMarked = (value: unknown): boolean =>
  (typeof value === 'function' || (typeof value === 'object' && value !== null)) &&
  (value as Shimmed)[INSTALLED] === true

/** Which supported DOM runner owns `window`, or `null` when it is neither. */
export function domRunner(): 'jsdom' | 'happy-dom' | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null
  if ((window as { happyDOM?: unknown }).happyDOM !== undefined) return 'happy-dom'
  if (/\bjsdom\b/i.test(window.navigator?.userAgent ?? '')) return 'jsdom'
  return null
}

class ResizeObserverShim {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

/**
 * `IntersectionObserver` — happy-dom does not implement it, and `@floating-ui/dom`'s `autoUpdate`
 * mounts one on every open floating element. That means ANY menu, popover or tooltip test
 * throws on open, with an error that reads like a component bug rather than a missing DOM API. A
 * no-op is correct here: the harness never scrolls, so no intersection ever changes, and every
 * position `autoUpdate` would recompute is untestable under happy-dom anyway (`matchMedia` is
 * pinned to `matches: false` and layout is not evaluated).
 */
class IntersectionObserverShim {
  readonly root = null
  readonly rootMargin = '0px'
  readonly thresholds: ReadonlyArray<number> = []
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return []
  }
}

/** The 2.x harness' `matches: false` list, minus the deprecated pair no code path of ours calls. */
function matchMediaShim(query: string): MediaQueryList {
  return {
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }
}

/** Enough of `PointerEvent` for Base UI's press handling: it is a `MouseEvent` plus the pointer fields. */
function makePointerEvent(win: Win): typeof PointerEvent {
  const PointerEventShim = class PointerEvent extends win.MouseEvent {
    readonly pointerId: number
    readonly pointerType: string
    readonly isPrimary: boolean
    readonly width: number
    readonly height: number
    readonly pressure: number

    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init)
      this.pointerId = init.pointerId ?? 1
      this.pointerType = init.pointerType ?? 'mouse'
      this.isPrimary = init.isPrimary ?? true
      this.width = init.width ?? 1
      this.height = init.height ?? 1
      this.pressure = init.pressure ?? 0
    }
  }
  return PointerEventShim as unknown as typeof PointerEvent
}

/** Marks a popover the shims showed. jsdom's own stylesheet hides every `[popover]` and has no `:popover-open`. */
const SHOWN = 'data-basalt-popover-shown'

/** Undoes that hiding for a shown popover, once per document. */
function showRule(doc: Document): void {
  if (doc.head.querySelector(`style[${SHOWN}]`) !== null) return
  const style = doc.createElement('style')
  style.setAttribute(SHOWN, '')
  style.textContent = `[popover][${SHOWN}]:not([hidden]) { display: block; }`
  doc.head.append(style)
}

/**
 * The Popover API as far as a test can see it: no top layer and no events (a popup's open state is a
 * layout-and-focus fact jsdom and happy-dom do not model), only the mark that keeps a shown popup in
 * the accessibility tree, so `getByRole` finds its contents.
 */
function showPopover(this: Element): void {
  showRule(this.ownerDocument)
  this.setAttribute(SHOWN, '')
}

function hidePopover(this: Element): void {
  this.removeAttribute(SHOWN)
}

function togglePopover(this: Element, force?: boolean): boolean {
  const open = force ?? !this.hasAttribute(SHOWN)
  if (open) showPopover.call(this)
  else hidePopover.call(this)
  return open
}

/** Defines `key` on `target` only when it is absent; reports whether it wrote. */
function define(target: object, key: PropertyKey, value: unknown): void {
  if ((target as Record<PropertyKey, unknown>)[key] !== undefined) return
  Object.defineProperty(target, key, { configurable: true, writable: true, value })
}

const INSPECT = Symbol.for('nodejs.util.inspect.custom')
const ELEMENT_NODE = 1

/**
 * A DOM node as one line: `<div id="seats" data-testid="seat">` for an element, its class name otherwise.
 * Bun's object inspector follows every property, and a mounted element's React fibres reach the whole app state.
 */
function describeNode(this: Node): string {
  if (this.nodeType !== ELEMENT_NODE) return describeClass.call(this)
  const element = this as Element
  const attrs = ['id', 'data-testid']
    .map((name) => [name, element.getAttribute(name)] as const)
    .filter(([, value]) => value !== null)
    .map(([name, value]) => `${name}="${value}"`)
  return attrs.length === 0 ? `<${element.localName}>` : `<${element.localName} ${attrs.join(' ')}>`
}

/** A collection as its class and length: `[NodeList of 2]`. */
function describeCollection(this: { readonly length: number }): string {
  return `[${this.constructor.name} of ${this.length}]`
}

/** An event or a style declaration as its class: `[Event]`. */
function describeClass(this: object): string {
  return `[${this.constructor.name}]`
}

const describeWindow = (): string => '[Window]'

/**
 * Element and Document inherit the inspection from Node's prototype; the lists, events, the window and
 * a style declaration carry their own, so none of them prints its object graph in a failed matcher.
 */
function inspectOneLine(win: Win): void {
  define(win.Node.prototype, INSPECT, describeNode)
  define(win.NodeList.prototype, INSPECT, describeCollection)
  define(win.HTMLCollection.prototype, INSPECT, describeCollection)
  define(win.Event.prototype, INSPECT, describeClass)
  define(win.CSSStyleDeclaration.prototype, INSPECT, describeClass)
  define(win, INSPECT, describeWindow)
}

/**
 * Under Bun with jsdom, `AbortController` stays the runtime's while nodes are jsdom's, and jsdom refuses
 * a foreign `signal` in `addEventListener` (UI SDK passes one when a popup opens). Vitest bridges the
 * two itself, so there the signal is already jsdom's and nothing is installed.
 */
function bridgeAbortSignals(win: Win): void {
  if (new AbortController().signal instanceof win.AbortSignal) return
  const native = win.EventTarget.prototype.addEventListener
  if (isMarked(native)) return
  const isOwn = (signal: unknown): boolean => signal instanceof win.AbortSignal
  win.EventTarget.prototype.addEventListener = mark(function (
    this: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ): void {
    const signal = typeof options === 'object' ? options.signal : undefined
    if (typeof options !== 'object' || signal === undefined || isOwn(signal)) {
      native.call(this, type, listener, options)
      return
    }
    if (signal.aborted) return
    const { signal: _foreign, ...rest } = options
    native.call(this, type, listener, rest)
    signal.addEventListener('abort', () => this.removeEventListener(type, listener, rest), {
      once: true,
    })
  })
}

/**
 * Installs `ResizeObserver`, `IntersectionObserver`, `matchMedia`, `scrollTo` (window and element),
 * `PointerEvent` and the Popover API (`showPopover`, `hidePopover`, `togglePopover`) on the current `window`
 * and `globalThis`, and prints a DOM node, a collection, an event, the window or a style declaration as one line.
 * Call it before the first render.
 *
 * @useWhen a jsdom or happy-dom test mounts a Base UI popup and the runner lacks a browser API it touches
 * @neverWhen the test runs in a real browser, or the runner is neither jsdom nor happy-dom (it throws)
 * @instead settled
 *
 * @example
 * // test preload, once
 * installDomShims()
 */
export function installDomShims(): void {
  const runner = domRunner()
  if (runner === null) {
    throw new Error(
      'installDomShims() runs under jsdom or happy-dom only: no supported DOM global was found. ' +
        'Register one in your test preload first (a real browser needs no shims).',
    )
  }
  const win = window as Win
  const g = globalThis as Record<string, unknown>
  const both = (key: string, value: unknown): void => {
    define(win, key, value)
    if (g[key] === undefined) g[key] = (win as unknown as Record<string, unknown>)[key]
  }

  both('ResizeObserver', ResizeObserverShim)
  both('IntersectionObserver', IntersectionObserverShim)
  both('matchMedia', matchMediaShim)
  both('PointerEvent', makePointerEvent(win))
  define(win.HTMLElement.prototype, 'showPopover', mark(showPopover))
  define(win.HTMLElement.prototype, 'hidePopover', mark(hidePopover))
  define(win.HTMLElement.prototype, 'togglePopover', mark(togglePopover))

  // jsdom ships `window.scrollTo` as a "not implemented" stub that logs through the virtual console
  // (a `console.error` the isomorphic harness counts as a failure), so it is replaced once; happy-dom
  // ships a working one and keeps it.
  if (runner === 'jsdom' && !isMarked(win.scrollTo)) {
    const noop = mark(() => {})
    Object.defineProperty(win, 'scrollTo', { configurable: true, writable: true, value: noop })
  }
  define(
    win.Element.prototype,
    'scrollTo',
    mark(() => {}),
  )
  define(
    win.Element.prototype,
    'scrollIntoView',
    mark(() => {}),
  )
  if (runner === 'jsdom') bridgeAbortSignals(win)
  inspectOneLine(win)
}
