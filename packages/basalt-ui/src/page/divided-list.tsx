import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'

const PADDING = {
  none: '',
  compact: '[&>*:not([popover])]:py-1.5',
  default: '[&>*:not([popover])]:py-3',
} as const

export type DividedListProps = {
  /** Names the list for assistive technology where no heading above it does. */
  label?: string
  /** The order of the rows means something: the list is an `ol`. */
  ordered?: boolean
  /**
   * The room above and below each row; the first row starts and the last ends flush. `none` is for
   * rows whose link brings its own padding and hover surface.
   *
   * @default 'default'
   */
  padding?: keyof typeof PADDING
  /** The rows: one `DividedItem` each. */
  children: ReactNode
}

/**
 * A bare list with a hairline between its rows: no card, no title, no box. Each row is a
 * `DividedItem` that holds any nodes, laid out by you; the list owns only the rules and the room
 * between rows. Put it under a `Section` or inside a card that has its own title.
 *
 * @useWhen rows of mixed nodes (words with chips, a whole paragraph over a meta line, a link of several columns) sit under a heading that already exists
 * @neverWhen the rows are a name and a figure (use `RowList`), a stream of events (`EventList`), several columns to compare (`DataTable`) or label and value of one record (`Facts`)
 * @instead RowList, EventList, DataTable, Facts
 *
 * @example
 * <DividedList padding="compact">
 *   {options.map((option) => (
 *     <DividedItem key={option} className="flex flex-wrap items-center gap-2">
 *       <span>{option}</span>
 *       <Badge>recommended</Badge>
 *     </DividedItem>
 *   ))}
 * </DividedList>
 */
export function DividedList({
  label,
  ordered = false,
  padding = 'default',
  children,
}: DividedListProps): ReactElement {
  const Tag = ordered ? 'ol' : 'ul'
  return (
    <Tag
      data-slot="divided-list"
      aria-label={label}
      className={cn(
        'm-0 flex min-w-0 list-none flex-col divide-y divide-border p-0 text-sm [&>:nth-child(1_of_:not([popover]))]:pt-0 [&>:nth-last-child(1_of_:not([popover]))]:pb-0',
        PADDING[padding],
      )}
    >
      {children}
    </Tag>
  )
}

export type DividedItemProps = {
  /** Layout of the row's content only (`flex`, `items-center`, `gap-2`). */
  className?: string
  children: ReactNode
}

/**
 * One row of a `DividedList`: an `li` that holds any nodes.
 *
 * @useWhen a row of a `DividedList`
 * @neverWhen outside a `DividedList`, or for a row of `RowList`, which takes `items`
 * @instead DividedList
 *
 * @example
 * <DividedItem className="flex items-center gap-2">
 *   <span>Open</span>
 * </DividedItem>
 */
export function DividedItem({ className, children }: DividedItemProps): ReactElement {
  return (
    <li data-slot="divided-item" className={cn('min-w-0', className)}>
      {children}
    </li>
  )
}
