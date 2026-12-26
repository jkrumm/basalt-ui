/**
 * What the section bar paints, from the projector's phone groups (`core/phone-groups.ts`).
 *
 * A nav that marks items `mobile: 'slot'` names its slots: those items, in declared order (sections,
 * then pinned), at most `BAR_SECTIONS`; everything else is behind More. Section headings stay the
 * rail's.
 *
 * A nav that marks none gets its SECTIONS as slots, in declared order, at most `BAR_SECTIONS`: each with the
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

/** Places in the bar: five in a 360 px one. More and the action each take one. */
export const BAR_PLACES = 5
/** Slots before More. */
export const BAR_SECTIONS = BAR_PLACES - 1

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

function below(item: CoreNavItem): readonly CoreNavItem[] {
  return [...(item.children ?? []), ...(item.sections ?? []).flatMap((group) => group.items)]
}

/** The labels of `items` and everything under them that the phone leaves out. */
function hiddenItems(items: readonly CoreNavItem[], hidden: boolean): string[] {
  return items.flatMap((item) => {
    const out = hidden || item.mobile === false
    return [...(out ? [item.label] : []), ...hiddenItems(below(item), out)]
  })
}

/** The destinations the phone leaves out (a `mobile: false` section or item): only the rail behind More draws it. */
export function phoneHiddenDestinations(nav: CoreNavConfig): string[] {
  return [
    ...nav.sections.flatMap((section) => hiddenItems(section.items, section.mobile === false)),
    ...hiddenItems(nav.pinned ?? [], false),
  ]
}

export type BarSection = {
  readonly id: string
  readonly label: string
  /** What the bar writes under the glyph: an item slot's `short`, else `label`. */
  readonly caption: string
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
  /** The label of every row no slot holds, children included. */
  readonly left: readonly string[]
}

/** An item as its own slot: a link, or a tray of the item and its children. */
function itemSlot(row: PhoneRow): BarSection {
  const all = flatten([row])
  return {
    id: row.id,
    label: row.label,
    caption: row.item.short ?? row.label,
    icon: row.icon ?? all.find((r) => r.icon !== undefined)?.icon,
    rows: [row],
    active: groupActive([row]),
    badge: groupBadge([row]),
    only: all.length === 1 && !row.disabled ? row : undefined,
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
  const all = groups.flatMap((group) => flatten(group.rows))
  const named = all.filter((row) => row.item.mobile === 'slot')
  if (named.length > 0) {
    picked.push(...named.slice(0, max).map(itemSlot))
    const slotted = new Set(picked.flatMap((slot) => flatten(slot.rows)))
    // Childless copies: a slotted child counts in its slot only, not again under its parent.
    rest.push(...all.filter((row) => !slotted.has(row)).map((row) => ({ ...row, children: [] })))
    return finish(input, groups, picked, rest)
  }
  const sectioned = groups.filter((group) => sections.some((s) => s.id === group.id))
  const lone = sectioned.length === 1 ? sectioned[0] : undefined
  for (const group of groups) {
    if (group === lone && group.rows.length > 1) {
      for (const row of group.rows) {
        if (picked.length >= max) {
          rest.push(row)
          continue
        }
        picked.push(itemSlot(row))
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
    // A section the app left unlabelled (a lazy label that reads empty, or a cast) takes its first destination's name.
    const label = mobile?.label || section.label || all[0]?.label || section.id
    picked.push({
      id: group.id,
      label,
      caption: label,
      icon: mobile?.icon ?? section.icon ?? all.find((row) => row.icon !== undefined)?.icon,
      rows: group.rows,
      active: groupActive(group.rows),
      badge: groupBadge(group.rows),
      only: all.length === 1 && all[0]?.disabled !== true ? all[0] : undefined,
    })
  }
  return finish(input, groups, picked, rest)
}

/** The slots plus what More sums: the rows no slot holds. */
function finish(
  input: PhoneProjectionInput,
  groups: ReturnType<typeof phoneGroups>,
  picked: readonly BarSection[],
  rest: readonly PhoneRow[],
): BarModel {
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
    left: flatten(rest).map((row) => row.label),
  }
}
