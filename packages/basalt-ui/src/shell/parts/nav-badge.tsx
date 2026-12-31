/**
 * A lit badge as the rail, the top layout and the section tray draw it at a row's end. Drawn only:
 * the row's accessible name says it (`rowName`).
 */
import type { ReactElement } from 'react'
import { cn } from '../../core/cn'
import { useFormat } from '../../core/format'
import { readOptionalLabel } from '../../core/label'
import { CountBadge } from '../../ui/badge'
import { badgeTone } from '../core/badges'
import type { NavBadge } from '../core/types'
import { dotFill } from './rail-text'

export function NavBadgeMark({
  badge,
  dot = 'size-1.5',
  neutral = 'bg-muted-foreground',
}: {
  badge: NavBadge
  /** The dot's size class where the row draws one. */
  dot?: string
  /** A toneless dot's fill. */
  neutral?: string
}): ReactElement {
  const format = useFormat()
  if ('dot' in badge) {
    return <span className={cn('shrink-0 rounded-full', dot, dotFill(badgeTone(badge), neutral))} />
  }
  if ('live' in badge) {
    return (
      <span data-badge="live" className="flex items-center gap-1.5 text-xs tabular-nums">
        <span className="size-2 shrink-0 rounded-full bg-good" />
        {format.number(badge.live)}
      </span>
    )
  }
  const words = readOptionalLabel(badge.text, format.locale)
  if (!('count' in badge)) {
    return (
      <span
        data-badge="text"
        className={cn(
          'text-xs font-medium whitespace-nowrap',
          badge.tone === 'bad' ? 'text-bad' : 'text-brand',
        )}
      >
        {words}
      </span>
    )
  }
  if (words === undefined) {
    return <CountBadge count={badge.count} attention={badge.attention === true} />
  }
  return (
    <span data-badge="count-text" className="flex gap-1.5 text-xs whitespace-nowrap tabular-nums">
      <span className="font-medium text-brand">{format.number(badge.count)}</span>{' '}
      <span className="text-faint">{words}</span>
    </span>
  )
}
