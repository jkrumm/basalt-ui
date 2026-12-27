import { Progress as UiProgress, ProgressIndicator } from '@ui-sdk/react/progress'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps, ReactElement } from 'react'
import { cn } from '../core/cn'
import { useFormat } from '../core/format'

/**
 * The `Progress` cva table: a 6 px rounded track and the fill inside it. `tone` colors the fill,
 * default `accent`; an indeterminate bar pulses (never under reduced motion).
 *
 * @example
 * progressVariants({ tone: 'good' }) // class string for a non-`Progress` element
 */
export const progressVariants = cva(
  'block h-1.5 w-full overflow-hidden rounded-full bg-selected *:h-full *:rounded-full *:transition-[width] data-indeterminate:*:w-full data-indeterminate:*:animate-pulse motion-reduce:data-indeterminate:*:animate-none',
  {
    variants: {
      tone: {
        neutral: '*:bg-muted-foreground',
        accent: '*:bg-brand-fill',
        good: '*:bg-good',
        warn: '*:bg-warn',
        bad: '*:bg-bad',
        info: '*:bg-info',
      },
    },
    defaultVariants: { tone: 'accent' },
  },
)

/**
 * The `Ring` cva table: a 48 px circular gauge with the percentage in its middle. `tone` colors
 * the arc, default `accent`; `current` draws arc and track in the surrounding ink, for a bare arc on
 * a brand fill.
 * No `RingProgress` options: thickness is the table's, and so is size except for the bare arc
 * (`label={false}`).
 *
 * @example
 * ringVariants({ tone: 'warn' }) // class string for a non-`Ring` element
 */
export const ringVariants = cva('relative inline-grid size-12 shrink-0 place-items-center', {
  variants: {
    tone: {
      neutral: 'text-muted-foreground',
      accent: 'text-brand',
      good: 'text-good',
      warn: 'text-warn',
      bad: 'text-bad',
      info: 'text-info',
      current: 'text-current',
    },
  },
  defaultVariants: { tone: 'accent' },
})

/**
 * Every part this module exports, by its name to the `data-slot` UI SDK gives it. Read by the generator for
 * `SLOTS` and `UI_SDK_PARTS`. `ring` is basalt's own arc: UI SDK has no part for it, so its name is its slot.
 */
export const progressParts = { progress: 'progress', ring: 'ring' } as const

/**
 * What the control is called. Required: a bar or a ring with no name is announced as "progress bar"
 * and nothing else. Either a string, or the id of the visible label that names it.
 */
export type ProgressName =
  | { 'aria-label': string; 'aria-labelledby'?: string }
  | { 'aria-labelledby': string; 'aria-label'?: string }

export type ProgressProps = Omit<
  ComponentProps<typeof UiProgress>,
  | 'className'
  | 'children'
  | 'render'
  | 'locale'
  | 'format'
  | 'aria-label'
  | 'aria-labelledby'
  | 'aria-valuetext'
  | 'getValueLabel'
  | 'value'
> &
  VariantProps<typeof progressVariants> &
  ProgressName & {
    /** Layout only (`max-w-xs`, `mt-2`). Height belongs to the table. */
    className?: string
    /** The measure, from `min` to `max`; `null` is indeterminate. */
    value: number | null
  }

/** The fraction of `[min, max]` that `value` has covered, clamped to 0..1. */
const fractionOf = (value: number, min: number, max: number): number => {
  const fraction = (value - min) / (max - min)
  return Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0
}

/**
 * A bar for work that has a measure. `value` runs from `min` (0) to `max` (100); `null` is
 * indeterminate. The percentage read out to assistive tech is formatted in the page locale
 * (`useFormat`), so it matches the digits elsewhere on the page.
 *
 * @useWhen a task has a measure (an upload, an import) or is running with an unknown end (`value={null}`)
 * @neverWhen a value sits on a scale of zones, not a task (use Meter), or the wait is one action (use a Spinner)
 * @instead Meter, Skeleton
 * @example
 * <Progress value={42} aria-label="Upload" />
 * <Progress value={null} tone="info" aria-labelledby="import-heading" />
 */
export function Progress({
  tone,
  className,
  value,
  min = 0,
  max = 100,
  ...props
}: ProgressProps): ReactElement {
  const format = useFormat()
  const measure = value !== null && Number.isFinite(value) ? value : null
  return (
    <UiProgress
      {...props}
      data-name="progress"
      value={measure}
      min={min}
      max={max}
      getValueLabel={(current) =>
        current === null ? '' : format.percent(fractionOf(current, min, max))
      }
      className={cn(progressVariants({ tone }), className)}
    >
      <ProgressIndicator />
    </UiProgress>
  )
}

export type RingProps = Omit<
  ComponentProps<'span'>,
  'className' | 'children' | 'role' | 'color' | 'aria-label' | 'aria-labelledby'
> &
  VariantProps<typeof ringVariants> & {
    /** What the ring shows, in one sentence ("Intent 64 of 100, medium"): its accessible name. */
    sentence: string
    /**
     * A value and a word beside the ring ("64", "Medium"): the ring draws small, with no percentage
     * inside.
     */
    beside?: { value: string; label?: string | undefined } | undefined
    /**
     * `false` draws the bare arc with no text, `beside` included: 16 px, or the size `className`
     * gives it. For the decorative part of a control that already has its words, where it also takes
     * `aria-hidden`.
     */
    label?: false | undefined
    /** Layout only (`ml-auto`). Size belongs to the table, except for the bare arc. */
    className?: string
    /** The measure, `min` (0) to `max` (100). */
    value: number
    min?: number
    max?: number
    /** Decimal places printed in the middle, default 1 (`42,5 %` in `de-DE`). */
    digits?: number
  }

const RADIUS = 20
const STROKE = 4
/** The stroke of the 20 px ring and the bare arc, in the same 48-unit box. */
const SMALL_STROKE = 7

/**
 * A circular gauge with its percentage printed in the middle, in the page locale (`useFormat`):
 * `42.5%` in `en`, `42,5 %` in `de-DE`. With `beside` it is a 20 px mark and the page's own value
 * and word follow it, for a table cell or a figure row. With `label={false}` it is the arc alone.
 *
 * @example
 * <Ring value={42.5} sentence="Storage 42.5% used" tone="warn" />
 * <Ring value={64} sentence="Intent 64 of 100, medium" tone="warn" beside={{ value: '64', label: 'Medium' }} />
 * <Ring value={60} sentence="Reveal in 6 seconds" label={false} className="size-4" aria-hidden />
 */
export function Ring({
  tone,
  className,
  value,
  min = 0,
  max = 100,
  digits = 1,
  sentence,
  beside,
  label,
  ...props
}: RingProps): ReactElement {
  const format = useFormat()
  const fraction = fractionOf(value, min, max)
  const text = format.percent(fraction, { maximumFractionDigits: digits })
  return (
    <span
      {...props}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a native <progress> cannot draw an arc
      role="progressbar"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={text}
      aria-label={sentence}
      data-slot="ring"
      data-name="ring"
      className={cn(
        ringVariants({ tone }),
        label === false && 'size-4',
        label !== false &&
          beside !== undefined &&
          'inline-flex size-auto items-center gap-2 whitespace-nowrap',
        className,
      )}
    >
      {label === false ? (
        <RingArc fraction={fraction} stroke={SMALL_STROKE} tone={tone} className="size-full" />
      ) : beside === undefined ? (
        <>
          <RingArc
            fraction={fraction}
            stroke={STROKE}
            tone={tone}
            className="absolute inset-0 size-full"
          />
          <span
            aria-hidden="true"
            className="relative text-micro font-medium tabular-nums text-foreground"
          >
            {text}
          </span>
        </>
      ) : (
        <>
          <RingArc
            fraction={fraction}
            stroke={SMALL_STROKE}
            tone={tone}
            className="size-5 shrink-0"
          />
          <span aria-hidden="true" className="text-sm font-semibold tabular-nums text-foreground">
            {beside.value}
          </span>
          {beside.label !== undefined && (
            <span aria-hidden="true" className="text-sm text-muted-foreground">
              {beside.label}
            </span>
          )}
        </>
      )}
    </span>
  )
}

/** The track and the arc, in the 48-unit box. */
function RingArc(props: {
  fraction: number
  stroke: number
  tone: RingProps['tone']
  className: string
}): ReactElement {
  const { fraction, stroke, tone, className } = props
  return (
    <svg viewBox="0 0 48 48" className={cn('-rotate-90', className)} aria-hidden="true">
      <circle
        cx="24"
        cy="24"
        r={RADIUS}
        fill="none"
        strokeWidth={stroke}
        strokeOpacity={tone === 'current' ? 0.3 : undefined}
        className={tone === 'current' ? 'stroke-current' : 'stroke-selected'}
      />
      <circle
        cx="24"
        cy="24"
        r={RADIUS}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray={`${fraction * 100} 100`}
        className="stroke-current"
      />
    </svg>
  )
}
