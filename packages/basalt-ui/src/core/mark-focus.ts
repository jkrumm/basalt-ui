/**
 * A small mark's share of the one focus seam (`useFocusScope` or `useChartFocus`): the strip is the
 * one tab stop whose arrows, Home and End walk the items, a pointer leaving lets go after the focus's
 * grace, and each item registers with the focus store, which paints it. The reading lives where the
 * page puts `focus.readout`, and the page renders `focus.live` once; a mark draws no tooltip.
 */
import { useSyncExternalStore } from 'react'
import type { FocusEvent, KeyboardEvent, PointerEvent } from 'react'
import { NO_STORE, scopeOf, storeOf } from './focus-store'
import type { FocusMarkProps } from './focus-store'
import type { ListFocus } from './ports'

export type MarkTargetProps = {
  tabIndex: 0
  role: 'group'
  'aria-roledescription': string
  /** What a selector finds a focus host by; the role description is translated. */
  'data-chart-role': ''
  onKeyDown: (event: KeyboardEvent<Element>) => void
  onBlur: (event: FocusEvent<Element>) => void
  onPointerLeave: (event: PointerEvent<Element>) => void
}

export function markTarget(focus: ListFocus<unknown>, role: string): MarkTargetProps {
  const store = storeOf(focus)
  return {
    tabIndex: 0,
    role: 'group',
    'aria-roledescription': role,
    'data-chart-role': '',
    onKeyDown: (event) => {
      const next = store.step(event.key)
      if (next === undefined) return
      if (next === null) {
        // Escape is the strip's only while it has a focus to let go: else the peek, the grid cell or
        // the pin's own listener hears it.
        const { index, pinned } = store.read()
        if (index === null || pinned !== null) return
      }
      event.preventDefault()
      event.stopPropagation()
      store.set(next)
    },
    onBlur: (event) => {
      const to = event.relatedTarget
      if (to instanceof Node && event.currentTarget.contains(to)) return
      store.set(null)
    },
    onPointerLeave: (event) => {
      if (event.pointerType !== 'touch') store.release(() => store.set(null))
    },
  }
}

/** Points the shared focus at an item from a pointer over a plot that has no element per item. */
export function pointMark(focus: ListFocus<unknown>, index: number | null): void {
  const store = storeOf(focus)
  if (index === null) store.set(null)
  else store.point(index)
}

/** What item `index` of a mark spreads, or nothing without a focus. */
export function markItem(
  focus: ListFocus<unknown> | undefined,
  index: number,
): FocusMarkProps | undefined {
  return focus === undefined ? undefined : scopeOf(focus).item(index)
}

/**
 * The items a held run focuses, in item order: two or more, or `null` (nothing, or one item, which
 * `useMarkIndex` reads). The array is the store's own reading, so it is stable between renders.
 */
export function useMarkSpan(focus: ListFocus<unknown> | undefined): readonly number[] | null {
  const store = focus === undefined ? NO_STORE : storeOf(focus)
  const indexes = useSyncExternalStore(
    store.subscribe,
    () => store.read().indexes,
    () => NO_SPAN,
  )
  return indexes.length > 1 ? indexes : null
}

const NO_SPAN: readonly number[] = []

/** The focused item, for a mark that writes its own reading: it alone renders on a focus move. */
export function useMarkIndex(focus: ListFocus<unknown> | undefined): number | null {
  const store = focus === undefined ? NO_STORE : storeOf(focus)
  return useSyncExternalStore(
    store.subscribe,
    () => store.read().index,
    () => null,
  )
}
