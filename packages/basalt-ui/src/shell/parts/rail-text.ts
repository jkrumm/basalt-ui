import type { Format } from '../../core/format'
import { readOptionalLabel } from '../../core/label'
import type { shell } from '../../core/messages/shell'
import type { Translate } from '../../core/messages/use-messages'
import { isLit } from '../core/badges'
import type { BadgeTone } from '../core/badges'
import type { NavBadge } from '../core/types'

/** The sidebar's toggle word: "Expand sidebar" folded, "Collapse sidebar" open. */
export function sidebarToggleName(text: Translate<typeof shell>, collapsed: boolean): string {
  return collapsed ? text('shell.expand') : text('shell.collapse')
}

/** A dot's fill: its tone's color, else the place's own `neutral`. */
export function dotFill(tone: BadgeTone, neutral: string): string {
  if (tone === 'bad') return 'bg-bad'
  return tone === 'warn' ? 'bg-warn' : neutral
}

/** A dot's own words at the locale; `undefined` for a count, an unlabelled dot or no badge. */
export function dotWords(badge: NavBadge | null, locale: string): string | undefined {
  if (badge === null || !('dot' in badge)) return undefined
  return readOptionalLabel(badge.label, locale)
}

/** The accessible name of a row: its label, plus a lit badge's count or the dot's own words. */
export function rowName(label: string, badge: NavBadge | null, format: Format): string {
  const said =
    isLit(badge) && 'count' in badge ? format.number(badge.count) : dotWords(badge, format.locale)
  return said === undefined ? label : `${label}, ${said}`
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
