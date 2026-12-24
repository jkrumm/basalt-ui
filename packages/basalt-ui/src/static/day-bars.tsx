import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import type { GroupRef } from '../tokens/core'
import { isoDay } from './dates'

/** One stacked series: a name and one value per date. */
export type SiteDayBarsSeries = {
  label: string
  values: readonly number[]
  /** A `groupTokens` ref for its bars; without one, basalt's chart colors in order. */
  series?: GroupRef
}

export type SiteDayBarsProps = {
  /** What one bar counts. */
  title: string
  /** One day per bar, oldest first, `2026-03-01`. */
  dates: readonly string[]
  /** Stacked, the first at the bottom. */
  series: readonly SiteDayBarsSeries[]
  /** A value as the scale and the readout write it. */
  format: (value: number) => string
  /** The readout while no day is pointed at: a total, a period. */
  resting: string
  /** The reader's locale, for days and months. */
  locale: string
  /** The bars are drawn from left to right once as the page loads; reduced motion shows them at once. */
  draw?: boolean
  className?: string
}

const HEIGHT = 100

const at = (s: SiteDayBarsSeries, i: number): number => Math.max(s.values[i] ?? 0, 0)

/**
 * One bar per day, stacked, drawn at build time as one SVG path per series. It fills any width
 * without a script. Inside a `SiteDayBarsGroup` it follows the pointer and reads the day.
 *
 * @useWhen a content page shows months of daily figures: commits, visits, tokens
 * @neverWhen the figures are live data of an app, or a reader needs axes and a tooltip (use `Bars`)
 * @instead Bars
 *
 * @example
 * <SiteDayBars
 *   title="Contributions per day"
 *   locale="en-GB"
 *   dates={['2026-03-01', '2026-03-02']}
 *   series={[{ label: 'Contributions', values: [4, 11] }]}
 *   format={String}
 *   resting="15 since March"
 * />
 */
export function SiteDayBars({
  title,
  dates,
  series,
  format,
  resting,
  locale,
  draw = false,
  className,
}: SiteDayBarsProps): ReactElement {
  const count = dates.length
  const totals = dates.map((_, i) => series.reduce((sum, s) => sum + at(s, i), 0))
  const max = Math.max(0, ...totals) || 1
  const base = dates.map(() => 0)
  const bars = series.map((s, index) => ({
    label: s.label,
    color: s.series ?? `var(--basalt-chart-${(index % 5) + 1})`,
    d: dates
      .map((_, i) => {
        const value = at(s, i)
        if (value === 0) return ''
        const from = base[i]!
        base[i] = from + value
        const height = Math.max((value / max) * HEIGHT, 0.6)
        const bottom = HEIGHT - (from / max) * HEIGHT
        return `M${i + 0.1} ${bottom.toFixed(2)}v-${height.toFixed(2)}h.8v${height.toFixed(2)}z`
      })
      .join(''),
  }))
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const month = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' })
  const days = dates.map(isoDay)
  const starts = days.flatMap((date, i) =>
    date.endsWith('-01') ? [{ date, left: (i / count) * 100 }] : [],
  )
  // At most eight month names, so they stay apart on a phone; none in the last tenth, where one would leave the plot.
  const every = Math.ceil(starts.length / 8)
  const months = starts.filter((m, i) => i % every === 0 && m.left <= 90)
  const readings = days.map((date, i) => `${day.format(Date.parse(date))} · ${format(totals[i]!)}`)

  return (
    <figure
      data-slot="site-day-bars"
      data-dates={days.join(',')}
      data-readings={JSON.stringify(readings)}
      className={cn('flex min-w-0 flex-col gap-1.5 text-xs', className)}
    >
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-muted-foreground">{title}</span>
        <span
          data-readout
          data-resting={resting}
          className="whitespace-nowrap text-faint tabular-nums"
        >
          {resting}
        </span>
      </figcaption>
      <span aria-hidden="true" className="text-faint tabular-nums">
        {format(max)}
      </span>
      <div dir="ltr" data-plot className="relative h-32 border-b border-border">
        <svg
          viewBox={`0 0 ${Math.max(count, 1)} ${HEIGHT}`}
          preserveAspectRatio="none"
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the chart is inline SVG, which no img element draws
          role="img"
          aria-label={`${title}: ${resting}`}
          className={cn('size-full', draw && 'chart-draw')}
        >
          {bars.map((bar) => (
            <path key={bar.label} d={bar.d} style={{ fill: bar.color }} />
          ))}
        </svg>
        <span
          data-cursor
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 start-[calc(var(--at,0)*100%)] w-px bg-foreground opacity-0 [[data-reading]_&]:opacity-50"
        />
      </div>
      <div dir="ltr" aria-hidden="true" className="relative h-4 text-faint">
        {months.map((m) => (
          <span
            key={m.date}
            className="absolute"
            style={{ insetInlineStart: `${m.left.toFixed(2)}%` }}
          >
            {month.format(Date.parse(m.date))}
          </span>
        ))}
      </div>
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-x-3.5 gap-y-0.5 text-faint">
          {bars.map((bar) => (
            <li key={bar.label} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2 rounded-[2px]"
                style={{ background: bar.color }}
              />
              {bar.label}
            </li>
          ))}
        </ul>
      )}
    </figure>
  )
}

export type SiteDayBarsGroupProps = {
  /** The `SiteDayBars` that share a cursor, in your own layout. */
  children: ReactNode
  className?: string
}

/**
 * `SiteDayBars` that share one cursor: point at a day in one chart and every chart reads that day.
 * The integration's head script does it; without it the charts keep their resting readouts.
 *
 * @useWhen two or more day charts cover the same days and a reader compares them, or one chart must read its days
 * @neverWhen the charts cover unrelated dates
 * @instead SiteDayBars
 *
 * @example
 * <SiteDayBarsGroup className="grid gap-8 @regular:grid-cols-2">
 *   <SiteDayBars {...commits} />
 *   <SiteDayBars {...tokens} />
 * </SiteDayBarsGroup>
 */
export function SiteDayBarsGroup({ children, className }: SiteDayBarsGroupProps): ReactElement {
  return (
    <div data-slot="site-day-bars-group" data-basalt-days className={cn('touch-pan-y', className)}>
      {children}
    </div>
  )
}
