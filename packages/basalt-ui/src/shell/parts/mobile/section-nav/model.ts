/**
 * What the section bar paints, from the projector's phone groups (`core/phone-groups.ts`).
 *
 * The bar's slots are the nav's SECTIONS in declared order, at most `BAR_SECTIONS`: each with the
 * section's icon (else its first destination's), the summed badge of its items (a dot when only dots
 * are lit), and its rows. A section of one destination is that destination. Everything else, the
 * workspace, the favorites and the account included, is behind More, which reveals the rail. More
 * is drawn only when that rail holds something the bar does not (see `drawer.tsx`).
 *
 * One section alone has no use for a slot that names it: its pages are the slots instead (a page with
 * children opens them as its tray), so a two-page app is two slots and More, not "Main" and More.
 */
import type { IconComponent } from '../../../../core/ports'
import { rollupBadges } from '../../../core/badges'
import { phoneGroups } from '../../../core/phone-groups'
import type { PhoneProjectionInput, PhoneRow } from '../../../core/phone-groups'
import type { CoreNavConfig, CoreNavItem, CoreNavSection, NavBadge } from '../../../core/types'

/** Section slots before More: five in a 360 px bar. */
export const BAR_SECTIONS = 4

function flatten(rows: readonly PhoneRow[], out: PhoneRow[] = []): PhoneRow[] {
  for (const row of rows) {
    out.push(row)
    flatten(row.children, out)
  }
  return out
}

export const groupBadge = (rows: readonly PhoneRow[]): NavBadge | null =>
  rollupBadges(flatten(rows).map((row) => row.badge))

export const groupActive = (rows: readonly PhoneRow[]): boolean =>
  flatten(rows).some((row) => row.active)

function itemsHidePhone(items: readonly CoreNavItem[]): boolean {
  return items.some(
    (item) =>
      item.mobile === false ||
      itemsHidePhone(item.children ?? []) ||
      (item.sections ?? []).some((group) => itemsHidePhone(group.items)),
  )
}

/** A destination the phone leaves out (a `mobile: false` section or item): only the rail behind More draws it. */
export function phoneHidesDestinations(nav: CoreNavConfig): boolean {
  return (
    nav.sections.some((section) => section.mobile === false || itemsHidePhone(section.items)) ||
    itemsHidePhone(nav.pinned ?? [])
  )
}

export type BarSection = {
  readonly id: string
  readonly label: string
  readonly icon: IconComponent | undefined
  readonly rows: readonly PhoneRow[]
  readonly active: boolean
  readonly badge: NavBadge | null
  /** The one destination of a one-item section: the slot navigates instead of opening a list. */
  readonly only: PhoneRow | undefined
}

export type BarModel = {
  readonly sections: readonly BarSection[]
  /** What only the rail behind More reaches: its rows' badge, active state and count. */
  readonly more: {
    readonly badge: NavBadge | null
    readonly active: boolean
    readonly rows: number
  }
}

export function barModel(
  input: PhoneProjectionInput,
  sections: readonly CoreNavSection[],
  max = BAR_SECTIONS,
): BarModel {
  const picked: BarSection[] = []
  const rest: PhoneRow[] = []
  const groups = phoneGroups(input)
  const sectioned = groups.filter((group) => sections.some((s) => s.id === group.id))
  const lone = sectioned.length === 1 ? sectioned[0] : undefined
  for (const group of groups) {
    if (group === lone && group.rows.length > 1) {
      for (const row of group.rows) {
        if (picked.length >= max) {
          rest.push(row)
          continue
        }
        const all = flatten([row])
        picked.push({
          id: row.id,
          label: row.label,
          icon: row.icon ?? all.find((r) => r.icon !== undefined)?.icon,
          rows: [row],
          active: groupActive([row]),
          badge: groupBadge([row]),
          only: all.length === 1 && !row.disabled ? row : undefined,
        })
      }
      continue
    }
    const section = sections.find((candidate) => candidate.id === group.id)
    if (picked.length >= max || section === undefined) {
      rest.push(...group.rows)
      continue
    }
    const all = flatten(group.rows)
    const mobile = section.mobile === false ? undefined : section.mobile
    picked.push({
      id: group.id,
      label: mobile?.label ?? section.label,
      icon: mobile?.icon ?? section.icon ?? all.find((row) => row.icon !== undefined)?.icon,
      rows: group.rows,
      active: groupActive(group.rows),
      badge: groupBadge(group.rows),
      only: all.length === 1 && all[0]?.disabled !== true ? all[0] : undefined,
    })
  }
  // The open page is a destination the phone hides (`mobile: false`): no slot can light, More does.
  const hiddenActive =
    input.state.activeId !== undefined && !groups.some((group) => groupActive(group.rows))
  return {
    sections: picked,
    more: {
      badge: groupBadge(rest),
      active: groupActive(rest) || hiddenActive,
      rows: rest.length,
    },
  }
}
