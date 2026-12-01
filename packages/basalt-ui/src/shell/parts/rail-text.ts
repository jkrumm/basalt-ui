import type { Format } from '../../core/format'
import type { shell } from '../../core/messages/shell'
import type { Translate } from '../../core/messages/use-messages'

/** The sidebar's toggle word: "Expand sidebar" folded, "Collapse sidebar" open. */
export function sidebarToggleName(text: Translate<typeof shell>, collapsed: boolean): string {
  return collapsed ? text('shell.expand') : text('shell.collapse')
}

/** The accessible name of a row: its label, plus the count when it carries one. */
export function rowName(label: string, count: number | undefined, format: Format): string {
  return count === undefined ? label : `${label}, ${format.number(count)}`
}

/** The first two graphemes of a name: the icon an icon-less item falls back to, so `Orders` and `Overview` differ. */
const segmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : undefined

export function monogramOf(name: string): string {
  const graphemes = segmenter
    ? Array.from(segmenter.segment(name), (part) => part.segment)
    : [...name]
  return graphemes.slice(0, 2).join('').toUpperCase() || '?'
}
