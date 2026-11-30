/**
 * The phone projection: nav declaration and active state to the groups the section bar paints, one
 * per section in declared order, then the pinned items under no heading. `mobile: false` hides an
 * item or a whole section; a hidden item hoists its visible children, so nothing hints it was there.
 * A disabled destination stays, rendered disabled. Headless: no React, no DOM, no class strings.
 *
 * Every row holds the declared item object in `item`, so a part keys anchor identity on it
 * (invariant 25) and a re-projection never remounts a link.
 */
import type { IconComponent } from '../../core/ports'
import type { NavState } from './nav-runtime'
import type { BadgeMap, CoreNavConfig, CoreNavItem, NavBadge } from './types'

/** The group id of the pinned items, which project after the sections under no heading. */
export const PINNED_GROUP_ID = '__pinned'

/** One destination row. `item` is the declared object itself (anchor identity keys on it). */
export type PhoneRow = {
  readonly id: string
  readonly item: CoreNavItem
  readonly label: string
  readonly icon: IconComponent | undefined
  /** The one active destination: the only row that carries `aria-current`. */
  readonly active: boolean
  /** Rendered disabled, never dropped. */
  readonly disabled: boolean
  readonly badge: NavBadge | null
  readonly children: readonly PhoneRow[]
}

/** Rows grouped under their source section; `label` is absent for the pinned group. */
export type PhoneGroup = {
  readonly id: string
  readonly label?: string
  readonly rows: readonly PhoneRow[]
}

export type PhoneProjectionInput = {
  nav: CoreNavConfig
  state: NavState
  badges?: BadgeMap
}

/** A row's children on the phone: its own, or its section column's items, which have no column there. */
const navChildren = (item: CoreNavItem): ReadonlyArray<CoreNavItem> =>
  item.children ?? item.sections?.flatMap((group) => group.items) ?? []

function toRows(items: ReadonlyArray<CoreNavItem>, input: PhoneProjectionInput): PhoneRow[] {
  return items.flatMap((item) => {
    const children = toRows(navChildren(item), input)
    if (item.mobile === false) return children
    return [
      {
        id: item.id,
        item,
        label: item.label,
        icon: item.icon,
        active: item.id === input.state.activeId,
        disabled: item.disabled === true,
        badge: input.badges?.[item.id] ?? null,
        children,
      },
    ]
  })
}

/** Every group with a destination the phone shows. */
export function phoneGroups(input: PhoneProjectionInput): readonly PhoneGroup[] {
  const sections: readonly PhoneGroup[] = input.nav.sections.map((section) => ({
    id: section.id,
    label: section.label,
    rows: section.mobile === false ? [] : toRows(section.items, input),
  }))
  const pinned: PhoneGroup = { id: PINNED_GROUP_ID, rows: toRows(input.nav.pinned ?? [], input) }
  return [...sections, pinned].filter((group) => group.rows.length > 0)
}
