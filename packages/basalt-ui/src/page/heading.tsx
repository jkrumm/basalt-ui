import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'

const SIZES = {
  headline: 'text-lg',
  title: 'text-md',
} as const

export type HeadingProps = {
  /** The heading element, `h1` to `h4`: its place in the outline, not its size. */
  level: 1 | 2 | 3 | 4
  /**
   * `headline` is the title of one record or one question, a step above `title`, the size of a
   * section or card title.
   *
   * @default 'title'
   */
  size?: keyof typeof SIZES
  /** What a popover, a region or a list names with `aria-labelledby`. */
  id?: string
  /** Layout only (`flex-1`, `mt-2`). */
  className?: string
  /** The words, or the link that holds them. They wrap and never end in an ellipsis. */
  children: ReactNode
}

/**
 * A heading for the one place a frame does not title: a record's title in a peek, a case's
 * headline, a card title that is its own stretched link, a popover's title, a heading row that ends
 * in your own nodes. It wraps and is never cut.
 *
 * @useWhen the heading holds a link, sits in a panel or peek with no frame of its own, or shares its row with nodes a frame's head does not take
 * @neverWhen a frame titles the part: a section (`Section`), a card (`CardBand`), the page (`PageBar`), a screen with its own bar (`BarTitle`)
 * @instead Section, Card, PageBar, BarTitle
 *
 * @example
 * <Heading level={1} size="headline">{issue.title}</Heading>
 * <Heading level={3}>
 *   <a href={href} className="after:absolute after:inset-0">{item.title}</a>
 * </Heading>
 */
export function Heading({
  level,
  size = 'title',
  id,
  className,
  children,
}: HeadingProps): ReactElement {
  const Tag = `h${level}` as const
  return (
    <Tag
      data-slot="heading"
      id={id}
      className={cn(
        'm-0 min-w-0 font-head font-semibold tracking-tight word-head text-balance text-foreground [overflow-wrap:anywhere]',
        SIZES[size],
        className,
      )}
    >
      {children}
    </Tag>
  )
}
