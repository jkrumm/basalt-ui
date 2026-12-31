/**
 * The focus scope's store (reach-focus): the one focused item a chart, a table and its lists share,
 * held outside React. `useFocusScope` creates it in the page, which then renders nothing on a hover;
 * `useChartFocus(scope)` subscribes the one component that reads the focus (a card's readout, a
 * chart host) to it.
 *
 * A mark, a row or a list item joins by registering its element under the items it stands for
 * (`mark(indexes)`): the store writes `data-focused` and `data-dimmed` on the registered elements
 * itself. A move between two items rewrites the elements of those two; the first focus, and the
 * clear, rewrite every registered element. React never sets these two attributes on a registered
 * element, so the two writers never meet, and no row renders for a hover.
 *
 * The store is index-based and untyped in its items: `FocusScope<D>` carries the items' type, and
 * the handle `useChartFocus` builds reads the store through it.
 */
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
} from 'react'
import { RELEASE_MS } from './focus-release'
import { LIST_POPUP } from './list-popup'

export const FOCUS_STORE: unique symbol = Symbol.for('basalt.focusStore')

/** What the store reads of a focus's options: the grid width, the grouping and the pin's id. */
export type StoreOptions = {
  readonly columns?: number | undefined
  readonly group?: ((d: unknown) => string) | undefined
  readonly pinBy?: ((d: unknown) => string) | undefined
}

/**
 * `entered`: the focus came into its group from outside it, so the announcement names the group.
 * `span`: every index `hold` set, in item order, when it held more than one.
 */
type Held = { readonly index: number; readonly entered: boolean; readonly span?: readonly number[] }

/** The store's state: replaced, never changed, so a snapshot compares by identity. */
export type FocusState = {
  readonly held: Held | null
  /** The series a list row or the chart's legend emphasises across every x. */
  readonly series: string | null
  /** The pinned record's id (`pinBy`): it outlasts a new items array; while the items lack it nothing is pinned. */
  readonly pin: string | null
}

/** What the state means over one items array. */
export type FocusReading = {
  readonly index: number | null
  readonly pinned: number | null
  /** The focused indexes, in item order. */
  readonly indexes: readonly number[]
  readonly inSpan: ReadonlySet<number>
  readonly entered: boolean
}

/** What a pinning click reads of its event, so a control inside a marked row keeps its own click. */
export type FocusClick = {
  readonly target: EventTarget | null
  readonly currentTarget: EventTarget | null
}

/**
 * One registered element and the items it stands for (none: it dims with the rest). `shown` is what a
 * step scrolls into view: the element itself, or the box inside a wrapper that draws none.
 */
type Mark = {
  readonly element: Element
  readonly indexes: readonly number[]
  readonly shown: Element
}
/** One registered row of a group (`group`): marked while any item of its group is focused. */
type GroupRow = { readonly element: Element; readonly name: string }

/** The live regions mounted for one focus, first mounted first: only the first speaks. */
type LiveClaims = { ids: string[]; readonly listeners: Set<() => void> }

export type FocusStore = {
  readonly subscribe: (listener: () => void) => () => void
  readonly getState: () => FocusState
  /** The latest committed items: what an event acts on. */
  readonly items: () => readonly unknown[]
  readonly options: () => StoreOptions
  /** The state read over `items` (cached per state and items). */
  readonly read: (items?: readonly unknown[]) => FocusReading
  /** The page's render committed: new items repaint every mark. */
  readonly commit: (items: readonly unknown[], options: StoreOptions) => void
  readonly dispose: () => void
  readonly set: (next: number | null) => void
  readonly point: (next: number) => void
  /** Several items at once; `by` names a row's pointer or key, none a page's own call. */
  readonly hold: (indexes: readonly number[], by?: 'pointer' | 'key') => void
  readonly pin: (next: number | null) => void
  readonly click: (index: number, event: FocusClick | undefined) => void
  readonly setSeries: (key: string | null) => void
  /** What a chart host reports: a clear does not undo a row the pointer entered. Only `byKey` scrolls. */
  readonly fromChart: (next: number | null, byKey?: boolean) => void
  readonly step: (key: string) => number | null | undefined
  /** Clears after the grace, unless something sets the focus first (`core/focus-release`). */
  readonly release: (clear: () => void) => void
  /** A pinned Escape lets go unless an open overlay keeps the pin. */
  readonly dismiss: () => void
  /**
   * The ref of an element that stands for `indexes` (none: it dims with the rest). `shown` picks what a
   * step scrolls into view, for a wrapper that draws no box of its own.
   */
  readonly mark: (
    indexes: readonly number[],
    shown?: (element: Element) => Element | null,
  ) => (element: Element | null) => void
  readonly groupRow: (name: string) => (element: Element | null) => void
  readonly claims: LiveClaims
}

/** The items of a store with no data yet: one array, so a reading keeps its identity. */
const NO_ITEMS: readonly never[] = []
const NO_READING: FocusReading = {
  index: null,
  pinned: null,
  indexes: NO_ITEMS,
  inSpan: new Set(),
  entered: false,
}

/** What an Escape closes before it lets go of a pin. */
const OVERLAYS =
  '[data-slot="peek"],[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],dialog:modal'

/**
 * A control inside a marked row (a link, a checkbox, a menu) keeps its click to itself, and so does
 * a definition's panel: popups, though they sit in the row's DOM.
 */
const CONTROLS = `a[href],button,input,select,textarea,label,summary,[role="button"],[role="checkbox"],[role="menuitem"],[role="switch"],[role="menu"],[data-info-panel],${LIST_POPUP}`

function isOwnClick({ target, currentTarget }: FocusClick): boolean {
  if (!(target instanceof Element) || !(currentTarget instanceof Element)) return true
  if (!currentTarget.contains(target)) return false
  const control = target.closest(CONTROLS)
  return control === null || control === currentTarget || !currentTarget.contains(control)
}

function toggle(element: Element, name: string, on: boolean): void {
  if (on === element.hasAttribute(name)) return
  if (on) element.setAttribute(name, '')
  else element.removeAttribute(name)
}

/** The next index for a key, or `undefined` when the key is not ours. `null` clears. */
export function stepFocus(
  key: string,
  index: number | null,
  count: number,
  columns = 1,
): number | null | undefined {
  if (count === 0) return undefined
  const last = count - 1
  const clamp = (i: number): number => Math.min(last, Math.max(0, i))
  const grid = columns > 1
  const by = (delta: number, from: number): number => (index === null ? from : clamp(index + delta))
  switch (key) {
    case 'ArrowRight':
      return by(1, 0)
    case 'ArrowLeft':
      return by(-1, last)
    case 'ArrowDown':
      return by(grid ? columns : 1, 0)
    case 'ArrowUp':
      return by(grid ? -columns : -1, last)
    case 'Home':
      return 0
    case 'End':
      return last
    case 'Escape':
      return null
    default:
      return undefined
  }
}

/**
 * The index PageUp or PageDown moves to over contiguous groups, or `undefined` without a `group`.
 * PageDown goes to the next group's first item and stays put in the last group. PageUp goes to the
 * current group's first item, or to the previous group's first item from there. With no focus,
 * PageDown starts at the first item and PageUp at the last group's first item.
 */
export function stepGroup<D>(
  key: 'PageUp' | 'PageDown',
  index: number | null,
  items: readonly D[],
  group: ((d: D) => string) | undefined,
): number | undefined {
  if (group === undefined || items.length === 0) return undefined
  const starts = items.flatMap((d, i) =>
    i === 0 || group(d) !== group(items[i - 1] as D) ? [i] : [],
  )
  const last = starts.at(-1) as number
  if (index === null) return key === 'PageDown' ? 0 : last
  if (key === 'PageDown') return starts.find((s) => s > index) ?? index
  const own = starts.findLast((s) => s <= index) ?? 0
  if (index > own) return own
  return starts.findLast((s) => s < own) ?? own
}

// ---- Scrolling a focused mark into view ---------------------------------------------------

/** The nearest ancestor that scrolls its overflow on either axis, or `null`. */
function scrollRegionOf(node: Element): HTMLElement | null {
  if (typeof getComputedStyle === 'undefined') return null
  for (let at = node.parentElement; at !== null; at = at.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(at)
    const y = (overflowY === 'auto' || overflowY === 'scroll') && at.scrollHeight > at.clientHeight
    const x = (overflowX === 'auto' || overflowX === 'scroll') && at.scrollWidth > at.clientWidth
    if (x || y) return at
  }
  return null
}

/** The element holding the document's focus (a chart's tab stop, a list, a row), or `null` when none does. */
function focusHolder(): Element | null {
  if (typeof document === 'undefined') return null
  const at = document.activeElement
  return at === null || at === document.body || at === document.documentElement ? null : at
}

/** A node with a box: the phone card or the table row of the tier that is not showing has none. */
const isDrawn = (node: Element): boolean => node.getClientRects().length > 0

/**
 * Scrolls `node` into its own list's region by the least distance, and nothing else. A region the
 * pointer is in never moves: that is the page (the shell's scrollport) or the list itself, and
 * scrolling it would carry the chart or the row away from the pointer that set the focus.
 * `scrollIntoView` cannot be told to stop at one ancestor, so the region's offsets are set directly.
 */
function revealInOwnRegion(nodes: readonly Element[]): void {
  const held = focusHolder()
  const byRegion = new Map<HTMLElement, Element[]>()
  for (const node of nodes) {
    if (!isDrawn(node)) continue
    const region = scrollRegionOf(node)
    if (region === null || region.matches(':hover')) continue
    // The region holding the focused element (a chart at 390 sits in the page's) never moves for a node
    // outside that element: it would carry the chart out of view.
    if (held !== null && region.contains(held) && !held.contains(node)) continue
    byRegion.set(region, [...(byRegion.get(region) ?? []), node])
  }
  for (const [region, own] of byRegion) scrollRegionTo(region, own)
}

/**
 * Scrolls `region` by the least distance that shows `nodes` together, or, when they are taller than the
 * region, the first of them alone: a held run comes into view whole where it fits.
 */
export function scrollRegionTo(region: HTMLElement, nodes: readonly Element[]): void {
  const first = nodes[0]
  if (first === undefined) return
  const r = region.getBoundingClientRect()
  const boxes = nodes.map((n) => n.getBoundingClientRect())
  const top = Math.min(...boxes.map((b) => b.top))
  const bottom = Math.max(...boxes.map((b) => b.bottom))
  const left = Math.min(...boxes.map((b) => b.left))
  const right = Math.max(...boxes.map((b) => b.right))
  const fits = bottom - top <= r.height && right - left <= r.width
  const [t, b, l, rt] = fits
    ? [top, bottom, left, right]
    : [boxes[0]!.top, boxes[0]!.bottom, boxes[0]!.left, boxes[0]!.right]
  const dy = t < r.top ? t - r.top : b > r.bottom ? b - r.bottom : 0
  const dx = l < r.left ? l - r.left : rt > r.right ? rt - r.right : 0
  if (dy !== 0) region.scrollTop += dy
  if (dx !== 0) region.scrollLeft += dx
}

/** Brings `node` into view by the least scroll, at once: a list that glides under a pointer, or under reduced motion, is motion nobody asked for. */
function scrollNodeIntoView(node: Element | undefined): void {
  if (node === undefined || typeof node.scrollIntoView !== 'function') return
  node.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
}

const sameRun = (a: readonly number[] | undefined, b: readonly number[]): boolean =>
  a !== undefined && a.length === b.length && a.every((i, k) => i === b[k])

/** A store over `items`; the page's hook commits each render's items and options to it. */
export function createFocusStore(
  initial: readonly unknown[],
  initialOptions: StoreOptions,
): FocusStore {
  let items = initial
  let options = initialOptions
  let state: FocusState = { held: null, series: null, pin: null }
  const listeners = new Set<() => void>()
  // A list's pointer leave asks for a release: the clear waits for a grace window, and any focus set
  // in it (a row, the chart, a key) takes the wait over.
  let pending: ReturnType<typeof setTimeout> | null = null
  // The index a mark or row set by pointer entry, held against a chart's own clear.
  let pointed: number | null = null
  const marks = new Set<Mark>()
  const byIndex = new Map<number, Set<Mark>>()
  const groups = new Set<GroupRow>()
  const claims: LiveClaims = { ids: [], listeners: new Set() }

  // ---- Reading ----
  let cache: {
    state: FocusState
    items: readonly unknown[]
    pinBy: unknown
    reading: FocusReading
  } | null = null
  const read = (over: readonly unknown[] = items): FocusReading => {
    const { pinBy } = options
    if (cache !== null && cache.state === state && cache.items === over && cache.pinBy === pinBy)
      return cache.reading
    const { held, pin } = state
    const found = pin === null || pinBy === undefined ? -1 : over.findIndex((d) => pinBy(d) === pin)
    const pinned = found < 0 ? null : found
    // An index past the end (the items shrank) is no focus. A pin leads.
    const index = pinned ?? (held !== null && held.index < over.length ? held.index : null)
    const indexes =
      index === null
        ? NO_ITEMS
        : pinned === null
          ? (held?.span?.filter((i) => i < over.length) ?? [index])
          : [index]
    const reading: FocusReading =
      index === null
        ? NO_READING
        : { index, pinned, indexes, inSpan: new Set(indexes), entered: held?.entered === true }
    cache = { state, items: over, pinBy, reading }
    return reading
  }
  const groupAt = (i: number | null): string | undefined => {
    const d = i === null ? undefined : items[i]
    return options.group === undefined || d === undefined ? undefined : options.group(d)
  }

  // ---- Painting ----
  const paintMark = (mark: Mark, at: FocusReading): void => {
    const focused = mark.indexes.some((i) => at.inSpan.has(i))
    toggle(mark.element, 'data-focused', focused)
    toggle(mark.element, 'data-dimmed', at.index !== null && !focused)
  }
  const paintGroup = (row: GroupRow, at: FocusReading): void => {
    toggle(row.element, 'data-focused', at.index !== null && groupAt(at.index) === row.name)
  }
  const paintAll = (): void => {
    const at = read()
    for (const mark of marks) paintMark(mark, at)
    for (const row of groups) paintGroup(row, at)
  }
  // Only the marks of the items that changed, unless the focus came or went: then every mark dims or lights.
  const paint = (was: FocusReading, now: FocusReading): void => {
    if ((was.index === null) !== (now.index === null)) return paintAll()
    for (const i of new Set([...was.indexes, ...now.indexes])) {
      if (was.inSpan.has(i) === now.inSpan.has(i)) continue
      for (const mark of byIndex.get(i) ?? []) paintMark(mark, now)
    }
    if (groupAt(was.index) !== groupAt(now.index)) for (const row of groups) paintGroup(row, now)
  }

  // ---- State ----
  // While a dialog, a menu or a peek is open the key is its own, and the next one lets go.
  const dismiss = (): void => {
    if (document.querySelector(OVERLAYS) === null) unpin()
  }
  const onEscape = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    dismiss()
  }
  const update = (next: FocusState): void => {
    if (next === state) return
    const was = read()
    const pinWas = state.pin
    state = next
    paint(was, read())
    // Escape lets go wherever the document focus is: a mouse click on a row leaves it on the page.
    if (typeof document !== 'undefined' && (pinWas === null) !== (next.pin === null)) {
      // key-listener: Escape lets go of a held pin (a dismissal, deferring to an open overlay), no command
      if (next.pin !== null) document.addEventListener('keydown', onEscape)
      else document.removeEventListener('keydown', onEscape)
    }
    for (const listener of listeners) listener()
  }
  const setHeld = (held: Held | null): void => {
    if (held === state.held) return
    update({ ...state, held })
  }
  const cancel = (): void => {
    if (pending === null) return
    clearTimeout(pending)
    pending = null
  }

  // ---- Reveal ----
  const elementsAt = (i: number): Element[] => [...(byIndex.get(i) ?? [])].map((m) => m.shown)
  const groupRowOf = (name: string | undefined): Element | undefined => {
    if (name === undefined) return undefined
    for (const row of groups) if (row.name === name) return row.element
    return undefined
  }
  // Only a deliberate move scrolls: a key step, a key on a row, a pin's click. A pointer resting on a
  // chart or a row highlights and moves nothing (the steady guard). The one exception is a `RowList`
  // body the pointer is not in (`revealMarkedRows`): it shows the row or nobody sees the mark.
  // Every mark is drawn already, and focus changes no layout, so the step scrolls before it sets.
  // The focused marks come into view first, wherever they scroll. The joined row follows only inside the
  // scroll region it has to itself: when the chart and the row share a region (the page), scrolling it to
  // the row would carry the focused chart out of view (a 390 page puts the list under the chart).
  const reveal = (next: number): void => {
    const own = elementsAt(next)
    const holder = focusHolder()
    for (const node of own) {
      // A mark of the element holding the focus scrolls wherever it must; a list row beside it only in its own region.
      if (holder === null || holder.contains(node)) scrollNodeIntoView(node)
      else revealInOwnRegion([node])
    }
    const row = groupRowOf(groupAt(next))
    if (row === undefined) return
    const region = scrollRegionOf(row)
    if (region === null || own.some((node) => region.contains(node))) return
    if (holder !== null && region.contains(holder) && !holder.contains(row)) return
    scrollRegionTo(region, [row])
  }
  const revealInRegion = (...indexes: readonly number[]): void => {
    revealInOwnRegion(
      indexes.flatMap((next) => {
        const row = groupRowOf(groupAt(next))
        return [...elementsAt(next), ...(row === undefined ? [] : [row])]
      }),
    )
  }

  // ---- Actions ----
  // `scroll`: the focus came from a key or a host's own call, so the row it names comes into view in
  // the scroll region it sits in. A pointer's focus never scrolls, and a pointer's repeat of the
  // held index moves nothing; a key onto the held index still brings its row into view.
  const apply = (next: number | null, scroll: boolean): void => {
    if (next === null || next < 0 || next >= items.length) return setHeld(null)
    const was = state.held
    const from = was === null || was.index >= items.length ? null : was.index
    // The same index keeps the same state: an engine host reports its focus on every render.
    if (from === next && was?.span === undefined) {
      // A key onto the item a pointer already holds still brings its row into view.
      if (scroll) revealInRegion(next)
      return
    }
    if (scroll && next !== read().index) revealInRegion(next)
    setHeld({ index: next, entered: from === null || groupAt(from) !== groupAt(next) })
  }
  const isPinned = (): boolean => read().pinned !== null
  // While a record is pinned, pointers, keys, blurs and leaves move nothing.
  const move = (next: number | null, scroll: boolean): void => {
    cancel()
    if (isPinned()) return
    pointed = null
    apply(next, scroll)
  }
  const set = (next: number | null): void => move(next, true)
  const point = (next: number): void => {
    cancel()
    if (isPinned()) return
    pointed = next >= 0 ? next : null
    apply(next, false)
  }
  // Several items at once, as a pointer holds them: the first leads, and a chart's clear keeps them.
  // `by`: a row's pointer never scrolls, a row's key reveals whatever it holds, and a page's own call
  // (the handle's `hold`) reveals a run.
  const hold = (indexes: readonly number[], by?: 'pointer' | 'key'): void => {
    cancel()
    if (isPinned()) return
    const valid = [...new Set(indexes)]
      .filter((i) => Number.isInteger(i) && i >= 0 && i < items.length)
      .toSorted((a, b) => a - b)
    const first = valid[0]
    if (first === undefined) return set(null)
    if (valid.length === 1) {
      // `point` either way: a key's row holds against a chart's clear as a pointer's does.
      if (by === 'key' && first !== read().index) revealInRegion(first)
      return point(first)
    }
    const was = state.held
    pointed = first
    // A run reveals its rows together where they fit (its first row alone where they do not), before the hold; a run already held does not move.
    if (sameRun(was?.span, valid)) return
    if (by !== 'pointer') revealInRegion(...valid)
    const from = was === null || was.index >= items.length ? null : was.index
    setHeld({
      index: first,
      entered: from === null || groupAt(from) !== groupAt(first),
      span: valid,
    })
  }
  const unpin = (): void => {
    cancel()
    pointed = null
    update({ ...state, held: null, pin: null })
  }
  const pin = (next: number | null): void => {
    const { pinBy } = options
    if (pinBy === undefined) return
    const d = next === null ? undefined : items[next]
    if (next === null || d === undefined) return unpin()
    cancel()
    pointed = null
    update({ ...state, pin: pinBy(d), held: { index: next, entered: false } })
    // A click on one list brings the record into view in the others (a time grid, a long table).
    revealInRegion(next)
  }
  const click = (i: number, event: FocusClick | undefined): void => {
    if (event !== undefined && !isOwnClick(event)) return
    if (read().pinned !== i) return pin(i)
    // The second click lets go and keeps the item under the pointer focused.
    update({ ...state, pin: null })
  }
  const setSeries = (key: string | null): void => {
    cancel()
    if (key !== state.series) update({ ...state, series: key })
  }
  const fromChart = (next: number | null, byKey = false): void => {
    if (next === null && pointed !== null) return
    // An engine echoes its focused datum back on every definition it rebuilds: an echo of the focus
    // shown sets nothing. The span's own first item keeps the span.
    if (next !== null && next === read().index && state.held?.span !== undefined) return
    move(next, byKey)
  }
  const step = (key: string): number | null | undefined => {
    const { index, pinned } = read()
    const next =
      key === 'PageUp' || key === 'PageDown'
        ? stepGroup(key, index, items, options.group)
        : stepFocus(key, index, items.length, options.columns)
    if (next !== undefined && next !== null && next !== index && pinned === null) reveal(next)
    return next
  }
  const release = (clear: () => void): void => {
    cancel()
    pending = setTimeout(() => {
      pending = null
      clear()
    }, RELEASE_MS)
  }

  // ---- Registration ----
  // The closure holds its registration, because React detaches a ref by calling the function it attached.
  const mark = (
    indexes: readonly number[],
    shown?: (element: Element) => Element | null,
  ): ((element: Element | null) => void) => {
    let own: Mark | null = null
    return (element) => {
      if (own !== null) {
        marks.delete(own)
        for (const i of own.indexes) byIndex.get(i)?.delete(own)
      }
      own = element === null ? null : { element, indexes, shown: shown?.(element) ?? element }
      if (own === null) return
      marks.add(own)
      for (const i of indexes) byIndex.set(i, (byIndex.get(i) ?? new Set<Mark>()).add(own))
      paintMark(own, read())
    }
  }
  const groupRow = (name: string): ((element: Element | null) => void) => {
    let own: GroupRow | null = null
    return (element) => {
      if (own !== null) groups.delete(own)
      own = element === null ? null : { element, name }
      if (own === null) return
      groups.add(own)
      paintGroup(own, read())
    }
  }

  return {
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getState: () => state,
    items: () => items,
    options: () => options,
    read,
    commit: (nextItems, nextOptions) => {
      const moved = nextItems !== items || nextOptions.pinBy !== options.pinBy
      items = nextItems
      options = nextOptions
      if (moved) paintAll()
    },
    dispose: () => {
      cancel()
      if (typeof document !== 'undefined') document.removeEventListener('keydown', onEscape)
    },
    set,
    point,
    hold,
    pin,
    click,
    setSeries,
    fromChart,
    step,
    release,
    dismiss,
    mark,
    groupRow,
    claims,
  }
}

/**
 * What a mark spreads to join the focus: pointing focuses its item; the store writes `data-focused` and
 * `data-dimmed` on the element the ref registers. `onClick` pins, on a focus with `pinBy`.
 */
export type FocusMarkProps = {
  'data-chart-mark': ''
  ref: (element: Element | null) => void
  onPointerEnter: () => void
  onPointerDown: () => void
  onClick?: (event?: FocusClick) => void
}

/** What a hand-drawn container spreads to be the visualization's one tab stop. */
export type FocusTargetProps = {
  tabIndex: 0
  role: 'group'
  'aria-roledescription': string
  /** What a selector finds a focus host by; the role description is translated. */
  'data-chart-role': ''
  onKeyDown: (event: ReactKeyboardEvent<Element>) => void
  onBlur: () => void
  onPointerLeave: (event: ReactPointerEvent<Element>) => void
}

/** The props of the mark that stands for item `index`. */
export function markProps(store: FocusStore, index: number): FocusMarkProps {
  return {
    'data-chart-mark': '',
    ref: store.mark([index]),
    onPointerEnter: () => store.point(index),
    onPointerDown: () => store.point(index),
    ...(store.options().pinBy !== undefined && {
      onClick: (event?: FocusClick) => store.click(index, event),
    }),
  }
}

/** The container's props: its keys step the focus, a blur or a mouse leaving clears it. */
export function targetProps(store: FocusStore, role: string): FocusTargetProps {
  const clear = (): void => {
    store.set(null)
    store.setSeries(null)
  }
  return {
    tabIndex: 0,
    role: 'group',
    'aria-roledescription': role,
    'data-chart-role': '',
    onKeyDown: (event) => {
      const next = store.step(event.key)
      if (next === undefined) return
      event.preventDefault()
      // A held pin lets go on this Escape, unless an open overlay keeps it; the key stays prevented either way.
      if (event.key === 'Escape' && store.read().pinned !== null) return store.dismiss()
      store.set(next)
    },
    onBlur: clear,
    // The container clears, never a mark: crossing the gap between two marks keeps the last one.
    onPointerLeave: (event) => {
      // A tap ends in a leave: the tapped mark stays focused until the next tap or blur.
      if (event.pointerType !== 'touch') clear()
    },
  }
}

/**
 * The scope a page creates (`useFocusScope`): the store over one items array. A part takes it as
 * `focus`; an own part joins with `item(i)` on each mark (a table cell's render, a hand-drawn mark)
 * and `target` on their container, and the page renders `live` once. None of these subscribes.
 */
export type FocusScope<D> = {
  readonly items: readonly D[]
  readonly [FOCUS_STORE]: FocusStore
  readonly item: (index: number) => FocusMarkProps
  readonly target: FocusTargetProps
  readonly live: ReactElement
}

/** A focus a part takes: the page's scope, or a handle (`useChartFocus`) that carries one. */
export type FocusSource<D> = FocusScope<D> | { readonly scope: FocusScope<D> }

export function scopeOf<D>(source: FocusSource<D>): FocusScope<D> {
  return FOCUS_STORE in source ? source : source.scope
}

export const storeOf = (source: FocusSource<unknown>): FocusStore => scopeOf(source)[FOCUS_STORE]

const NO_STATE: FocusState = { held: null, series: null, pin: null }
const noop = (): void => undefined

/**
 * The inert store an absent focus subscribes to, so a part's hooks run the same with or without one. A
 * plain object, so a chart kind that never gets a focus carries no store.
 */
export const NO_STORE: FocusStore = {
  subscribe: () => noop,
  getState: () => NO_STATE,
  items: () => NO_ITEMS,
  options: () => ({}),
  read: () => NO_READING,
  commit: noop,
  dispose: noop,
  set: noop,
  point: noop,
  hold: noop,
  pin: noop,
  click: noop,
  setSeries: noop,
  fromChart: noop,
  step: () => undefined,
  release: (clear) => clear(),
  dismiss: noop,
  mark: () => noop,
  groupRow: () => noop,
  claims: { ids: [], listeners: new Set() },
}
