/**
 * Declared grouping as data (docs/v3/concepts/data-table.md section 3, Grouping): the body's row
 * set becomes a flat list of items, one group row per value in first-seen order followed by its
 * rows, a collapsed group without them. The list is what the body, the virtual window and the row
 * keyboard all read, so a group row has the same fixed height as a data row and `virtual` holds.
 * Client mode only; the rows keep the request's sort inside their group.
 */
import type { TableGroupHead } from '../contract'
import type { KindSpec } from '../core/kinds-spec'
import type { ModelRow as BodyRow } from '../use-data-table'
import type { TreeInfo } from './tree-row-model'

export type BodyItem<T> =
  | { type: 'row'; key: string; row: BodyRow<T>; tree?: TreeInfo }
  | {
      type: 'group'
      key: string
      /** The group's value as the column renders it, `''` for rows without one. */
      value: string
      /** The group's rows on this page, the ones the body draws under it. */
      rows: readonly BodyRow<T>[]
      /** Every row matching the request in the group (all pages): what its count, reduce and summary read. */
      members: readonly T[]
      collapsed: boolean
      /** Set on a head the page declared (`group.heads`): its count stands, loaded or not. */
      declared?: TableGroupHead
    }

const GROUP_PREFIX = 'group:'

/** The item key of a group row; never collides with a row id, which the virtual window keys by. */
export function groupKey(value: string): string {
  return `${GROUP_PREFIX}${value}`
}

function groupValue(v: unknown): string {
  if (Array.isArray(v)) return v.join(', ')
  return v === null || v === undefined ? '' : String(v)
}

/**
 * The body's items: rows as they are, or grouped by `by` with `collapsed` groups closed. `keyOf` is
 * the value a row groups under (a date column passes its day), the column's value by default.
 * With `startClosed`, `collapsed` holds the exceptions: a group is closed when it is not in it.
 * `heads` draws those groups in their order, with or without rows; a loaded row of no declared
 * group follows them. While the rows are narrowed the heads are set aside: a search reads loaded
 * rows only, so their counts would not be what it found.
 */
export function bodyItems<T>(
  rows: readonly BodyRow<T>[],
  by: KindSpec<T> | undefined,
  collapsed: readonly string[] | undefined,
  matched: readonly T[] = rows.map((row) => row.original),
  keyOf?: (row: T) => string,
  startClosed = false,
  narrowed = false,
  heads?: readonly TableGroupHead[],
): BodyItem<T>[] {
  if (by === undefined) return rows.map((row) => ({ type: 'row', key: row.id, row }))
  const valueOf = keyOf ?? ((row: T) => groupValue(by.value(row)))
  const members = new Map<string, T[]>()
  for (const original of matched) {
    const value = valueOf(original)
    const list = members.get(value)
    if (list === undefined) members.set(value, [original])
    else list.push(original)
  }
  const groups = new Map<string, BodyRow<T>[]>()
  for (const row of rows) {
    const value = valueOf(row.original)
    const page = groups.get(value)
    if (page === undefined) groups.set(value, [row])
    else page.push(row)
  }
  const declared = new Map(narrowed ? [] : heads?.map((head) => [head.value, head]))
  const order = new Set([...declared.keys(), ...groups.keys()])
  const flipped = new Set(collapsed ?? [])
  const items: BodyItem<T>[] = []
  for (const value of order) {
    const page = groups.get(value) ?? []
    const head = declared.get(value)
    // A search opens the closed-by-default groups, as it opens a nested row's path (treeItems).
    const shut = !(narrowed && startClosed) && flipped.has(value) !== startClosed
    items.push({
      type: 'group',
      key: groupKey(value),
      value,
      rows: page,
      members: members.get(value) ?? page.map((row) => row.original),
      collapsed: shut,
      ...(head !== undefined && { declared: head }),
    })
    if (!shut) for (const row of page) items.push({ type: 'row', key: row.id, row })
  }
  return items
}

/** `collapsed` with `value` flipped. */
export function toggled(collapsed: readonly string[] | undefined, value: string): string[] {
  const current = collapsed ?? []
  return current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
}
