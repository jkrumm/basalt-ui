import { useSyncExternalStore } from 'react'
import { useFocusHandle } from '../core/focus-handle'
import { releaseOf } from '../core/focus-release'
import { NO_STORE, scopeOf, storeOf } from '../core/focus-seam'
import { scrollRegionTo } from '../core/focus-store'
import type { FocusStore } from '../core/focus-store'
import {
  heldBy,
  heldItem,
  holdsFocus,
  indexById,
  isIdLink,
  isItemsLink,
  isSeriesLink,
  markedRow,
} from '../core/list-link'
import { isMenuKey } from '../core/menu-key'
import type { FocusLink, IdLink, ItemsLink, MarkedItem, SeriesLink } from '../core/list-link'
import type { FocusEvent, KeyboardEvent, LiHTMLAttributes, PointerEvent } from 'react'

/**
 * A list whose rows join a chart's focus (`{ focus, id }`, `{ focus, holds }`, `{ focus, series }`):
 * the props of each row, what entering a row does and the clear.
 */
export type RowsLink = {
  /** Every row's props in row order; the store paints an item row, a series row is marked in render. */
  items: readonly MarkedItem[]
  /**
   * Whether row `i` still stands for the focus: its items are focused, or it holds none and nothing is
   * focused. A pointer elsewhere, or a focus set by the chart, silences the row the keys stepped to.
   */
  stands: (row: number) => boolean
  enter: (row: number) => void
  clear: () => void
  /** Clears after the focus's grace, for a pointer leave: the pointer crossing to the next list keeps it. */
  release?: (clear: () => void) => void
  /** The store whose changes `stands` reads. */
  store: FocusStore
}

/** The link of a list's `{ focus, id }`: a row stands for the item whose id is the row's key. */
export function idRows<T, I>(
  link: IdLink<I>,
  rows: readonly T[],
  keyOf: (row: T) => string,
): RowsLink {
  const store = storeOf(link.focus)
  const ids = indexById(scopeOf(link.focus).items, link.id)
  const at = (i: number): readonly number[] => {
    const row = rows[i]
    const index = row === undefined ? undefined : ids.get(keyOf(row))
    return index === undefined ? [] : [index]
  }
  return {
    items: rows.map((_, i) => markedRow(store, at(i), true)),
    stands: (i) => rows[i] !== undefined && holdsFocus(store, at(i)),
    enter: (i) => store.set(at(i)[0] ?? null),
    clear: () => store.set(null),
    release: store.release,
    store,
  }
}

/** The link of a list's `{ focus, holds }`: a row holds every item `holds` accepts. */
export function itemsRows<T, I>(link: ItemsLink<T, I>, rows: readonly T[]): RowsLink {
  const store = storeOf(link.focus)
  return {
    items: rows.map((row) => heldItem(link, row)),
    stands: (i) => {
      const row = rows[i]
      return row !== undefined && holdsFocus(store, heldBy(link, row))
    },
    // `hold` of no index clears, so stepping onto a row that holds nothing clears the focus too.
    enter: (i) => {
      const row = rows[i]
      store.hold(row === undefined ? [] : heldBy(link, row), 'key')
    },
    clear: () => store.set(null),
    release: store.release,
    store,
  }
}

/** What a series list reads of the focus: the handle's series props, subscribed in the list. */
type SeriesHandle = {
  readonly setSeries: (key: string | null) => void
  readonly seriesItem: (key: string) => MarkedItem
}

/**
 * The link of a list's `{ focus, series }`: a row emphasises its series; while a series a row stands for
 * is emphasised (from a row, the legend or a table), that row is marked and the others dim.
 */
export function seriesRows<T>(
  link: SeriesLink<T>,
  rows: readonly T[],
  handle: SeriesHandle,
): RowsLink {
  const own = rows.map((row) => handle.seriesItem(link.series(row)))
  const lit = own.some((item) => item['data-focused'] !== undefined)
  const items = own.map((item) => ({
    ...item,
    'data-chart-mark': '' as const,
    ...(lit && item['data-focused'] === undefined && { 'data-dimmed': '' as const }),
  }))
  return {
    items,
    stands: (i) => items[i]?.['data-focused'] !== undefined,
    enter: (i) => {
      const row = rows[i]
      handle.setSeries(row === undefined ? null : link.series(row))
    },
    clear: () => handle.setSeries(null),
    release: releaseOf(link.focus),
    store: storeOf(link.focus),
  }
}

/**
 * The link of a list's `focus`, or `undefined` without one. Only a series link reads the focus in
 * render, so a list on `{ focus, series }` renders on every focus move, the datum included.
 */
export function useRowsLink<T, I>(
  focus: FocusLink<T, I> | undefined,
  rows: readonly T[],
  keyOf: (row: T) => string,
): RowsLink | undefined {
  const series = focus !== undefined && isSeriesLink(focus) ? focus : undefined
  const handle = useFocusHandle(series?.focus)
  if (focus === undefined) return undefined
  if (series !== undefined && handle !== undefined)
    return seriesRows(series as SeriesLink<T>, rows, handle as SeriesHandle)
  if (isIdLink(focus)) return idRows(focus, rows, keyOf)
  return isItemsLink(focus) ? itemsRows(focus, rows) : undefined
}

/** Whether row `at` still stands for the focus, read from the store so the list renders when it changes. */
export function useStands(link: RowsLink | undefined, at: number | null): boolean {
  const store = link?.store ?? NO_STORE
  return useSyncExternalStore(
    store.subscribe,
    () => link !== undefined && at !== null && link.stands(at),
    () => false,
  )
}

/**
 * A row's share of a chart's focus at item `i`, for a part that maps its rows to items itself (a chain
 * node by its id): the store paints the row, pointing at it focuses the item, and a focus on it does too.
 */
export function rowFocus(
  store: FocusStore,
  i: number,
): LiHTMLAttributes<HTMLLIElement> & { ref: (element: Element | null) => void } {
  const item = markedRow(store, [i], true)
  return {
    'data-chart-mark': '',
    ref: item.ref,
    onPointerEnter: item.onPointerEnter,
    onPointerOver: item.onPointerEnter,
    onPointerDown: item.onPointerDown,
    ...(item.onClick !== undefined && { onClick: item.onClick }),
    onFocus: () => store.set(i),
  } as LiHTMLAttributes<HTMLLIElement> & { ref: (element: Element | null) => void }
}

/** The list's own keys, when it is one tab stop that steps the shared focus in item order. */
export function listFocus(store: FocusStore): {
  tabIndex: 0
  onKeyDown: (event: KeyboardEvent<HTMLUListElement>) => void
  onBlur: (event: FocusEvent<HTMLUListElement>) => void
  onPointerLeave: (event: PointerEvent<HTMLUListElement>) => void
} {
  return {
    tabIndex: 0,
    onKeyDown: (event) => {
      if (event.target !== event.currentTarget) return
      const next = store.step(event.key)
      if (next === undefined) return
      event.preventDefault()
      store.set(next)
    },
    onBlur: (event) => {
      const to = event.relatedTarget
      if (to instanceof Node && event.currentTarget.contains(to)) return
      store.set(null)
    },
    // The shared focus releases after a grace: the pointer crossing to the next list keeps it.
    onPointerLeave: (event) => {
      if (event.pointerType !== 'touch') store.release(() => store.set(null))
    },
  }
}

/** The row a key moves a list's own cursor to (`null` clears, `undefined` is not ours). */
export function stepRow(key: string, at: number | null, count: number): number | null | undefined {
  if (count === 0) return undefined
  const last = count - 1
  const by = (delta: number, from: number): number =>
    at === null ? from : Math.min(last, Math.max(0, at + delta))
  switch (key) {
    case 'ArrowDown':
    case 'ArrowRight':
      return by(1, 0)
    case 'ArrowUp':
    case 'ArrowLeft':
      return by(-1, last)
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

/** A linked row's share of its list's link: its props, and its own focus entering it (`enter`). */
export function linkedRow(
  link: RowsLink,
  i: number,
  enter: (row: number) => void,
): LiHTMLAttributes<HTMLLIElement> & { ref: (element: Element | null) => void } {
  const item = link.items[i] as MarkedItem
  return {
    ref: item.ref,
    onPointerEnter: item.onPointerEnter,
    // `pointerover` too: a chart's crosshair node can leave the DOM under the pointer, so no `pointerout`
    // names the arrival and React drops the row's `pointerenter` (its related target is still a React node).
    onPointerOver: item.onPointerEnter,
    onPointerDown: item.onPointerDown,
    // Only an id row of a focus with `pinBy` carries a click: it pins the record the row stands for.
    ...(item.onClick !== undefined && { onClick: item.onClick }),
    // A link or a button row takes focus itself: entering it is the row's step.
    onFocus: (event) => {
      if (event.target !== event.currentTarget) enter(i)
    },
    ...(item['data-chart-mark'] !== undefined && { 'data-chart-mark': '' }),
    ...(item['data-dimmed'] !== undefined && { 'data-dimmed': '' }),
    ...(item['data-focused'] !== undefined && { 'data-focused': '' }),
  } as LiHTMLAttributes<HTMLLIElement> & { ref: (element: Element | null) => void }
}

/**
 * The menu key on a list that is one tab stop belongs to the row its cursor is on: the key is sent
 * on to that row, where the row's menu answers it.
 */
function forwardMenuKey(event: KeyboardEvent<HTMLUListElement>, at: number | null): boolean {
  if (!isMenuKey(event) || at === null) return false
  // By place, never by the focus's mark: rows of one series are all marked, and the key is the
  // cursor row's. Only a row with a menu takes it; with any other the browser's menu opens.
  const row = event.currentTarget.querySelectorAll(':scope > li')[at]
  if (row?.hasAttribute('data-context-trigger') !== true) return false
  event.preventDefault()
  const { key, shiftKey } = event
  row.dispatchEvent(new globalThis.KeyboardEvent('keydown', { key, shiftKey, bubbles: true }))
  return true
}

/** Scrolls the list's own body to the first marked row when no marked row is wholly in it. */
function revealMarked(list: HTMLElement): void {
  const body = list.closest<HTMLElement>('[data-slot="list-scroll"]')
  // Under the pointer the list holds still: its own rows set the focus, and would slide away.
  if (body === null || body.matches(':hover')) return
  const port = body.getBoundingClientRect()
  const rows = [...list.querySelectorAll(':scope > li[data-focused]')]
  const inSight = rows.some((row) => {
    const box = row.getBoundingClientRect()
    return box.top >= port.top && box.bottom <= port.bottom
  })
  if (!inSight) scrollRegionTo(body, rows.slice(0, 1))
}

/**
 * The ref of a linked list's `<ul>`: whenever the focus marks its rows, a chart's pointer included,
 * the list's body scrolls to one. It watches the mark itself, so it covers every kind of link.
 */
export function revealMarkedRows(list: HTMLElement | null): (() => void) | undefined {
  if (list === null) return undefined
  const observer = new MutationObserver(() => revealMarked(list))
  observer.observe(list, { subtree: true, attributes: true, attributeFilter: ['data-focused'] })
  return () => observer.disconnect()
}

/**
 * The list's own keys over a linked list: one tab stop whose arrows, Home and End step a row cursor
 * of its own (the chart's items are another grain) and enter that row; Escape, a blur out and a
 * mouse leaving clear.
 */
export function linkedList(
  link: RowsLink,
  at: number | null,
  setAt: (row: number | null) => void,
): {
  tabIndex: 0
  onKeyDown: (event: KeyboardEvent<HTMLUListElement>) => void
  onBlur: (event: FocusEvent<HTMLUListElement>) => void
  onPointerLeave: (event: PointerEvent<HTMLUListElement>) => void
} {
  const clear = (): void => {
    setAt(null)
    link.clear()
  }
  return {
    tabIndex: 0,
    onKeyDown: (event) => {
      if (event.target !== event.currentTarget || forwardMenuKey(event, at)) return
      const next = stepRow(event.key, at, link.items.length)
      if (next === undefined) return
      event.preventDefault()
      if (next === null) return clear()
      setAt(next)
      link.enter(next)
    },
    onBlur: (event) => {
      const to = event.relatedTarget
      if (to instanceof Node && event.currentTarget.contains(to)) return
      // The cursor row's menu takes focus into its popup; the cursor stays for when it comes back.
      if (event.currentTarget.querySelector(':scope > li[data-open]') !== null) return
      clear()
    },
    onPointerLeave: (event) => {
      if (event.pointerType === 'touch') return
      setAt(null)
      if (link.release === undefined) link.clear()
      else link.release(link.clear)
    },
  }
}
