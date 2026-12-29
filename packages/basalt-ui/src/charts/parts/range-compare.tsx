/**
 * `compare`: the marked stretch of `range-brush` with the read-out of what changed over it, and
 * the button that writes it into a window handle. A chunk only a chart with `compare` asks for.
 */
import { useEffect } from 'react'
import type { CSSProperties, ReactElement } from 'react'
import { useIntl } from '../../core/provider-props'
import type { changeOf } from '../core/rich-tooltip'
import { useFormat } from '../../core/format'
import { charts } from '../../core/messages/charts'
import { useMessages } from '../../core/messages/use-messages'
import { rangeStats, zoomDays } from '../range-stats'
import { asGiven } from './bars-under'
import { bucketsOf, describeSpan, spanOfValue } from '../range-model'
import type { ChartZoomTarget, Series, YConfig } from '../contract'
import type { ChartX } from '../types'
import { RangeBrush, rangeWords } from './range-brush'
import type { RangeBrushProps } from './range-brush'

export type RangeCompareProps<D> = RangeBrushProps & {
  data: readonly D[]
  series: readonly Series<D>[]
  /** The series as the plot draws them, index for index: their resolved colors. */
  colors: readonly { color: string }[]
  hidden: ReadonlySet<string>
  y: YConfig | undefined
  y2: YConfig | undefined
  zoom: ChartZoomTarget | undefined
  /** A datum's two ends on a slot axis: Zoom takes whole slots, not the marked middles. */
  slot?: ((d: D) => readonly [number, number]) | undefined
  /** `changeOf`, handed in: an import here would split the tooltip's module off every chart's chunk. */
  percentOf: typeof changeOf
  /** Told whether a read-out stands on the plot: the tooltip hides only then. */
  onShown: (shown: boolean) => void
}

function ZoomButton(props: {
  zoom: ChartZoomTarget
  days: { from: string; to: string }
  done: () => void
}): ReactElement {
  const t = useMessages(charts)
  const { zoom } = props
  const [, setValue] = zoom.useValue()
  return (
    <button
      type="button"
      className="cursor-pointer self-end rounded-ctrl border border-border px-2 py-0.5 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
      onClick={(event) => {
        // The button goes with the read-out: the keys stay on the chart.
        event.currentTarget
          .closest('[data-basalt-chart]')
          ?.querySelector<HTMLElement>('[tabindex="0"]')
          ?.focus({ preventScroll: true })
        setValue({ preset: 'custom', ...props.days })
        props.done()
      }}
    >
      {t('charts.compareZoom')}
    </button>
  )
}

export function RangeCompare<D>(props: RangeCompareProps<D>): ReactElement {
  const { data, series, colors, hidden, y, y2, zoom, slot, percentOf, onShown, ...brush } = props
  const { locale } = useIntl()
  const { range, values, geometry, draft, setDraft, format } = brush
  const t = useMessages(charts)
  const f = useFormat()
  const buckets = bucketsOf(values, range.snap?.bind(range))
  const span = spanOfValue(buckets, draft ?? range.value)
  const xs = span === null ? [] : buckets.slice(span[0], span[1] + 1).flatMap((b) => b.xs as Date[])
  // Not `Math.min(...times)`: a spread of a long series overflows the argument limit.
  const times = xs.map((d) => d.getTime()).toSorted((a, b) => a - b)
  const from = new Date(times[0] ?? 0)
  const to = new Date(times.at(-1) ?? 0)
  // The first three shown series; a band is a pair of values and reads as none.
  const read = series
    .map((s, i) => ({ s, color: colors[i]?.color ?? 'var(--basalt-ink-muted)' }))
    .filter(({ s }) => !hidden.has(s.key) && s.mark !== 'band')
    .slice(0, 3)
  const dates = new Map(data.map((d, i) => [d, values[i] as Date]))
  const at = (d: D): Date => dates.get(d) as Date

  const rows =
    span === null
      ? []
      : read.flatMap(({ s, color }) => {
          // A band is filtered out above, so every series left reads its `y`.
          const value = (asGiven(s) as Extract<Series<D>, { y: unknown }>).y
          const stats = rangeStats(data, at, value, from, to)
          if (stats === null || stats.change === null || stats.mean === null) return []
          const last = data.find((d) => at(d).getTime() === stats.to.getTime()) as D
          const axis = (s.axis === 'right' ? y2 : y)?.format
          const write = (v: number): string => s.format?.(v, last) ?? axis?.(v) ?? f.number(v)
          const sign = stats.change > 0 ? '+' : stats.change < 0 ? '−' : '±'
          // The tooltip's own percent (a multiple past tenfold); none from a zero start.
          const relative = percentOf(stats.end as number, stats.start as number, locale)
          const percent = relative === undefined ? '' : ` (${relative.text})`
          return [
            {
              key: s.key,
              label: s.label,
              color,
              change: `${sign}${write(Math.abs(stats.change))}${percent}`,
              mean: t('charts.compareMean', write(stats.mean)),
            },
          ]
        })

  let [first, last] = [from.getTime(), to.getTime()]
  if (slot !== undefined) {
    for (const d of data) {
      const time = at(d).getTime()
      if (time < from.getTime() || time > to.getTime()) continue
      const [start, end] = slot(d)
      first = Math.min(first, start)
      // The end is exclusive: a slot ending at midnight does not reach the next day.
      last = Math.max(last, end - 1)
    }
  }
  const days = zoomDays(new Date(first), new Date(last))
  const shown = xs.length > 0 && geometry !== null
  useEffect(() => {
    onShown(shown)
    return () => onShown(false)
  }, [shown, onShown])

  // On the half of the plot the stretch is not in.
  const middle = times.length === 0 ? 0 : geometry?.fraction(new Date((+from + +to) / 2) as ChartX)
  const atStart = (middle ?? 0) > 0.5
  const place: CSSProperties | undefined = geometry
    ? {
        position: 'absolute',
        top: geometry.y + 4,
        maxWidth: geometry.width - 8,
        pointerEvents: 'auto',
        ...(atStart
          ? { left: geometry.x + 4 }
          : { right: `calc(100% - ${geometry.x + geometry.width - 4}px)` }),
      }
    : undefined

  return (
    <>
      <RangeBrush {...brush} />
      {span !== null && shown && (
        <fieldset
          aria-label={t('charts.compare')}
          data-range-readout=""
          className="m-0 flex min-w-0 flex-col gap-1 rounded-card border border-border bg-popover p-2 text-xs text-popover-foreground tabular-nums shadow-md"
          style={place}
        >
          <span className="text-muted-foreground" data-range-dates="">
            {describeSpan(buckets, span, {
              format,
              f,
              words: rangeWords(t),
            })}
          </span>
          {rows.map((row) => (
            <span key={row.key} className="flex flex-wrap items-center gap-x-2" data-range-row="">
              <span aria-hidden className="size-2 rounded-full" style={{ background: row.color }} />
              <span>{row.label}</span>
              <span className="font-medium" data-range-change="">
                {row.change}
              </span>
              <span className="text-muted-foreground" data-range-mean="">
                {row.mean}
              </span>
            </span>
          ))}
          {zoom !== undefined && days !== null && (
            <ZoomButton
              zoom={zoom}
              days={days}
              done={() => {
                setDraft(null)
                range.onChange(null)
              }}
            />
          )}
        </fieldset>
      )}
    </>
  )
}
