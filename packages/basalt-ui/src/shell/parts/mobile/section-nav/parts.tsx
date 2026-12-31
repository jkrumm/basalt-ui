/**
 * The small pieces the section bar and its tray draw: the More glyph the shell owns, a section's glyph with a
 * monogram fallback, and the count badge on an icon.
 */
import type { ReactElement } from 'react'
import { cn } from '../../../../core/cn'
import type { Format } from '../../../../core/format'
import { readOptionalLabel } from '../../../../core/label'
import type { IconComponent } from '../../../../core/ports'
import { CountBadge } from '../../../../ui/badge'
import { badgeTone, isLit } from '../../../core/badges'
import type { NavBadge } from '../../../core/types'
import { dotFill, dotWords, monogramOf, rowName, spokenCount } from '../../rail-text'
import { shell } from '../../../../core/messages/shell'
import type { Translate } from '../../../../core/messages/use-messages'

const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

/** Three dots: More. */
export function MoreGlyph({ className }: { className?: string }): ReactElement {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-6', className)} {...STROKE} aria-hidden="true">
      <circle cx="5.5" cy="12" r="1.25" />
      <circle cx="12" cy="12" r="1.25" />
      <circle cx="18.5" cy="12" r="1.25" />
    </svg>
  )
}

/** A magnifier at 24 px: the search entries of the phone nav. */
export function SearchGlyph({ className }: { className?: string }): ReactElement {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-6', className)} {...STROKE} aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </svg>
  )
}

/** A destination's icon at 24 px, or its first two letters as generated content when it has none. */
export function DestinationGlyph({
  icon,
  short,
}: {
  icon: IconComponent | undefined
  short: string
}): ReactElement {
  const Icon = icon
  if (Icon !== undefined) return <Icon className="size-6" aria-hidden="true" />
  return (
    <span
      aria-hidden="true"
      data-letter={monogramOf(short)}
      className="inline-flex size-6 items-center justify-center text-sm font-semibold before:content-[attr(data-letter)]"
    />
  )
}

/**
 * A lit badge on an icon's corner: the count when there is one, else a dot. A ring in `ringClass`
 * (the surface under the icon) cuts it off the glyph. The caller's positioned box reaches 8 px past
 * the icon on each side; the badge is placed from that edge. Over a `flat` glyph (dots on the middle
 * row) a count sits higher, so it covers none of it.
 */
export function IconBadge({
  badge,
  ringClass = 'ring-card',
  flat = false,
}: {
  badge: NavBadge | null
  ringClass?: string
  flat?: boolean | undefined
}): ReactElement | null {
  if (!isLit(badge)) return null
  const attention = badge.attention === true
  if (!('count' in badge)) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          'absolute end-1.5 -top-0.5 size-2.5 rounded-full ring-2',
          ringClass,
          dotFill(badgeTone(badge), 'bg-brand-fill'),
        )}
      />
    )
  }
  return (
    <CountBadge
      aria-hidden="true"
      count={badge.count}
      attention={attention}
      className={cn(
        // The border is transparent: it is what a forced-colors reader still sees of the badge.
        'absolute end-0 border border-transparent ring-2',
        flat ? '-top-2' : '-top-1.5',
        ringClass,
        // Every count here is filled, so the brand fill says nothing: attention takes the warn color,
        // as its dot does.
        attention ? 'bg-warn text-card' : 'bg-brand-fill text-on-brand',
      )}
    />
  )
}

/**
 * The accessible name of a slot with a lit badge: the count is spoken (a capped one as drawn first,
 * `99+ (1,200)`), a dot says its own words, else "new".
 */
export function badgedLabel(
  label: string,
  badge: NavBadge | null,
  text: Translate<typeof shell>,
  format: Format,
): string {
  if (!isLit(badge)) return label
  if ('count' in badge) {
    // The bar caps every count, one with words too: the name starts with what is drawn.
    const count = spokenCount(badge.count, format)
    const exact = format.number(badge.count)
    if (badge.text === undefined || count !== exact) {
      // The catalog keeps its own separator: the drawn form takes the place of its number. An app's
      // message with no number in it stays as it is.
      const message = text('shell.badgeCount', label, badge.count)
      const at = message.lastIndexOf(exact)
      const said =
        at < 0 ? message : message.slice(0, at) + count + message.slice(at + exact.length)
      const words = readOptionalLabel(badge.text, format.locale)
      return words === undefined ? said : `${said} ${words}`
    }
  }
  return 'dot' in badge && dotWords(badge, format.locale) === undefined
    ? text('shell.badgeNew', label)
    : rowName(label, badge, format)
}
