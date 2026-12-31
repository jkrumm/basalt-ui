import { countText } from '../../core/format'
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

const DOT: Record<Exclude<BadgeTone, 'neutral'>, string> = {
  good: 'bg-good',
  new: 'bg-brand',
  warn: 'bg-warn',
  bad: 'bg-bad',
}

/** A dot's fill: its tone's color, else the place's own `neutral`. */
export function dotFill(tone: BadgeTone, neutral: string): string {
  return tone === 'neutral' ? neutral : DOT[tone]
}

/** A dot's own words at the locale; `undefined` for a count, an unlabelled dot or no badge. */
export function dotWords(badge: NavBadge | null, locale: string): string | undefined {
  if (badge === null || !('dot' in badge)) return undefined
  return readOptionalLabel(badge.label, locale)
}

/** A count as a name says it: as drawn first (`99+`), the exact number in parentheses, where axe skips it. */
export function spokenCount(count: number, format: Format): string {
  const drawn = countText(count, format)
  const exact = format.number(count)
  return drawn === exact ? exact : `${drawn} (${exact})`
}

/** What a lit badge says after the row's name: its number and words, or a dot's own words. */
function badgeWords(badge: NavBadge | null, format: Format): string | undefined {
  if (!isLit(badge)) return undefined
  if ('dot' in badge) return dotWords(badge, format.locale)
  if ('live' in badge) {
    const words = readOptionalLabel(badge.label, format.locale)
    return words === undefined ? format.number(badge.live) : `${format.number(badge.live)} ${words}`
  }
  const words = readOptionalLabel(badge.text, format.locale)
  if (!('count' in badge)) return words
  if (words !== undefined) return `${format.number(badge.count)} ${words}`
  return spokenCount(badge.count, format)
}

/** The accessible name of a row: its label, plus what a lit badge says. */
export function rowName(label: string, badge: NavBadge | null, format: Format): string {
  const said = badgeWords(badge, format)
  return said === undefined ? label : `${label}, ${said}`
}

/** What a row's tip says under its name: the item's description and its own chord. */
export function tipFacts(item: { readonly description?: string; readonly chord?: string }): {
  description?: string
  shortcut?: string
} {
  return {
    ...(item.description !== undefined && { description: item.description }),
    ...(item.chord !== undefined && { shortcut: item.chord }),
  }
}

/** Whether a row has more to say than its name, so it takes a tip at any width. */
export function hasTipFacts(item: Parameters<typeof tipFacts>[0]): boolean {
  return Object.keys(tipFacts(item)).length > 0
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
