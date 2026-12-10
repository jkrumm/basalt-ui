/**
 * The section column: the second nav column an item with `sections` opens beside the rail. Headless
 * like the projector: the column belongs to the item with sections that is active or on the active
 * item's path, and its groups are rail rows, so a column row paints, badges and lights like a rail row.
 */
import { toRailRow } from './projector'
import type { RailRow, RowContext } from './projector'
import type { NavState } from './nav-runtime'
import type { BadgeMap, CoreNavConfig, CoreNavItem } from './types'

export type ColumnGroup = {
  readonly id: string
  /** Empty draws no heading. */
  readonly label: string
  readonly rows: readonly RailRow[]
}

export type ColumnModel = {
  /** The id of the item that opens the column: the key of its footer. */
  readonly id: string
  /** The column's name: the item's label. */
  readonly label: string
  readonly groups: readonly ColumnGroup[]
}

function* itemsOf(items: ReadonlyArray<CoreNavItem>): Generator<CoreNavItem> {
  for (const item of items) {
    yield item
    if (item.children) yield* itemsOf(item.children)
  }
}

/** The item whose column shows: the active one or an ancestor of it, that carries `sections`. */
export function columnItem(nav: CoreNavConfig, state: NavState): CoreNavItem | undefined {
  const all = [...nav.sections.flatMap((section) => section.items), ...(nav.pinned ?? [])]
  for (const item of itemsOf(all)) {
    if (item.sections === undefined || item.sections.length === 0) continue
    if (item.id === state.activeId || state.ancestorIds.has(item.id)) return item
  }
  return undefined
}

/** The column the active state opens, or `undefined` when no item on its path has sections. */
export function projectColumn(input: {
  nav: CoreNavConfig
  state: NavState
  badges?: BadgeMap | undefined
}): ColumnModel | undefined {
  const item = columnItem(input.nav, input.state)
  if (item === undefined) return undefined
  const ctx: RowContext = { state: input.state, badges: input.badges }
  const sections = item.sections ?? []
  return {
    id: item.id,
    label: item.label,
    groups: sections.map((group) => ({
      id: group.id,
      // One group named as the column is would say the title twice.
      label: sections.length === 1 && group.label === item.label ? '' : group.label,
      rows: group.items.map((row) => toRailRow(row, 0, ctx)),
    })),
  }
}
