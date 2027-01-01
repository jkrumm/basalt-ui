/**
 * What the flat `RowList` draws before its rows: the skeleton, and the box that stands in the list's
 * place while its chunk (`row-list-flat`) loads. The card list imports this file, so it stays small.
 */
import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { CardPhase } from '../ui/card'
import type { FlatRowListProps, RowSize } from './row-list-flat'

/**
 * A row's height by its size. A 32 px row of one line stays 32 px in a narrow box under a fine
 * pointer; the loading row, which knows no data, is that one.
 */
export const HEIGHT: Record<RowSize, string> = {
  32: 'h-8 pointer-coarse:h-11 @max-lg:pointer-coarse:h-12',
  48: 'h-12',
  72: 'h-18',
}

/**
 * The hairline under a row, as the row's own `before` rule: a border follows the row's rounded corners and bends at
 * both ends, a rule in its own box does not. The inset is a literal class, so Tailwind sees both.
 */
export function hairlineRule(inset: 'before:inset-x-0' | 'before:inset-x-2'): string {
  return `relative before:absolute ${inset} before:top-0 before:h-px before:bg-grid before:content-[''] first:before:hidden`
}

/** `RULE` is the hairline at the content's edges, so the row's rounded surface never bends it. */
export const RULE = hairlineRule('before:inset-x-2')
/**
 * The line of a row: what `below` opens stands under it, outside the row's target. `pe-9` is the
 * hover bleed and the 28 px the "..." stands in, so it never covers a figure.
 */
export const LINE = 'relative flex items-center gap-3 ps-2 pe-9'

/** A group head's height, one for the head and its loading placeholder. */
export const HEAD = 'flex h-8 w-full min-w-0 items-center gap-2 text-sm pointer-coarse:h-11'

export const HEADING = 'm-0 flex h-8 items-center text-sm font-semibold text-foreground'

export function FlatSkeleton({
  rows,
  size,
  grouped,
}: {
  rows: number
  size: RowSize
  grouped: boolean
}): ReactElement {
  const bar = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'
  const widths = ['w-2/5', 'w-1/3', 'w-1/2', 'w-1/4', 'w-2/5'] as const
  return (
    <div aria-hidden="true" className="-mx-2">
      {grouped && (
        <div data-slot="row-list-skeleton-group" className={cn(HEAD, 'px-2')}>
          <span className={cn(bar, 'block h-2 w-24')} />
        </div>
      )}
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} data-slot="row-list-skeleton" className={cn(RULE, LINE, HEIGHT[size])}>
          <span className={cn(bar, 'size-4 shrink-0')} />
          <span className="min-w-0 flex-1">
            <span className={cn(bar, 'block h-2', widths[i % widths.length])} />
          </span>
          <span className={cn(bar, 'h-2 w-14 shrink-0')} />
        </div>
      ))}
    </div>
  )
}

/** The list as it stands while its chunk loads: its heading and the loading rows. */
export function FlatBox(props: FlatRowListProps): ReactElement {
  const { size, title } = props
  const Heading = `h${props.headingLevel ?? 3}` as const
  return (
    <div data-slot="row-list" data-size={size} className="@container min-w-0">
      {title !== undefined && <Heading className={HEADING}>{title}</Heading>}
      <CardPhase
        phase="loading"
        arms="line"
        skeleton={
          <FlatSkeleton
            rows={props.bodyRows ?? (props.items?.length || 3)}
            size={size}
            grouped={props.groups !== undefined}
          />
        }
        className="min-h-8"
      >
        {() => null}
      </CardPhase>
    </div>
  )
}
