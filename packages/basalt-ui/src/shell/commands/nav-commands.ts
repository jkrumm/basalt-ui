/**
 * The nav as a command source: every `defineNav` destination is one palette row, and the first nine
 * top-level items (sections in order, then `pinned`) carry `Mod+1`..`Mod+9`. This is the one place
 * the order is read, so the chords, the palette and anything else that numbers the nav agree.
 */
import { flattenNavEntries } from '../../router/nav/resolve-active'
import type { Translate } from '../../core/messages/use-messages'
import type { ReadNavConfig, ReadNavItem } from '../../router/nav/types'
import { NAV_CHORD_COUNT } from './define-commands'
import { shell } from '../../core/messages/shell'

export type NavCommand = {
  readonly id: string
  readonly label: string
  /** `Mod+1`..`Mod+9`, for the first nine top-level items. */
  readonly chord: string | undefined
  readonly group: string
  readonly item: ReadNavItem
  /** The trails of the descendants that link where this item does: they find this row. */
  readonly keywords: readonly string[]
}

function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...keys].every((key) =>
    sameValue((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
  )
}

/**
 * The nav's destinations in `defineNav` order; a disabled item is left out. An item that links where
 * one above it does (same `to`, `params` and `search`) is that row, not a second one.
 */
export function navCommands(nav: ReadNavConfig, t: Translate<typeof shell>): NavCommand[] {
  let topLevel = 0
  const out: NavCommand[] = []
  const entries = flattenNavEntries(nav)
  // An item to the item above it whose row stands for it.
  const listedAs = new Map<ReadNavItem, ReadNavItem>()
  for (const { item, ancestors } of entries) {
    if (item.disabled === true) continue
    const above = ancestors.find((a) => a.disabled !== true && sameValue(a.link, item.link))
    if (above !== undefined) listedAs.set(item, above)
  }
  const trailOf = ({ item, ancestors }: (typeof entries)[number]): string =>
    [...ancestors, item].map((entry) => entry.label).join(' / ')
  const seen = new Map<string, number>()
  const aliases = new Map<ReadNavItem, string[]>()
  for (const entry of entries) {
    if (entry.item.disabled === true) continue
    const above = listedAs.get(entry.item)
    if (above !== undefined) {
      aliases.set(above, [...(aliases.get(above) ?? []), trailOf(entry)])
      continue
    }
    const trail = trailOf(entry)
    seen.set(trail, (seen.get(trail) ?? 0) + 1)
  }
  for (const entry of entries) {
    const { item, ancestors } = entry
    const isTop = ancestors.length === 0
    const position = isTop ? topLevel++ : -1
    if (item.disabled === true || listedAs.has(item)) continue
    const trail = trailOf(entry)
    // Two destinations of one label are told apart by their section.
    const named = (seen.get(trail) ?? 0) > 1 && entry.section !== undefined
    out.push({
      id: `nav.${item.id}`,
      label:
        named && entry.section !== undefined
          ? t('shell.goToIn', trail, entry.section)
          : t('shell.goTo', trail),
      chord: isTop && position < NAV_CHORD_COUNT ? `Mod+${position + 1}` : undefined,
      group: 'Navigate',
      item,
      keywords: aliases.get(item) ?? [],
    })
  }
  return out
}
