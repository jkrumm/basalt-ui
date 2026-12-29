/** The figure at a row's end and its `valueTooltip`, for the card and the flat `RowList`. */
import type { MouseEvent, ReactElement } from 'react'
import { chunk, useChunk } from '../core/use-chunk'
import { cn } from '../core/cn'

/** The tooltip is a chunk of its own: a list with no `valueTooltip` never loads Base UI's. */
const TOOLTIP = chunk(() => import('./row-tooltip'))

/**
 * With a `full` form the figure carries the tooltip and the same words for a screen reader, since the
 * tooltip is only visual; `relative` holds the `sr-only` box in the row.
 */
export function RowValue({
  value,
  full,
  slot = 'row-list-value',
  className,
  onClick,
}: {
  value: string
  full: string | undefined
  slot?: string
  className?: string
  onClick?: (event: MouseEvent<HTMLSpanElement>) => void
}): ReactElement {
  const loaded = useChunk(TOOLTIP, full !== undefined)
  if (full === undefined) return <span data-slot={slot}>{value}</span>
  const trigger = (
    <span
      data-slot={slot}
      data-shot-tooltip=""
      className={cn('relative', className)}
      {...(onClick !== undefined && { onClick })}
    >
      {value}
      <span className="sr-only">{`, ${full}`}</span>
    </span>
  )
  if (loaded === undefined) return trigger
  return <loaded.Tooltip label={full}>{trigger}</loaded.Tooltip>
}
