/**
 * The figure row of a frame: an optional label above, the headline value with its unit and delta, the
 * readout line (status and period), and an optional line of small facts under it. `ChartCard` draws
 * it over its plot and `CardFigure` (`basalt-ui/ui/card`) hands it to a hand-built frame, so both read
 * alike. Base-UI-free.
 */
import type { ReactElement } from 'react'
import { DeltaBadge } from '../ui/badge'
import { cn } from './cn'
import { useFormat } from './format'
import type { Format } from './format'
import { Facts } from './frame-head'
import type { FrameFigure } from './phase'
import type { Verdict } from './ports'

const BAR = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'
/** Numbers print in the provider's locale and grouping; a non-finite number is absent, never `NaN`. */
export function formatValue(value: number | string | null, format: Format): string | null {
  if (value === null) return null
  if (typeof value === 'string') return value
  return Number.isFinite(value) ? format.number(value) : null
}

const DOT: Record<Verdict['tone'], string> = {
  good: 'bg-good',
  warn: 'bg-warn',
  bad: 'bg-bad',
  info: 'bg-info',
  accent: 'bg-brand',
  neutral: 'bg-muted-foreground',
}

/** A time or an id: the mono face with tabular numerals (`data-monospace` drops its ligatures). */
const MONO = 'font-mono tabular-nums'
/** A figure longer than this steps down a size where the card is narrower than `regular`. */
const LONG_FIGURE = 10
/** The unit counts for 0.4 of a character (13 px beside the 30 px figure), so `39.7` + `of 64 GB` keeps the display size. */
const UNIT_WEIGHT = 0.4

/** True when the figure and its unit are long enough to step down a size in a card narrower than `regular`. */
export const isLongFigure = (text: string | null, unit: string | undefined): boolean =>
  (text?.length ?? 0) + (unit?.length ?? 0) * UNIT_WEIGHT > LONG_FIGURE
/**
 * The readout line: the status and the period, the one place in the figure row a hover may change.
 * Its box takes the rest of the row from `regular` up and a line of its own, one line tall even while
 * empty, below it, so the text inside changes and never the box: owner review 2 saw a headline that
 * followed the focus resize the whole card on every datum. The headline (value, unit, delta) is the
 * answer and stays; a readout that follows focus goes here or in the tooltip.
 */
const READOUT_BOX =
  'flex min-w-0 flex-1 items-center gap-2 text-xs leading-4 tabular-nums @max-regular:h-4 @max-regular:basis-full'
/** The period inside the readout line: one line that truncates. */
const PERIOD_TEXT = 'min-w-0 truncate'

/**
 * The period's place while the card loads, is empty or failed. With the text declared (a static
 * period, or the ready frame's last one) it holds that text, drawn through `content: attr()` so it is
 * neither read nor selectable; with none (`''`) the readout line's own box holds the line. A loading
 * card draws it as a bar, the others blank.
 */
function PeriodHold({
  period,
  mono,
  loading,
}: {
  period: string
  mono: boolean
  loading: boolean
}): ReactElement | null {
  if (period === '')
    return loading ? <div className={cn(BAR, 'hidden h-3 w-32 @max-regular:block')} /> : null
  return (
    <span
      data-slot="chart-period-hold"
      data-hold={period}
      className={cn(
        PERIOD_TEXT,
        'select-none after:content-[attr(data-hold)]',
        mono && MONO,
        loading ? cn(BAR, 'w-fit text-transparent') : 'invisible',
      )}
    />
  )
}

export function FigureRow({
  figure,
  loading,
  failed,
  blank = failed,
}: {
  figure: FrameFigure
  loading: boolean
  failed: boolean
  /** An empty or failed card has no figure to stand behind: the row holds its ready height and says nothing. */
  blank?: boolean
}): ReactElement {
  const { value, unit, delta, period, periodMono, status, label, facts } = figure
  const numbers = useFormat()
  const text = failed ? null : formatValue(value, numbers)
  const held = loading || blank
  return (
    <>
      {label !== undefined && (
        <p
          data-slot="figure-label"
          className="m-0 flex h-5 shrink-0 items-center truncate text-sm text-muted-foreground"
        >
          {label}
        </p>
      )}
      <div
        data-slot="chart-figure"
        className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-0.5 @regular:flex-nowrap"
      >
        {/* The figure line has one height in every phase; the readout line joins it from `regular` up and takes the line under it below. */}
        <div className="flex h-9 max-w-full min-w-0 items-center gap-2">
          {loading ? (
            <>
              <div aria-hidden="true" className={cn(BAR, 'h-7 w-24')} />
              <div aria-hidden="true" className={cn(BAR, 'h-6 w-14 rounded-full')} />
            </>
          ) : blank ? null : (
            <>
              <span
                data-basalt-figure=""
                className={cn(
                  // The answer is never cut: the figure keeps its width and the delta beside it gives way.
                  'shrink-0 text-display font-semibold whitespace-nowrap tabular-nums',
                  isLongFigure(text, unit) && '@max-regular:text-lg',
                  text === null && 'text-muted-foreground',
                )}
              >
                {text ?? '–'}
                {text !== null && unit !== undefined && (
                  <span className="ml-1 text-xs font-normal text-muted-foreground">{unit}</span>
                )}
              </span>
              {!failed && delta !== undefined && (
                <DeltaBadge
                  className="min-w-0 shrink"
                  value={delta.value}
                  polarity={delta.polarity}
                  {...(delta.label !== undefined && { label: delta.label })}
                />
              )}
            </>
          )}
        </div>
        {period !== undefined && (
          <div
            data-slot="chart-readout"
            aria-hidden={held ? 'true' : undefined}
            className={READOUT_BOX}
          >
            {held ? (
              <PeriodHold period={period} mono={periodMono === true} loading={loading} />
            ) : (
              <>
                {status !== undefined && (
                  <span
                    data-slot="chart-status"
                    data-tone={status.tone}
                    className="inline-flex shrink-0 items-center gap-1.5 text-muted-foreground"
                  >
                    <span
                      aria-hidden="true"
                      className={cn('size-1.5 rounded-full', DOT[status.tone])}
                    />
                    {status.label}
                  </span>
                )}
                <span
                  data-monospace={periodMono === true ? '' : undefined}
                  className={cn(PERIOD_TEXT, 'text-muted-foreground', periodMono === true && MONO)}
                >
                  {period}
                </span>
              </>
            )}
          </div>
        )}
      </div>
      {facts !== undefined && (
        <div
          data-slot="figure-facts"
          aria-hidden={held ? 'true' : undefined}
          className="flex h-4 shrink-0 items-center text-xs text-muted-foreground"
        >
          {loading ? (
            <div className={cn(BAR, 'h-3 w-40')} />
          ) : held ? null : (
            <Facts facts={facts} />
          )}
        </div>
      )}
    </>
  )
}
