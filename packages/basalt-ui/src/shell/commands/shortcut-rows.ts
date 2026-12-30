/**
 * The shortcut list as data: every runnable item with a chord that works where focus is now,
 * grouped. The overlay and its test read the same function. Its source is `useRunnable`,
 * the list the palette lists and binds, so a chord that fires is a chord listed.
 */
import type { Chord } from '../../core/chord'
import { listedFrom } from './area'
import type { PaletteItem } from './rank'

export type ShortcutRow = {
  readonly id: string
  readonly label: string
  readonly steps: readonly Chord[]
}
export type ShortcutGroup = { readonly name: string; readonly rows: readonly ShortcutRow[] }

type Source = Pick<PaletteItem, 'id' | 'label' | 'group' | 'steps' | 'area' | 'reach' | 'enabled'>

/**
 * The section an item sits under, in the palette and the shortcut list alike: its `group`, else
 * its `area`; `undefined` is the palette's loose run and the list's `General`.
 */
export function groupOf(item: Pick<PaletteItem, 'group' | 'area'>): string | undefined {
  return item.group ?? item.area
}

/**
 * Groups the sources that have a chord, are enabled and fire in `area` (global ones, the area's
 * own and those that reach their page). Groups and rows keep declaration order. A `listed: false` command is still here: the
 * palette hides it, the key works.
 */
export function shortcutGroups(
  sources: readonly Source[],
  area: string | undefined,
): ShortcutGroup[] {
  const groups = new Map<string, ShortcutRow[]>()
  for (const source of sources) {
    if (source.steps.length === 0) continue
    if (!listedFrom(source, area)) continue
    if (source.enabled?.() === false) continue
    const name = groupOf(source) ?? 'General'
    const rows = groups.get(name) ?? []
    rows.push({ id: source.id, label: source.label, steps: source.steps })
    groups.set(name, rows)
  }
  return [...groups].map(([name, rows]) => ({ name, rows }))
}
