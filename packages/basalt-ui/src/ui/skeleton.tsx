import { cva } from 'class-variance-authority'
import type { ComponentProps, ReactElement } from 'react'
import { cn } from '../core/cn'
import { useMessages } from '../core/messages/use-messages'
import { base } from '../core/messages/base'

/**
 * The `Skeleton` cva table: one line of the text it stands for. Its height is `1lh`, the line height
 * of the text style it sits in, so a skeleton and the content that replaces it are the same height
 * and the page does not shift when the data lands. The pulse runs only for a visitor who has not
 * asked for reduced motion.
 *
 * @example
 * skeletonVariants() // class string for a hand-built placeholder
 */
export const skeletonVariants = cva(
  'block h-lh w-full rounded-chip bg-selected motion-safe:animate-pulse',
)

/**
 * The `Spinner` cva table: a ring one line high. It is `1lh` square and top-aligned, so a spinner in
 * a line of text leaves the line as tall as it was. It turns only for a visitor who has not asked
 * for reduced motion; otherwise it is the static arc.
 *
 * @example
 * spinnerVariants() // class string for a hand-built spinner
 */
export const spinnerVariants = cva(
  'inline-block aspect-square h-lh shrink-0 align-top text-muted-foreground [&>svg]:size-full motion-safe:[&>svg]:animate-spin',
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const skeletonParts = ['skeleton', 'spinner'] as const

export type SkeletonProps = Omit<ComponentProps<'div'>, 'className' | 'children'> & {
  /** Layout only (`w-32`, `w-2/3`). */
  className?: string
  /**
   * The final height of a block that is not a line of text (a chart, a card), so nothing moves when
   * it lands: px, or a percentage of the parent's height (`100%` fills a parent that has a set height).
   * Without it or `ratio` the height is one line of the surrounding text style.
   */
  height?: number | `${number}%`
  /**
   * Width over height of a block whose height follows its width (a cover, a poster): `1`,
   * `2 / 3`, `16 / 9`. It holds an image's box in a fluid track at every container width.
   * `height` wins over it.
   */
  ratio?: number
}

/**
 * A placeholder for one line of loading content, with `height` for a block of that height, or with `ratio` for a block shaped by its width. Match the content's text style on the skeleton or
 * its parent (`text-sm`, `text-lg`) and its height equals the content's; set the width with
 * `className`. Stack several for a paragraph. It is hidden from assistive tech: name the loading
 * region with `aria-busy` and a status, not each box.
 *
 * @useWhen a placeholder holds the place of loading text or a block in a hand-built layout
 * @neverWhen a basalt part already draws its own loading state (give it `phase`), or the wait is an action (use a Spinner or a Button `loading`)
 * @instead StatCard, Button
 * @example
 * <Skeleton className="w-40 text-lg" />
 */
export function Skeleton({
  className,
  height,
  ratio,
  style,
  ...props
}: SkeletonProps): ReactElement {
  const shaped = height === undefined && ratio !== undefined
  const size = height !== undefined ? { height } : shaped ? { aspectRatio: ratio } : undefined
  return (
    <div
      {...props}
      style={size === undefined ? style : { ...style, ...size }}
      aria-hidden="true"
      data-slot="skeleton"
      className={cn(skeletonVariants(), shaped && 'h-auto', className)}
    />
  )
}

export type SpinnerProps = Omit<ComponentProps<'output'>, 'className' | 'children'> & {
  /** Layout only (`ml-2`, `text-brand`). Size is one line of the surrounding text style. */
  className?: string
}

/**
 * A loading ring, announced as a status named `Loading` (the `base.spinner.loading` message).
 * Works with no provider.
 *
 * @example
 * <Button disabled><Spinner />Saving</Button>
 */
export function Spinner({ className, ...props }: SpinnerProps): ReactElement {
  const t = useMessages(base)
  return (
    <output
      aria-label={t('base.spinner.loading')}
      {...props}
      data-slot="spinner"
      className={cn(spinnerVariants(), className)}
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
        <path
          d="M21 12a9 9 0 0 0-9-9"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    </output>
  )
}
