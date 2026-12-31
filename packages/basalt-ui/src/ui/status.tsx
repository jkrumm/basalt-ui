import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps, CSSProperties, ReactElement } from 'react'
import { cn } from '../core/cn'
import type { SeriesGroup } from '../tokens'

/**
 * The `Status` cva table: a dot and its word. `tone` colors the dot; the word carries the verdict,
 * so the row never relies on color alone. `tone` is the closed vocabulary of `src/core/ports.ts`.
 *
 * @example
 * statusVariants({ tone: 'warn' }) // class string for a non-`Status` element
 */
// The dot's margin centres it on the first line: half the line box less half its 8 px size (before:size-2).
export const statusVariants = cva(
  'inline-flex max-w-full items-start gap-1.5 text-foreground before:mt-[calc(0.5lh_-_0.25rem)] before:size-2 before:shrink-0 before:rounded-full',
  {
    variants: {
      tone: {
        neutral: 'before:bg-muted-foreground',
        accent: 'before:bg-brand-fill',
        good: 'before:bg-good',
        warn: 'before:bg-warn',
        bad: 'before:bg-bad',
        info: 'before:bg-info',
      },
      size: {
        md: 'text-sm',
        sm: 'text-xs',
      },
    },
    defaultVariants: { tone: 'neutral', size: 'md' },
  },
)

/**
 * The `Swatch` cva table: a 10 px chip of one series color, the key beside a legend word. No
 * axes: the color is data and arrives as `color`, never as a class.
 *
 * @example
 * swatchVariants() // class string for a hand-built key
 */
export const swatchVariants = cva('inline-block size-2.5 shrink-0 rounded-chip bg-(--swatch)')

/**
 * The `SwatchButton` cva table: a `Swatch`-sized round dot that is the control. The drawn box is the
 * 10 px dot; only its invisible `::after` hit area is larger (24 px, 44 px for a coarse pointer), so it
 * sits in a line of text without moving it. No axes: the color is data and arrives as `color`.
 *
 * @example
 * swatchButtonVariants() // class string for a hand-built dot control
 */
export const swatchButtonVariants = /* @__PURE__ */ cva(
  'relative inline-block size-2.5 shrink-0 rounded-full border-0 bg-(--swatch) p-0 align-middle focus-ring after:absolute after:top-1/2 after:left-1/2 after:size-6 after:-translate-1/2 pointer-coarse:after:size-11 data-disabled:opacity-50 disabled:opacity-50 forced-colors:border forced-colors:border-current',
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const statusParts = ['status', 'swatch', 'swatch-button'] as const

type Layout = Omit<ComponentProps<'span'>, 'className' | 'children' | 'color' | 'style'> & {
  /** Layout only (`ml-auto`, `shrink-0`). */
  className?: string
}

export type StatusProps = Layout &
  VariantProps<typeof statusVariants> & {
    /** The word. A status never carries color alone. */
    children: string
    /** Keeps the word on one line and cuts it with an ellipsis; the full word stays in the text for a screen reader. Set it where the row has a fixed width. */
    truncate?: boolean | undefined
  }

/**
 * A dot and a word for a verdict: `Healthy`, `Degraded`. The dot is a pseudo-element and not read
 * out; the word is the state. A word wider than its box wraps onto the next line; the dot stays on the first line.
 * `truncate` keeps the word on one line and ends it in an ellipsis instead. `size="sm"` sets the word at
 * the size of a card's facts: use it in a card head beside a large figure, where the default is one size too many.
 *
 * @useWhen one entity has a verdict word with a dot (Healthy, Degraded) in a row or a header
 * @neverWhen the word carries a count or a change (use CountBadge or DeltaBadge), or no word fits (a dot alone never ships)
 * @instead Badge, Delta
 * @example
 * <Status tone="good">Healthy</Status>
 * <Status tone="warn" size="sm">Stale</Status>
 */
export function Status({
  tone,
  size,
  truncate,
  className,
  children,
  ...props
}: StatusProps): ReactElement {
  return (
    <span
      {...props}
      data-slot="status"
      className={cn(statusVariants({ tone, size }), truncate && 'min-w-0', className)}
    >
      <span className={cn('min-w-0', truncate ? 'truncate' : 'break-words')}>{children}</span>
    </span>
  )
}

/**
 * A series color: a `BASALT.*` reference (`BASALT.good`, `BASALT.warn`) or a `groupTokens` ref. A raw
 * `#hex`, `rgb()` or color name does not type-check, nor does a plain string: mint the ref with
 * `groupTokens`.
 */
export type SwatchColor = `var(--basalt-${string})` | SeriesGroup[string]

export type SwatchProps = Layout & {
  /** The series color. Required: a swatch with no color is an empty box. */
  color: SwatchColor
}

/**
 * A chip of one series color for a legend or a list key. Decorative: the series name sits beside
 * it as text.
 *
 * @example
 * <Swatch color={BASALT.good} /> Revenue
 */
export function Swatch({ color, className, ...props }: SwatchProps): ReactElement {
  return (
    <span
      {...props}
      aria-hidden="true"
      data-slot="swatch"
      className={cn(swatchVariants(), className)}
      style={{ '--swatch': color } as CSSProperties}
    />
  )
}

export type SwatchButtonProps = Omit<
  ComponentProps<'button'>,
  'className' | 'children' | 'color' | 'style' | 'type' | 'aria-label' | 'aria-labelledby'
> & {
  /** Layout only (`ml-1`, `mr-2`). */
  className?: string
  /** The color the dot shows. */
  color: SwatchColor
} & ({ 'aria-label': string } | { 'aria-labelledby': string })

/**
 * A round dot of one series color that is a button: the trigger of a panel or a menu from inside a
 * line of text. Hand it to the trigger as `render`, so it needs no wrapper and no class of its own.
 * The dot has no words, so its accessible name is required by type and should say what it opens.
 *
 * @example
 * <PopoverTrigger render={<SwatchButton color={BASALT.warn} aria-label="About this stage" />} />
 */
export function SwatchButton({ color, className, ...props }: SwatchButtonProps): ReactElement {
  return (
    <button
      {...props}
      type="button"
      data-slot="swatch-button"
      className={cn(swatchButtonVariants(), className)}
      style={{ '--swatch': color } as CSSProperties}
    />
  )
}
