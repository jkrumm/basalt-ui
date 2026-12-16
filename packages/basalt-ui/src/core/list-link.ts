/**
 * A kit list row that stands for a chart's focus, shared by `DataTable`, `BarList` and `RowList`.
 * A row joins in one of three ways, one `focus` prop each:
 *
 * - `{ focus, id }`: the same records, mapped by id (`id(item)` is the row's key), never by position;
 * - `{ focus, holds }`: items of another grain, every item `holds(row, item)` accepts;
 * - `{ focus, series }`: one series of the chart, by key.
 *
 * The store paints an item row (`data-focused`, `data-dimmed`) on the element it registers, so a hover
 * renders no row. One home, so every list marks, dims and points alike.
 */
import { scopeOf, storeOf } from './focus-store'
import type { FocusStore } from './focus-store'
import type { ListFocus, ListFocusItem } from './ports'

/** What a list row spreads beyond `ListFocusItem`: the kit dims a `data-dimmed` row (the store writes it). */
export type MarkedItem = ListFocusItem & { 'data-chart-mark'?: ''; 'data-dimmed'?: '' }

/** A row that stands for the focus item whose `id` is the row's key. */
export type IdLink<I> = {
  focus: ListFocus<I>
  /** The id of a focus item: the row whose key (a table's `getRowId`, a list item's `key ?? label`) it equals stands for it. */
  id: (item: I) => string
}

/** A row that holds every item `holds` accepts, never by position. */
export type ItemsLink<T, I> = {
  focus: ListFocus<I>
  holds: (row: T, item: I) => boolean
}

/** A row that stands for one series of the chart: `series` maps it to the series key. */
export type SeriesLink<T, I = unknown> = {
  focus: ListFocus<I>
  series: (row: T) => string
}

/** How a list's rows join a chart's focus. */
export type FocusLink<T, I> = IdLink<I> | ItemsLink<T, I> | SeriesLink<T, I>

export const isIdLink = <T, I>(link: FocusLink<T, I>): link is IdLink<I> => 'id' in link
export const isItemsLink = <T, I>(link: FocusLink<T, I>): link is ItemsLink<T, I> => 'holds' in link
export const isSeriesLink = <T, I>(link: FocusLink<T, I>): link is SeriesLink<T, I> =>
  'series' in link

/** The index of each focus item by its id, built once per items array and id function. */
const ids = new WeakMap<readonly unknown[], WeakMap<(item: never) => string, Map<string, number>>>()

export function indexById<I>(
  items: readonly I[],
  id: (item: I) => string,
): ReadonlyMap<string, number> {
  const byFn = ids.get(items) ?? new WeakMap()
  ids.set(items, byFn)
  const known = byFn.get(id as (item: never) => string)
  if (known !== undefined) return known
  const made = new Map<string, number>()
  items.forEach((item, i) => made.set(id(item), i))
  byFn.set(id as (item: never) => string, made)
  return made
}

/** The indexes of every focus item the row holds, in item order. */
export function heldBy<T, I>({ focus, holds }: ItemsLink<T, I>, row: T): number[] {
  const { items } = scopeOf(focus)
  return items.flatMap((item, i) => (holds(row, item) ? [i] : []))
}

/**
 * The props of a row that stands for `indexes` of the focus: pointing at it focuses them (`hold` for
 * several), the store marks it while any of them is focused and dims it while others are. A row that
 * stands for none dims with the rest, and pointing at it clears the focus. `pins`: a click on a row of
 * one item pins it, on a focus with `pinBy`.
 */
export function markedRow(store: FocusStore, indexes: readonly number[], pins = false): MarkedItem {
  const first = indexes[0]
  const clear = (): void => store.set(null)
  if (first === undefined)
    return {
      'data-chart-mark': '',
      ref: store.mark([]),
      onPointerEnter: clear,
      onPointerDown: clear,
    }
  const enter =
    indexes.length === 1
      ? (): void => store.point(first)
      : (): void => store.hold(indexes, 'pointer')
  return {
    'data-chart-mark': '',
    ref: store.mark(indexes),
    onPointerEnter: enter,
    onPointerDown: enter,
    ...(pins &&
      indexes.length === 1 &&
      store.options().pinBy !== undefined && {
        onClick: (event) => store.click(first, event),
      }),
  }
}

/** The props of a row that holds items of another grain (`{ focus, holds }`). */
export function heldItem<T, I>(link: ItemsLink<T, I>, row: T): MarkedItem {
  return markedRow(storeOf(link.focus), heldBy(link, row))
}

/** Whether any of `indexes` is focused now (none: whether nothing is). */
export function holdsFocus(store: FocusStore, indexes: readonly number[]): boolean {
  const { index, inSpan } = store.read()
  return indexes.length === 0 ? index === null : indexes.some((i) => inSpan.has(i))
}
