/**
 * The destination rows of the section tray: each is the item's own router anchor, so preload, middle
 * click and back all work. Painted as the projector hands them; nothing here selects or orders.
 */
import { useRouter } from '@tanstack/react-router'
import type { MouseEvent, ReactElement, ReactNode } from 'react'
import { cn } from '../../../../core/cn'
import { useFormat } from '../../../../core/format'
import { CountBadge } from '../../../../ui/badge'
import { requestMainFocus } from '../../../../common/focus'
import { navAnchor } from '../../../../router/nav/anchor'
import { badgeTone, isLit } from '../../../core/badges'
import type { PhoneRow } from '../../../core/phone-groups'
import type { NavBadge } from '../../../core/types'
import { NavRowMenu } from '../../nav-row-menu'
import { dotFill, dotWords, rowName } from '../../rail-text'
import { retap } from '../retap'

/** A destination's own row height: above the 44 px touch floor, below nothing. */
const ROW =
  'flex min-h-12 w-full items-center gap-3 px-4 text-start text-sm text-foreground outline-none focus-ring touch-manipulation hover:bg-accent aria-disabled:opacity-50 aria-disabled:hover:bg-transparent'

function RowBadge({ badge }: { badge: NavBadge | null }): ReactElement | null {
  if (!isLit(badge)) return null
  if ('dot' in badge) {
    return (
      <span
        aria-hidden="true"
        className={cn('size-2 rounded-full', dotFill(badgeTone(badge), 'bg-muted'))}
      />
    )
  }
  return <CountBadge count={badge.count} attention={badge.attention === true} />
}

function RowBody({ row }: { row: PhoneRow }): ReactElement {
  const Icon = row.icon
  return (
    <>
      {Icon !== undefined && (
        <Icon className="size-icon shrink-0 text-muted-foreground" aria-hidden="true" />
      )}
      <span className="min-w-0 flex-1 truncate">{row.label}</span>
      <RowBadge badge={row.badge} />
    </>
  )
}

type DestinationProps = {
  row: PhoneRow
  depth: number
  close: () => void
}

function DestinationRow({ row, depth, close }: DestinationProps): ReactElement {
  const router = useRouter()
  const format = useFormat()
  // A labelled dot is drawn only: its words join the row's name. A count is already text in it.
  const said =
    dotWords(row.badge, format.locale) === undefined
      ? undefined
      : rowName(row.label, row.badge, format)
  const className = cn(ROW, depth > 0 && 'ps-9', row.active && 'bg-selected font-medium')
  if (row.disabled) {
    return (
      <span
        data-slot="shell-sheet-rows"
        aria-disabled="true"
        aria-label={said}
        className={className}
      >
        <RowBody row={row} />
      </span>
    )
  }
  const Anchor = navAnchor(row.item)
  const onClick = (event: MouseEvent<HTMLElement>): void => {
    if (!retap(row, event, router.state.location.href)) return
    if (!row.active) requestMainFocus()
    close()
  }
  return (
    <NavRowMenu row={row} pinnable={false}>
      {/* oxlint-disable-next-line react/static-components -- `navAnchor` is cached per item object: one stable component type */}
      <Anchor
        data-slot="shell-sheet-rows"
        aria-current={row.active ? 'page' : undefined}
        aria-label={said}
        className={className}
        onClick={onClick}
      >
        <RowBody row={row} />
      </Anchor>
    </NavRowMenu>
  )
}

/** Depth-first: a parent, then its children as indented rows, so nesting survives to the phone. */
export function destinationRows(
  rows: readonly PhoneRow[],
  depth: number,
  close: () => void,
): ReactNode[] {
  return rows.flatMap((row) => [
    <DestinationRow key={row.id} row={row} depth={depth} close={close} />,
    ...destinationRows(row.children, depth + 1, close),
  ])
}
