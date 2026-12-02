import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps, ReactElement } from 'react'
import { cn } from '../core/cn'
import { useFormat } from '../core/format'
import type { Delta, IconComponent, Tone } from '../core/ports'
import { useText } from '../core/messages/use-text'
import { status } from '../core/messages/status'

/**
 * The `Badge` cva table: a tinted word chip. `tone` is the closed verdict vocabulary; the tint is
 * the tone's own color at the theme's tint percentage, so text contrast is the token gate's.
 *
 * @example
 * badgeVariants({ tone: 'good' }) // class string for a non-`Badge` element
 */
export const badgeVariants = cva(
  'inline-flex h-5 shrink-0 items-center gap-1 rounded-chip px-1.5 text-xs font-medium whitespace-nowrap',
  {
    variants: {
      tone: {
        neutral: 'bg-selected text-muted-foreground',
        accent: 'bg-selected text-brand',
        good: 'bg-good-tint text-good',
        warn: 'bg-warn-tint text-warn',
        bad: 'bg-bad-tint text-bad',
        info: 'bg-info-tint text-info',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
)

/**
 * The `CountBadge` cva table. Neutral until it asks for `attention`, the one emphasised form.
 *
 * @example
 * countBadgeVariants({ attention: true })
 */
export const countBadgeVariants = cva(
  'inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full px-1 text-micro font-medium tabular-nums',
  {
    variants: {
      attention: {
        true: 'bg-brand-fill text-on-brand',
        false: 'bg-selected text-muted-foreground',
      },
    },
    defaultVariants: { attention: false },
  },
)

/**
 * The `DeltaBadge` cva table: a 24 px chip on the radius scale (`rounded-chip`). `tone` is the verdict, resolved from `polarity` and the
 * direction of the value, never passed in; the text is the tone's own ink on its tint, gated at
 * 4.5:1 (`badge.contrast.test.ts` names the measured ratios). `neutral` takes the primary ink on the
 * selected fill, so it clears 4.5:1 on every card ground.
 *
 * @example
 * deltaBadgeVariants({ tone: 'bad' })
 */
export const deltaBadgeVariants = cva(
  'inline-flex h-6 shrink-0 items-center gap-1 rounded-chip px-2 text-xs font-medium whitespace-nowrap tabular-nums',
  {
    variants: {
      tone: {
        good: 'bg-good-tint text-good',
        bad: 'bg-bad-tint text-bad',
        neutral: 'bg-selected text-foreground',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const badgeParts = ['badge', 'count-badge', 'delta-badge'] as const

type ChipProps<E extends 'span'> = Omit<ComponentProps<E>, 'className' | 'children'> & {
  /** Layout only (`ml-auto`, `absolute -top-1 -right-1`). */
  className?: string
}

export type BadgeProps = ChipProps<'span'> &
  VariantProps<typeof badgeVariants> & {
    /** The word. A badge never carries color alone. */
    children: string
    /** A leading dot in the tone's ink: a state (`● Contacted`). */
    dot?: boolean | undefined
    /** A leading glyph at 12 px (`Bell` before `Alert 2.30 ETH`); with `dot` the icon wins. */
    icon?: IconComponent | undefined
  }

const BADGE_DOT: Record<Tone, string> = {
  neutral: 'bg-muted-foreground',
  accent: 'bg-brand',
  good: 'bg-good',
  warn: 'bg-warn',
  bad: 'bg-bad',
  info: 'bg-info',
}

/**
 * A tinted word chip for a state: `Draft`, `Overdue`.
 *
 * @useWhen a state, a count or a change needs a small chip beside a label: `Badge` for a word, `CountBadge` for a number, `DeltaBadge` for a change against a period
 * @neverWhen the verdict is a dot and a word on one entity (use Status), or the chip would carry color alone
 * @instead Status, Delta
 *
 * @example
 * <Badge tone="warn">Overdue</Badge>
 * <Badge tone="good" dot>Contacted</Badge>
 * <Badge icon={Bell}>Alert 2.30 ETH</Badge>
 */
export function Badge({
  tone,
  dot,
  icon: Icon,
  children,
  className,
  ...props
}: BadgeProps): ReactElement {
  return (
    <span {...props} data-slot="badge" className={cn(badgeVariants({ tone }), className)}>
      {Icon !== undefined ? (
        <Icon className="size-3 shrink-0" aria-hidden="true" />
      ) : (
        dot === true && (
          <span
            aria-hidden="true"
            className={cn('size-1.5 shrink-0 rounded-full', BADGE_DOT[tone ?? 'neutral'])}
          />
        )
      )}
      {/* A longer language's word ends in an ellipsis where a card head has no room for it. */}
      <span className="min-w-0 truncate">{children}</span>
    </span>
  )
}

export type CountBadgeProps = ChipProps<'span'> &
  VariantProps<typeof countBadgeVariants> & {
    count: number
    /** Counts above it read `99+`. */
    max?: number
  }

/**
 * A number in a chip, grouped in the provider's locale. Neutral unless `attention`. A dot is this
 * badge positioned by `className`.
 *
 * @example
 * <CountBadge count={12} />
 * <CountBadge count={3} attention aria-label="3 unread" />
 */
export function CountBadge({
  count,
  max = 99,
  attention,
  className,
  ...props
}: CountBadgeProps): ReactElement {
  const format = useFormat()
  return (
    <span
      {...props}
      data-slot="count-badge"
      className={cn(countBadgeVariants({ attention }), className)}
    >
      {count > max ? `${format.number(max)}+` : format.number(count)}
    </span>
  )
}

export type DeltaPolarity = Delta['polarity']
type Direction = 'up' | 'down' | 'zero' | 'none'

/**
 * Direction from the sign of a number, or of a string such as `+12%`, `-3.1` or `0`. A string with no
 * sign (a count, a share or a word: `2 of 3 scheduled`, `53 % of all`) is no change against anything, so
 * it has no direction and draws no arrow.
 */
function directionOf(value: Delta['value']): Direction {
  // The sign and the first number, whatever symbol sits between them: `-€5.66`, `+12%`, `−3.1`.
  const number =
    typeof value === 'number'
      ? value
      : Number.parseFloat(value.replace('−', '-').replaceAll(/[^\d.+-]/g, ''))
  if (Number.isNaN(number)) return 'none'
  if (number === 0) return 'zero'
  if (typeof value === 'string' && !/[+\-−]/.test(value)) return 'none'
  return number > 0 ? 'up' : 'down'
}

/** The verdict: direction against polarity. `up-good` reads a rise as good, `up-bad` as bad. */
function verdictOf(direction: Direction, polarity: DeltaPolarity): 'good' | 'bad' | 'neutral' {
  if (direction === 'zero' || direction === 'none' || polarity === 'neutral') return 'neutral'
  const rising = direction === 'up'
  return rising === (polarity === 'up-good') ? 'good' : 'bad'
}

/** Up-right, down-right and a minus: the arrow names the direction, the tint the verdict. A value with no sign has no glyph. */
const GLYPH: Record<Exclude<Direction, 'none'>, string> = {
  up: 'M4.5 11.5 11.5 4.5M5.5 4.5h6v6',
  down: 'M4.5 4.5 11.5 11.5M11.5 5.5v6h-6',
  zero: 'M4 8h8',
}

/** The spoken lead per direction and verdict; a zero change carries no verdict. */
const SPOKEN_KEY = {
  up: { neutral: 'status.up', good: 'status.upGood', bad: 'status.upBad' },
  down: { neutral: 'status.down', good: 'status.downGood', bad: 'status.downBad' },
  zero: { neutral: 'status.noChange', good: 'status.noChange', bad: 'status.noChange' },
} as const

export type DeltaBadgeProps = Omit<ChipProps<'span'>, 'children'> & {
  value: Delta['value']
  /** Required: which direction is good. Guessing `up-good` is the bug, so there is no default. */
  polarity: DeltaPolarity
  /** The period the change is against (`vs last week`). */
  label?: string
}

/**
 * A change against a period. The arrow is the direction, the tint is the verdict; a zero change is
 * a neutral chip with a minus glyph, a `neutral` polarity never takes a verdict color, and a string
 * with no sign (`2 of 3 scheduled`, `53 % of all`) is a neutral chip with no arrow.
 *
 * @example
 * <DeltaBadge value="+12%" polarity="up-good" label="vs last week" />
 * <DeltaBadge value={-3} polarity="up-bad" />
 */
export function DeltaBadge({
  value,
  polarity,
  label,
  className,
  ...props
}: DeltaBadgeProps): ReactElement {
  const t = useText(status)
  const direction = directionOf(value)
  const tone = verdictOf(direction, polarity)
  return (
    <span
      {...props}
      data-slot="delta-badge"
      data-direction={direction}
      data-tone={tone}
      className={cn(deltaBadgeVariants({ tone }), className)}
    >
      {direction !== 'none' && (
        <>
          <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" fill="none" aria-hidden="true">
            <path
              d={GLYPH[direction]}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="sr-only">{t(SPOKEN_KEY[direction][tone])}</span>
        </>
      )}
      {value}
      {label !== undefined && <span className="min-w-0 truncate font-normal">{label}</span>}
    </span>
  )
}
