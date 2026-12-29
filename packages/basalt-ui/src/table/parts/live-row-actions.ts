/**
 * A table's row actions in the command palette and on their chords: while the table is mounted it
 * registers them in `core/live-actions.ts`, bound to the row the reader last focused or pressed in
 * this table. The "..." menu and the right-click menu draw the same `Action` list in `body.tsx`.
 *
 * A row element is tied to its record in memory (`useRowTag`), never through a DOM attribute: a
 * row id can be model text, and model text never reaches an attribute (`expectCatalog`).
 */
import { useCallback, useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { actionEnabled, actionReason } from '../../core/action'
import type { ActionRun } from '../../core/action-run'
import type { Action } from '../../core/action'
import { bindLiveActions, lastPageTarget, registerLiveActions } from '../../core/live-actions'
import type { TableModel } from '../use-data-table'

type RowTag = { readonly table: string; readonly record: unknown }

/** Each mounted data row's table and record, by its element. */
const TAGS = new WeakMap<Element, RefObject<RowTag>>()

/**
 * The ref a data row spreads: it ties the element to its table and record, then hands the element
 * to the keyboard's own ref. The record is the one of the last commit.
 */
export function useRowTag(
  table: string,
  record: unknown,
  inner: ((el: HTMLElement | null) => void) | undefined,
): (el: HTMLElement | null) => void {
  const tag = useRef<RowTag>({ table, record })
  useEffect(() => {
    tag.current = { table, record }
  })
  return useCallback(
    (el: HTMLElement | null) => {
      if (el !== null) TAGS.set(el, tag)
      inner?.(el)
    },
    [inner],
  )
}

/** The record of the row the reader last focused or pressed, when that row is one of `table`'s. */
function rowOf(table: string): unknown {
  const row = lastPageTarget()?.closest('[data-slot="table-row"]')
  const tag = row === null || row === undefined ? undefined : TAGS.get(row)?.current
  return tag?.table === table ? tag.record : undefined
}

/** What a registration shows; the handlers are read from the latest render at the moment they run. */
const shapeOf = (actions: readonly Action<unknown>[]): string =>
  JSON.stringify(
    actions.map((a) => [a.id, a.label, a.chord ?? '', a.destructive === true, a.href ?? null]),
  )

/** Registers the table's row actions for the palette and the chords; nothing without an actions column. */
export function useLiveRowActions<T>(model: TableModel<T>, run: ActionRun): void {
  const latest = useRef(model)
  const runner = useRef(run)
  useEffect(() => {
    latest.current = model
    runner.current = run
  })
  const shape = shapeOf(model.rowActions as readonly Action<unknown>[])
  const { id: table, label } = model
  useEffect(() => {
    const declared = latest.current.rowActions
    if (declared.length === 0) return undefined
    const now = (id: string): Action<T> | undefined =>
      latest.current.rowActions.find((action) => action.id === id)
    const actions = declared.map((action): Action<T> => ({
      id: action.id,
      label: action.label,
      icon: action.icon,
      chord: action.chord,
      destructive: action.destructive,
      toChat: action.toChat,
      note: (row) => now(action.id)?.note?.(row),
      enabled: (row) => {
        const current = now(action.id)
        if (current === undefined) return false
        return actionReason(current, row) ?? actionEnabled(current, row)
      },
      ...(action.href !== undefined
        ? { href: action.href }
        : {
            run: (row: T) => {
              const current = now(action.id)
              if (current !== undefined) runner.current(current, row)
            },
          }),
    }))
    return registerLiveActions(
      bindLiveActions<T>({
        source: `table:${table}`,
        group: label,
        actions,
        subject: () => rowOf(table) as T | undefined,
      }),
    )
  }, [shape, table, label])
}
