/**
 * A table's link to a chart's shared focus (`DataTable focus`). `DataTable` provides it; a data row
 * reads it, so `DataRow` stays one markup with or without a focus. A row maps to its focus item by
 * `getRowId` (or `{ focus, id }`), to the items it holds (`{ focus, holds }`) or to its series
 * (`{ focus, series }`), never by position, so a sort or a filter keeps the link.
 *
 * An item row registers with the focus store, which writes its `data-focused` and `data-dimmed`: a
 * hover renders no row and not the table. Only a series link reads the focus in render, so a table on
 * `{ focus, series }` renders on every focus move, the datum included.
 */
import { createContext, useContext } from 'react'
import type { FocusEvent, MouseEvent, PointerEvent, ReactElement, ReactNode } from 'react'
import { useFocusHandle } from '../../core/focus-handle'
import { releaseOf } from '../../core/focus-release'
import { scopeOf, storeOf } from '../../core/focus-store'
import {
  heldBy,
  heldItem,
  indexById,
  isIdLink,
  isItemsLink,
  isSeriesLink,
  markedRow,
} from '../../core/list-link'
import type { FocusLink, MarkedItem, SeriesLink } from '../../core/list-link'
import type { ListFocus, ListFocusItem } from '../../core/ports'
import type { RowProps } from '../core/keyboard'

/** What a row of a linked table reads: its item's props, the keyboard's entry and the clear. */
type RowLink = {
  /** The props of the row's item or series, or `undefined` when it stands for nothing. */
  item: (id: string, row: unknown) => ListFocusItem | undefined
  /** The table's own row focus moved onto the row. */
  enter: (id: string, row: unknown) => void
  clear: () => void
  /** The clear after the focus's grace, for a pointer leave: the pointer crossing to the next list keeps it. */
  release: (clear: () => void) => void
}

export type FocusedRowProps = RowProps & {
  'data-chart-mark'?: ''
  'data-dimmed'?: ''
  'data-focused'?: ''
  onPointerEnter?: () => void
  onPointerOver?: () => void
  onPointerDown?: () => void
}

type TableFocus<T, I> = ListFocus<T> | FocusLink<T, I>

const isLink = <T, I>(focus: TableFocus<T, I>): focus is FocusLink<T, I> => 'focus' in focus

/** A row per series: it emphasises its series and is marked while that series is. */
function seriesLink<T>(
  link: SeriesLink<T>,
  handle: { setSeries: (key: string | null) => void; seriesItem: (key: string) => ListFocusItem },
): RowLink {
  return {
    item: (_, row) => handle.seriesItem(link.series(row as T)),
    enter: (_, row) => handle.setSeries(link.series(row as T)),
    clear: () => handle.setSeries(null),
    release: releaseOf(link.focus),
  }
}

/** A row that stands for the item whose id is the row's: `ids` maps the row id to the item's index. */
function idLink(focus: ListFocus<unknown>, ids: ReadonlyMap<string, number>): RowLink {
  const store = storeOf(focus)
  const at = (id: string): readonly number[] => {
    const index = ids.get(id)
    return index === undefined ? [] : [index]
  }
  return {
    item: (id) => markedRow(store, at(id), true),
    enter: (id) => store.set(ids.get(id) ?? null),
    clear: () => store.set(null),
    release: store.release,
  }
}

/**
 * The link of a table's `focus`, or `undefined` without one. Only a series link subscribes (the rows
 * read the emphasised series in render); every other link leaves the table out of a hover.
 */
export function useRowLink<T, I>(
  focus: TableFocus<T, I> | undefined,
  getRowId: (row: T) => string,
): RowLink | undefined {
  const series = focus !== undefined && isLink(focus) && isSeriesLink(focus) ? focus : undefined
  const handle = useFocusHandle(series?.focus)
  if (focus === undefined) return undefined
  if (series !== undefined && handle !== undefined)
    return seriesLink(series as SeriesLink<T>, handle)
  if (!isLink(focus)) {
    const { items } = scopeOf(focus)
    return idLink(focus as ListFocus<unknown>, indexById(items, getRowId))
  }
  if (isIdLink(focus))
    return idLink(
      focus.focus as ListFocus<unknown>,
      indexById(scopeOf(focus.focus).items, focus.id),
    )
  if (!isItemsLink(focus)) return undefined
  const store = storeOf(focus.focus as ListFocus<unknown>)
  return {
    item: (_, row) => heldItem(focus, row as T),
    // `hold` of no index clears, so stepping onto a row that holds nothing clears the focus too.
    enter: (_, row) => store.hold(heldBy(focus, row as T), 'key'),
    clear: () => store.set(null),
    release: store.release,
  }
}

const RowFocusContext = createContext<RowLink | undefined>(undefined)

export function RowFocusProvider({
  link,
  children,
}: {
  link: RowLink | undefined
  children: ReactNode
}): ReactElement {
  if (link === undefined) return <>{children}</>
  return <RowFocusContext.Provider value={link}>{children}</RowFocusContext.Provider>
}

/** The row props with the focus item merged in; a row with no item, or no focus, is `base` as it is. */
export function useRowFocusProps(id: string, row: unknown, base: RowProps): FocusedRowProps {
  const link = useContext(RowFocusContext)
  const item = link?.item(id, row)
  if (link === undefined || item === undefined) return base
  const marked = item as MarkedItem
  return {
    ...base,
    ...(marked['data-chart-mark'] !== undefined && { 'data-chart-mark': '' as const }),
    // A series row is marked in render; an item row's attributes are the store's to write.
    ...(marked['data-dimmed'] !== undefined && { 'data-dimmed': '' as const }),
    ...(item['data-focused'] !== undefined && { 'data-focused': '' as const }),
    ref: (el) => {
      base.ref?.(el)
      item.ref(el)
    },
    onPointerEnter: item.onPointerEnter,
    // `pointerover` too: a chart's crosshair node can leave the DOM under the pointer, so no `pointerout`
    // names the arrival and React drops the row's `pointerenter` (its related target is still a React node).
    onPointerOver: item.onPointerEnter,
    onPointerDown: item.onPointerDown,
    ...(item.onClick !== undefined && {
      onClick: (event: MouseEvent<HTMLElement>) => {
        base.onClick?.(event)
        item.onClick?.(event)
      },
    }),
    onFocus: (event: FocusEvent<HTMLElement>) => {
      base.onFocus?.(event)
      // The row itself, or one of its cells in a grid (a cell is the stop there), focuses its item.
      const cell =
        event.target.parentElement === event.currentTarget &&
        event.target.getAttribute('data-slot') === 'table-cell'
      if (event.target === event.currentTarget || cell) link.enter(id, row)
    },
  }
}

/**
 * The body's pointer leave: a mouse leaving the rows releases the focus (it clears after a short
 * grace, so the pointer crossing to the next list keeps it), a tap's leave keeps it. A mouse
 * that moves from the rows into their card (the body's padding, or a row the fixed body clips) keeps it
 * too, and the card's own leave clears it, so the focus never outlives the card.
 */
export function useRowFocusLeave(): ((event: PointerEvent<Element>) => void) | undefined {
  const link = useContext(RowFocusContext)
  if (link === undefined) return undefined
  return (event) => {
    if (event.pointerType === 'touch') return
    const card = event.currentTarget.closest('[data-slot="card"]')
    const to = event.relatedTarget
    if (card === null || !(to instanceof Node) || !card.contains(to)) {
      link.release(link.clear)
      return
    }
    card.addEventListener('pointerleave', () => link.release(link.clear), { once: true })
  }
}

/** The table root's blur: focus leaving the table entirely clears the focus. */
export function clearOnBlur(
  link: RowLink | undefined,
): ((event: FocusEvent<Element>) => void) | undefined {
  if (link === undefined) return undefined
  return (event) => {
    const next = event.relatedTarget
    if (next instanceof Node && event.currentTarget.contains(next)) return
    link.clear()
  }
}
