/**
 * The check `AppShell` makes on the items' own chords. Pure, no React.
 */
import { chordId, parseChordSequence, SHELL_CHORDS, sequenceId } from '../../core/chord'
import type { AnyNavConfig, AnyNavItem } from '../../router/nav/types'

function itemsBelow(item: AnyNavItem): readonly AnyNavItem[] {
  return [
    item,
    ...(item.children ?? []).flatMap(itemsBelow),
    ...(item.sections ?? []).flatMap((group) => group.items.flatMap(itemsBelow)),
  ]
}

/**
 * Throws on a chord that does not parse, that starts with a key of the shell (`Mod+K`, `Mod+B`,
 * `?`, the record steps `j` and `k`) or that two items share or begin with one another.
 */
export function checkNavChords(nav: AnyNavConfig): void {
  const reserved = new Set(
    [...SHELL_CHORDS, 'j', 'k'].flatMap((chord) => parseChordSequence(chord).map(chordId)),
  )
  const taken: { id: string; steps: string }[] = []
  const items = [...nav.sections.flatMap((section) => section.items), ...(nav.pinned ?? [])]
  for (const { id, chord } of items.flatMap(itemsBelow)) {
    if (chord === undefined) continue
    const steps = parseChordSequence(chord)
    if (reserved.has(sequenceId(steps.slice(0, 1)))) {
      throw new Error(`[basalt] nav: "${id}" takes ${chord}, which the shell reserves`)
    }
    const own = sequenceId(steps)
    const other = taken.find(
      (entry) => `${entry.steps} `.startsWith(`${own} `) || `${own} `.startsWith(`${entry.steps} `),
    )
    if (other !== undefined) {
      throw new Error(`[basalt] nav: "${other.id}" and "${id}" share the chord ${chord}`)
    }
    taken.push({ id, steps: own })
  }
}
