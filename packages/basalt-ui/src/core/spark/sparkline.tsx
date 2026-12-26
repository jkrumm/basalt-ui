import { useId } from 'react'
import type { ThresholdEdge } from './threshold-name'
import { thresholdNameEdge } from './threshold-name'
import type { ReactElement } from 'react'
import { cn } from '../cn'
import { MARK_FULL } from '../mark-tone'
import { capValues, sparkGeometry } from './compile-spark'
import type { SparkGeometry } from './compile-spark'
import type { SparkThreshold, SparklineProps } from '../mark-types'
import {
  LABEL_ROW,
  LINE_CAP,
  OFF_SCALE_CARET,
  PLOT_INSET,
  SparkFrame,
  announceOf,
  meanOf,
  pool,
  readoutOf,
  summaryOf,
  tipOf,
  toRows,
  useSparkFormat,
} from './sparkline-shared'
import type { Row, SparkText } from './sparkline-shared'
import type { Tone } from '../ports'
import type { Format } from '../format'
import { mark } from '../../core/messages/mark'
import { useMessages } from '../../core/messages/use-messages'

/** The y inset of a `'fill'` plot, in the 100-unit viewBox: the dot clears the box at the extremes. */
const FILL_INSET = 5
const FILL_UNITS = 100
/** The unit width a plot is drawn in when `width` is not given: the box stretches it. */
const FLUID_UNITS = 100
/** The now dot's radius, px: a 6 px dot on the last point, so the line runs in from each edge by it. */
const DOT_RADIUS = 3
/** A horizontal place on the plot as CSS: `x` of `plotW` units, kept `DOT_RADIUS` px in from each edge. */
const xAcross = (x: number, plotW: number): string =>
  `calc(${DOT_RADIUS}px + ${(x / plotW).toFixed(4)} * (100% - ${2 * DOT_RADIUS}px))`
/** The room over the plot an off-scale caret takes: px, and units of a `'fill'` plot's 100. */
const CARET_ROOM = 6
const FILL_CARET_ROOM = 8
/**
 * The strength the line keeps round a stepped point: the kinds' `DIMMED`, restated so the sparkline
 * does not pull the chart theme (and the token table) into its bundle.
 */
const DIMMED = 0.5
/** The comparison line's share of the muted ink: it reads under the series' own line. */
const COMPARE_INK = 0.45
/** The smallest plot, px, that names its threshold. */
const LABELLED_PLOT = 40
/** A threshold name's text: 11 px (text-micro), about 0.62 em a glyph, 4 px off its rule. */
const NAME_PX = 11
const NAME_CHAR_EM = 0.62
const NAME_AIR = 4
/**
 * The plot a fluid sparkline is estimated at, px wide and tall, for the name's box. The name's share of a
 * plot is taken on the narrow side (a smaller plot makes it a larger share), so a crossing is not missed on a
 * plot near the narrowest a sparkline is drawn at. An estimate: the real width needs layout.
 */
const ASSUMED_FLUID_PX = 100
const ASSUMED_FILL_PX = 60
/** The line and the area's ink per tone: the svg stays muted, so only these elements take the tone. */
const SPARK_INK: Readonly<Record<Tone, string>> = {
  neutral: 'text-muted-foreground',
  accent: 'text-brand',
  good: 'text-good',
  warn: 'text-warn',
  bad: 'text-bad',
  info: 'text-info',
}
/** The now dot's fill per tone, behind the host's `--basalt-spark-now` override. */
const SPARK_NOW: Readonly<Record<Tone, string>> = {
  neutral: 'var(--color-foreground)',
  accent: 'var(--basalt-brand)',
  good: 'var(--basalt-good)',
  warn: 'var(--basalt-warn)',
  bad: 'var(--basalt-bad)',
  info: 'var(--basalt-info)',
}

const isFinite = (v: number | null): v is number => v !== null && Number.isFinite(v)

const n2 = (v: number): number => Math.round(v * 100) / 100

/** Whether a value breaks the rule: a gap never does, and the rule's own value judges it. */
const breaks = (rule: SparkThreshold, v: number | null): boolean =>
  v !== null && (rule.breach === 'above' ? v > rule.value : v < rule.value)

/** The runs of consecutive `true` flags, as their indices. */
function runsOf(flags: readonly boolean[]): number[][] {
  const out: number[][] = []
  let run: number[] = []
  flags.forEach((hit, i) => {
    if (hit) {
      run.push(i)
      return
    }
    if (run.length > 0) out.push(run)
    run = []
  })
  if (run.length > 0) out.push(run)
  return out
}

const joined = (summary: string, past: string | null): string =>
  past === null ? summary : `${summary}. ${past}`

/** The runs of consecutive entries that carry the same run id; an entry with none ends one. */
function groupsOf(ids: readonly (number | undefined)[]): number[][] {
  const out: number[][] = []
  let run: number[] = []
  ids.forEach((id, i) => {
    if (id !== undefined && run.length > 0 && ids[run[0]!] === id) {
      run.push(i)
      return
    }
    if (run.length > 0) out.push(run)
    run = id === undefined ? [] : [i]
  })
  if (run.length > 0) out.push(run)
  return out
}

/**
 * How long the series was past its rule, joined to its summary: the time between the first and the
 * last sample of each run when every breaching sample carries a date, else the share of its samples.
 * `runs` are the series' own, never the pooled drawing's.
 */
function pastRuleOf(
  rows: readonly Row[],
  runs: readonly (readonly number[])[],
  rule: SparkThreshold,
  fmt: (v: number) => string,
  f: Format,
  t: SparkText,
): string | null {
  if (runs.length === 0) return null
  const ms = runs.reduce(
    (sum, run) => {
      const from = rows[run[0]!]!.at
      const to = rows[run.at(-1)!]!.at
      // One undated breach leaves the whole figure out: a partial time would understate it.
      return sum === null || from === null || to === null
        ? null
        : sum + Math.max(0, to.getTime() - from.getTime())
    },
    0 as number | null,
  )
  if (ms !== null && ms > 0)
    return t('mark.pastRuleFor', rule.breach, fmt(rule.value), f.duration(ms, 'words'))
  const known = rows.filter((r) => r.v !== null).length
  const share = runs.reduce((sum, run) => sum + run.length, 0) / known
  return t('mark.pastRuleShare', rule.breach, fmt(rule.value), f.percent(share, { digits: 0 }))
}

/**
 * A quiet inline trend: a neutral line, or an area that fades to nothing, with the now dot on the
 * last point. Hand SVG, no engine. A hover (or the keys, with `axisLabels`) shows the point's name over its
 * value in a tooltip, as the chart kinds do; `tooltip={false}` leaves it out. Without `axisLabels` it is an image with a name and
 * no tab stop; with them it is a chart host: the arrow keys, Home and End (or a pointer) move a readout
 * of the point's x and y (`18 · W41`: its `label`, else its day, else its place, `#8`) into the label
 * row's middle slot, a polite live region reads each step, the line dims round the point and a guide
 * crosses it to both edges. `cap` holds an outlier on the top edge under an
 * off-scale caret. `compare` draws a second series in muted ink on the same scale; `threshold` draws a
 * dashed rule, names it where the plot is 40 px or taller, draws a run of breaching samples as that stretch of the line in the rule's tone and dots a breach between two that are not, and its summary says how long the series was past it. With a `focus`
 * (`useChartFocus` over the same items) the points walk the page's one focus, and a held run (a table row that stands for several points) is a band over them. `tone` paints the line, its area and the now dot in a status tone (default `neutral`, the muted ink);
 * a host may still set `--basalt-spark-now` to recolor the dot. `sentence` says what the line shows and is its name; the drawing is hidden
 * from it.
 *
 * @useWhen a card, a table row or a strip shows the trend of one metric in a small box
 * @neverWhen the reader needs axes, a legend or several series (use a line chart)
 * @instead Lines, StatCard, MiniBars
 *
 * @example
 * <Sparkline points={perDay} height={72} axisLabels={['Mon', 'Today', 'Sun']} sentence="Shipped per day, 41 this week" />
 * <Sparkline
 *   points={hours}
 *   compare={yesterday}
 *   threshold={{ value: 99.5, label: 'SLO 99.5%', breach: 'below' }}
 *   height={56}
 *   sentence="Success rate against the 99.5% objective, below it in 7 of 24 hours"
 * />
 * <Sparkline
 *   points={weeks.map((w) => ({ value: w.hours, label: w.name }))}
 *   cap={12}
 *   height={56}
 *   axisLabels={['W41', 'Time in queue', 'W52']}
 *   sentence="Time in queue per week"
 * />
 */
export function Sparkline(props: SparklineProps): ReactElement {
  return <SparklineView {...props} />
}

/** `Sparkline` with the reading handed out, for a table cell that writes it beside the line. */
export function SparklineView(
  props: SparklineProps & { onRead?: ((reading: string | null) => void) | undefined },
): ReactElement {
  const t = useMessages(mark)
  const { points, height, width, form = 'line', reference, cap, axisLabels, format } = props
  const { compare, threshold, focus } = props
  const tone = props.tone ?? 'neutral'
  const gradient = useId().replaceAll(':', '')
  const { f, fmt } = useSparkFormat(format)
  // A shared focus indexes the points as given, so they are not pooled under it.
  const pooled = (series: readonly Row[]): readonly Row[] =>
    focus === undefined ? pool(series, LINE_CAP, 'line') : series
  const all = toRows(points)
  const rows = pooled(all)
  const { values, over } = capValues(
    rows.map((r) => r.v),
    cap,
  )
  // The comparison is read at the places the points kept, so pooling never moves one against the other.
  const compareRows = compare === undefined ? undefined : toRows(compare)
  const before: readonly Row[] =
    compareRows === undefined
      ? []
      : rows.map((r) => compareRows[r.n - 1] ?? { v: null, at: null, label: null, n: r.n })
  const beforeValues = capValues(
    before.map((r) => r.v),
    cap,
  ).values

  const fill = height === 'fill'
  const plotH = fill ? FILL_UNITS : Math.max(1, height - (axisLabels === undefined ? 0 : LABEL_ROW))
  const plotW = width === undefined ? FLUID_UNITS : Math.max(1, width - 2 * PLOT_INSET)
  // The mean is the series', not the pooled points'.
  const refValue = reference === 'mean' ? meanOf(all) : reference
  const refEnds =
    typeof refValue === 'object'
      ? [refValue.min, refValue.max]
      : refValue === undefined
        ? []
        : [refValue]
  // A reference above the cap would stretch the plot past it again: a lone line there is not drawn,
  // and a range's end is held at the cap so its band still reaches the top edge.
  const held =
    cap === undefined
      ? refEnds
      : refEnds.length === 2
        ? refEnds.map((v) => Math.min(v, cap))
        : refEnds.filter((v) => v <= cap)
  const refs = held.every(Number.isFinite) ? held : []
  const limit =
    threshold !== undefined && Number.isFinite(threshold.value)
      ? Math.min(threshold.value, cap ?? Number.POSITIVE_INFINITY)
      : undefined
  const geometry = (series: typeof values, other: typeof values): SparkGeometry => {
    // Both lines share one y domain: each takes the other's values, the references and the limit.
    const shared = [...refs, ...(limit === undefined ? [] : [limit]), ...other.filter(isFinite)]
    return sparkGeometry({
      values: series,
      width: plotW,
      height: plotH,
      padY: fill ? FILL_INSET : PLOT_INSET,
      padTop: over.length === 0 ? 0 : fill ? FILL_CARET_ROOM : CARET_ROOM,
      ...(shared.length === 0 ? {} : { reference: shared }),
    })
  }
  const g = geometry(values, beforeValues)
  const compared = before.length === 0 ? null : geometry(beforeValues, values)
  // The rule's own value judges a breach; `limit`, held at the cap, only places the line. The series'
  // own runs of breaches (pooling never decides one) are one toned stretch of the line where two or
  // more of the drawn points fall in a run, and a dot where only one does.
  const seriesRuns =
    threshold === undefined || limit === undefined
      ? []
      : runsOf(all.map((r) => breaks(threshold, r.v)))
  const runOf = new Map(seriesRuns.flatMap((run, k) => run.map((i) => [all[i]!.n, k] as const)))
  // Pooling keeps a bucket's peak and dip, so on a series past 240 points a short run can fall
  // under a higher breach in its bucket and draw nothing; the summary still reads the series.
  const drawn = groupsOf(rows.map((r) => runOf.get(r.n)))
  // A run of two or more samples stays a stretch even where pooling kept one of its points.
  const lone = (run: readonly number[]): boolean =>
    seriesRuns[runOf.get(rows[run[0]!]!.n)!]!.length === 1
  const stretches = drawn.filter((run) => !lone(run))
  const breaches = drawn.filter(lone).flat()
  const breachTone = threshold?.tone ?? 'warn'
  // The stretch of a run through the drawn points it kept. Where pooling kept one, the stretch runs
  // half a step to each neighbour on the line, so a run is never a zero-length stroke.
  const stretchOf = (run: readonly number[]): string => {
    const here = (i: number): { x: number; y: number } => ({ x: g.x(i), y: g.y(values[i]!) })
    const points = run.map(here)
    if (run.length === 1) {
      const i = run[0]!
      for (const j of [i - 1, i + 1]) {
        if (values[j] === undefined || values[j] === null) continue
        const from = here(i)
        const to = here(j)
        const half = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
        if (j < i) points.unshift(half)
        else points.push(half)
      }
    }
    const path = points.map((p, k) => `${k === 0 ? 'M' : 'L'}${n2(p.x)},${n2(p.y)}`).join('')
    return points.length === 1 ? `${path}h0` : path
  }
  const stretchPath = stretches.map(stretchOf).join('')
  // The rule's name needs room off the line: a table cell's box holds the line and the dots only.
  const named = fill || plotH >= LABELLED_PLOT
  // The name sits on the side of the rule with more room.
  const nameBelow = limit !== undefined && g.y(limit) < plotH / 2
  // The name's box is estimated in px and mapped onto the plot's units: a fluid plot is taken as
  // ASSUMED_FLUID_PX wide, a plot with a set height is already in px.
  const pxToX = (px: number): number =>
    typeof width === 'number' ? px : (px * plotW) / ASSUMED_FLUID_PX
  const pxToY = (px: number): number => (fill ? (px * plotH) / ASSUMED_FILL_PX : px)
  const nameEdge: ThresholdEdge =
    threshold === undefined || limit === undefined
      ? 'start'
      : (thresholdNameEdge({
          points: values.map((v, i) =>
            v === null || v === undefined ? null : { x: g.x(i), y: g.y(v) },
          ),
          ruleY: g.y(limit),
          plotWidth: plotW,
          textWidth: pxToX([...threshold.label].length * NAME_PX * NAME_CHAR_EM),
          textHeight: pxToY(NAME_PX),
          air: pxToY(NAME_AIR),
          below: nameBelow,
        }) ?? 'start')
  const reading = (row: Row | undefined, i: number, say: typeof readoutOf): string => {
    const own = say(row, fmt, f)
    const other = before[i]?.v
    return other === null || other === undefined ? own : t('mark.comparedWith', own, fmt(other))
  }
  const pastRule =
    threshold === undefined ? null : pastRuleOf(all, seriesRuns, threshold, fmt, f, t)
  const summary = props.summary ?? joined(summaryOf(all, fmt, t), pastRule)
  const place = (i: number): { x: number; y: number } | null => {
    const v = values[i]
    return v === null || v === undefined ? null : { x: g.x(i), y: g.y(v) }
  }

  return (
    <SparkFrame
      slot="sparkline"
      ariaLabel={props.sentence}
      summary={summary}
      focus={focus}
      onRead={props.onRead}
      height={height}
      width={width}
      axisLabels={axisLabels}
      rows={rows}
      tooltip={props.tooltip}
      tip={(row) => ({
        title: tipOf(row, fmt, f).title,
        value: reading(row, rows.indexOf(row!), (r, fm, ff) => tipOf(r, fm, ff).value),
      })}
      xOf={(index, plot) => {
        const box = plot.getBoundingClientRect()
        const share = rows.length <= 1 ? 1 : index / (rows.length - 1)
        return box.left + DOT_RADIUS + share * Math.max(0, box.width - 2 * DOT_RADIUS)
      }}
      readout={(row) => reading(row, rows.indexOf(row!), readoutOf)}
      announce={(row) => reading(row, rows.indexOf(row!), (r, fm, ff) => announceOf(r, fm, ff, t))}
      indexAt={(clientX, plot) => {
        const box = plot.getBoundingClientRect()
        const reach = box.width - 2 * DOT_RADIUS
        const fraction = reach <= 0 ? 1 : (clientX - box.left - DOT_RADIUS) / reach
        return Math.min(rows.length - 1, Math.max(0, Math.round(fraction * (rows.length - 1))))
      }}
    >
      {(focused, span) => {
        // A held run has no one point in focus: it draws as a band over its days, as `Lines` draws it.
        const active = span === null ? focused : null
        const now = active === null ? g.last : place(active)
        // A stepped point is the mark in focus: the line dims round it, as a chart kind dims the rest.
        const dim = active === null ? 1 : DIMMED
        const guideX = active === null ? null : g.x(active)
        const guideY = now === null || active === null ? null : now.y
        return (
          <>
            <svg
              aria-hidden="true"
              focusable="false"
              viewBox={`0 0 ${plotW} ${plotH}`}
              preserveAspectRatio="none"
              // An svg is a replaced element: both sizes are set, or its height follows the viewBox's ratio.
              style={{ left: `${DOT_RADIUS}px`, width: `calc(100% - ${2 * DOT_RADIUS}px)` }}
              className="absolute top-0 h-full overflow-visible text-muted-foreground"
            >
              {form === 'area' && (
                <>
                  <defs className={SPARK_INK[tone]}>
                    <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="currentColor" stopOpacity="0.22" />
                      <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={g.area} fill={`url(#${gradient})`} fillOpacity={dim} stroke="none" />
                </>
              )}
              {span === null ? null : (
                <rect
                  data-slot="spark-span"
                  x={g.x(span[0])}
                  y={0}
                  width={Math.max(g.x(span[1]) - g.x(span[0]), 1)}
                  height={plotH}
                  className="fill-selected"
                />
              )}
              {guideX === null ? null : (
                <line
                  data-slot="spark-guide"
                  x1={guideX}
                  x2={guideX}
                  y1={0}
                  y2={plotH}
                  stroke="currentColor"
                  strokeOpacity={DIMMED}
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              )}
              {guideY === null ? null : (
                <line
                  data-slot="spark-guide-y"
                  x1={0}
                  x2={plotW}
                  y1={guideY}
                  y2={guideY}
                  stroke="currentColor"
                  strokeOpacity={DIMMED}
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              )}
              {compared !== null && (
                <path
                  data-slot="spark-compare"
                  d={compared.line}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={COMPARE_INK}
                  strokeWidth={1}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              )}
              {limit !== undefined && (
                <line
                  data-slot="spark-threshold"
                  x1={0}
                  x2={plotW}
                  y1={g.y(limit)}
                  y2={g.y(limit)}
                  stroke="currentColor"
                  strokeWidth={1}
                  strokeDasharray="4 3"
                  vectorEffect="non-scaling-stroke"
                />
              )}
              {refs.length === 2 && (
                <rect
                  data-slot="spark-band"
                  x={0}
                  y={Math.min(g.y(refs[0]!), g.y(refs[1]!))}
                  width={plotW}
                  height={Math.abs(g.y(refs[0]!) - g.y(refs[1]!))}
                  className="fill-line"
                  fillOpacity={0.25}
                />
              )}
              {refs.map((v, i) => (
                <line
                  key={i}
                  data-slot="spark-reference"
                  x1={0}
                  x2={plotW}
                  y1={g.y(v)}
                  y2={g.y(v)}
                  className="stroke-line"
                  strokeWidth={1}
                  strokeDasharray="2 3"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              <path
                data-slot="spark-line"
                data-tone={tone}
                className={SPARK_INK[tone]}
                d={g.line}
                fill="none"
                stroke="currentColor"
                strokeOpacity={dim}
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              {stretchPath === '' ? null : (
                <path
                  data-slot="spark-breach-run"
                  data-tone={breachTone}
                  className={SPARK_INK[breachTone]}
                  d={stretchPath}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={dim}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>
            {limit !== undefined && threshold !== undefined && named && (
              <span
                data-slot="spark-threshold-label"
                className={cn(
                  'pointer-events-none absolute max-w-full truncate text-micro leading-none text-muted-foreground',
                  nameEdge === 'end' ? 'end-0' : 'start-0',
                  nameBelow ? 'mt-1' : '-translate-y-full pb-1',
                )}
                style={{ top: `${(g.y(limit) / plotH) * 100}%` }}
              >
                {threshold.label}
              </span>
            )}
            {breaches.map((i) => (
              <span
                key={i}
                data-slot="spark-breach"
                data-tone={breachTone}
                className={cn(
                  'pointer-events-none absolute size-1.5 -translate-1/2 rounded-full',
                  MARK_FULL[breachTone],
                )}
                style={{
                  left: xAcross(g.x(i), plotW),
                  top: `${(g.y(values[i]!) / plotH) * 100}%`,
                }}
              />
            ))}
            {over.map((i) => (
              <span
                key={i}
                data-slot="spark-caret"
                aria-hidden="true"
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-full text-[6px] leading-none text-muted-foreground"
                style={{
                  left: xAcross(g.x(i), plotW),
                  top: `${(g.y(cap ?? 0) / plotH) * 100}%`,
                }}
              >
                {OFF_SCALE_CARET}
              </span>
            ))}
            {now === null ? null : (
              <span
                data-slot="spark-now"
                aria-hidden="true"
                className="pointer-events-none absolute size-1.5 -translate-1/2 rounded-full"
                style={{
                  left: xAcross(now.x, plotW),
                  top: `${(now.y / plotH) * 100}%`,
                  background: `var(--basalt-spark-now, ${SPARK_NOW[tone]})`,
                }}
              />
            )}
          </>
        )
      }}
    </SparkFrame>
  )
}
