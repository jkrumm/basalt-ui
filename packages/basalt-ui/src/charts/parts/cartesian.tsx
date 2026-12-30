/**
 * `CartesianChart` — the one cartesian rung of v3 (`charts/contract.ts`): `Series` is a union by
 * `mark` (line, bar, dot), a series carries only closed vocabulary (`weight`, `dash`, a `{ light,
 * dark }` color), and `label` is required. `Lines` and `Bars` are this component with the series
 * narrowed.
 *
 * Three layers, composed here and nowhere else: the width hook (`../sizing`), the bare engine mount
 * in its CSS-owned box (`../host`, `../box`), and the chrome (legend, placeholders, the hidden
 * summary and data table) around both. The compiler is `../core/compile`; `seams.ts` holds the
 * spec rewrites every chart passes through before it compiles.
 *
 * @useWhen a metric needs a time or category chart, or a mix of lines, bars and dots
 * @neverWhen the chart is a tiny inline trend (use Sparkline) or a one-value readout (use a StatCard)
 */
import { whenSelected } from '@tanstack/charts/selection'
import { areaY } from '@tanstack/charts/area'
import { dot } from '@tanstack/charts/dot'
import { decorative } from '@tanstack/charts/mark/decorative'
import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { useIntl } from '../../core/provider-props'
import type { Verdict } from '../../core/ports'
import { BASALT } from '../../tokens'
import { inStillSubtree } from '../../common/motion-still'
import { useCardHidden, useInChartCard } from '../card-context'
import {
  compileCartesian,
  dayGranular,
  defaultNumberFormat,
  refLegendSeries,
  utcHeaderDate,
  zoneLegendSeries,
} from '../core/compile'
import type { CartesianDefinition } from '../core/compile'
import { labelTieMarks } from '../core/label-ties'
import { samePlots } from '../core/plot-context'
import type { PlotSizes } from '../core/plot-context'
import { ChartEngine, idPrefixOf } from '../host'
import legendClasses from '../chart-legend.module.css'
import { ChartLegend, isolatableKeys, isolatedKeys, legendEntries, toggledKeys } from '../legend'
import { useChartSize, useServerFrame } from '../sizing'
import { ChartPlaceholder, resolveChartState } from '../state'
import { rowX } from '../types'
import type { ChartMarks, ChartSeries, ChartX, PlotContext } from '../types'
import type {
  CartesianChartBase,
  CartesianChartProps,
  ChartName,
  ChartStretch,
  ChartZone,
  CustomMarks,
  LegendEntry,
  Paint,
  Series,
} from '../contract'
import { takeLabelTies } from '../label-obstacles'
import { PaneGutterContext } from '../pane-gutter'
import { PaneToolsContext } from '../pane-tools'
import { RangeContext } from '../range-context'
import type { RangeGeometry } from './range-brush'
import { changeOf } from '../core/rich-tooltip'
import { chunk, useChunk } from '../../core/use-chunk'
import { applySeams } from '../seams'
import {
  asMarks,
  customPlot,
  seriesValue,
  toChartState,
  toEngineSpec,
  toneInk,
  SWATCH_MARK,
} from './cartesian-adapt'
import { chartSelection, indexMap, withSelection } from './cartesian-selection'
import { barMarks, floorIsZero, shadeBars } from './bars-marks'
import type { LabelBox } from '../chart-labels'
import { markValues } from './mark-values'
import { nowDot, stepLine, stepRows } from './slot-marks'
import { useEventMarks } from './event-marks'
import { slotsOf } from '../core/slots'
import { cursorDots, dimmedPaint, emphasis, focusedPaint, isReduced, linePaint } from '../marks'
import { asGiven, mirrorUnder } from './bars-under'
import { onCanvas, useCanvasPaint, wantsCanvas } from '../canvas'
import { chartCurve } from '../core/curves'
import { CV } from '../core/theme'
import { FocusWrap, useCursorFocus, useFocusHandle } from '../focus'
import type { BarLayout } from './bars-marks'
import { AUTO_END_LABELS, lastIsPlaceable, lineMarks } from './lines-marks'
import { END_LABEL_MIN_PLOT_PX, phoneNamesFit } from '../labels'
import type { LinesNaming } from '../labels'
import { plainMessages, useMessages } from '../../core/messages/use-messages'
import type { Translate } from '../../core/messages/use-messages'
import { useText } from '../../core/messages/use-text'
import { mark } from '../../core/messages/mark'
import { charts } from '../../core/messages/charts'
import { common } from '../../core/messages/common'

/** The pointer and keyboard layer of `range`: a chunk only a chart that takes one asks for. */
const BRUSH = chunk(() => import('./range-brush'))
const COMPARE = chunk(() => import('./range-compare'))
/** The most points a `table` renders: past it the table is a wall, not an alternative. */
export const TABLE_MAX_POINTS = 200

/** A band's fill opacity: the range reads as ground under the lines that bound it. */
const BAND_OPACITY = 0.22

/** The legend key of one paint state of a series. */
const stateKey = (series: string, v: Verdict): string => `${series}~${v.tone}~${v.label}`

/** A series' paint, when it has one: dot and bar series take it. */
const paintOf = <D,>(s: Series<D>): Paint<D> | undefined =>
  s.mark === 'dot' || s.mark === 'bar' ? s.paint : undefined

/** The distinct states a series' paint names over the data, in data order. */
function paintStates<D>(data: readonly D[], paint: Paint<D>): Verdict[] {
  const seen = new Map<string, Verdict>()
  for (const d of data) {
    const v = paint(d)
    if (v !== undefined && !seen.has(`${v.tone}~${v.label}`)) seen.set(`${v.tone}~${v.label}`, v)
  }
  return [...seen.values()]
}

/** `Scatter`'s marks with a legend entry of their own: drawn while the reader leaves the entry on. */
export type PlotLayer<D> = {
  key: string
  label: string
  /** The entry's swatch color, as CSS. */
  color: string
  swatch: NonNullable<LegendEntry['swatch']>
  draw: CustomMarks<D>
}

/** `Scatter`'s per-point look of a dot series. */
export type DotLook<D> = {
  opacity?: ((d: D) => number) | undefined
  hollow?: ((d: D) => boolean) | undefined
}

/** A ring's line, px; its radius gives up half of it, so it ends where a filled dot does. */
const HOLLOW_STROKE = 1.5

/** What the plot is handed: the public props, or a kind's own, past the either-or of x and series. */
type PlotInput<D> = CartesianChartBase<D> & ChartName

/** Kind-only switches the public props never carry: `Lines` and `Bars` set them, a bare chart has none. */
export type PlotOptions<D = never> = {
  /** Bar stacking. Default `'stacked'`. */
  layout?: BarLayout
  /** `Waterfall`: every bar floats from `base` and takes `fill` per datum. */
  floating?: { base: (d: D) => number; fill: (d: D) => string } | undefined
  /** `RangeNavigator`: engine controls (the brush) on a plot with no y axis. */
  controls?: CartesianDefinition['controls'] | undefined
  /** Who names the lines: end labels or the legend. Default `'auto'`. */
  naming?: LinesNaming | undefined
  /** `Scatter`: focus the point nearest in both dimensions; `y` reads a datum's plotted y. */
  nearest?: { y: (d: D) => number | null; descending: boolean } | undefined
  /** `Scatter`'s `x.readout: false`: the focused x is not written on the axis. */
  xReadout?: false | undefined
  /** `Scatter`'s `marks`: custom marks drawn under the series' own. */
  underlay?: PlotInput<D>['marks']
  /** `Scatter`'s legend-carrying marks, drawn over `underlay` and under the series. */
  layers?: readonly PlotLayer<D>[] | undefined
  dotLook?: DotLook<D> | undefined
  /** The data table's row names (`Scatter`'s points); the x value is then a column of its own. */
  rowName?: ((d: D) => string) | undefined
}

/** The shortest chart box, px, that can hold a plot of `END_LABEL_MIN_PLOT_PX` under its x axis. */
const END_LABEL_MIN_HEIGHT = END_LABEL_MIN_PLOT_PX + 40

// A size container: the legend picks none/dots/chips from this box's width in CSS, so the server
// HTML already carries the right one (`chart-legend.module.css`).
const rootStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  // `width: 100%` because a size container cannot take its width from its content.
  width: '100%',
  minWidth: 0,
  containerType: 'inline-size',
}

const END_INSET: CSSProperties = { paddingInlineEnd: 'var(--basalt-chart-legend-inset, 0px)' }

// In a card the plot sits on the inset: the hover's axis labels wear its color as their halo.
const cardRootStyle = { ...rootStyle, '--basalt-chart-guide-halo': CV.inset } as CSSProperties

// Visually hidden, still in the accessibility tree: the summary and the data table.
const srOnly: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
}

/** The previous object while every field is `Object.is`-equal: a one-dependency memo key. */
function useShallowStable<V extends Record<string, unknown>>(next: V): V {
  const [kept, setKept] = useState(next)
  const same = [...new Set([...Object.keys(kept), ...Object.keys(next)])].every((k) =>
    Object.is(kept[k], next[k]),
  )
  // Render-phase setState: React re-renders at once with `kept` replaced, no effect, no stale frame.
  if (!same) setKept(next)
  return same ? kept : next
}

/**
 * Whether a redraw glides (`morph`): from a change of what the chart shows until its next resize.
 * The mount and a resize recompile the definition on the measured plot, which must not move.
 */
function useGlide(content: object, size: string): boolean {
  const [seen, setSeen] = useState({ content, size, glide: false })
  if (seen.content !== content) setSeen({ content, size, glide: true })
  else if (seen.size !== size) setSeen({ content, size, glide: false })
  return seen.glide
}

const finite = (v: number | null): v is number => v !== null && Number.isFinite(v)

/** The most categories the summary of a `colorOf` bar series names; past it, the range reads better. */
const SUMMARY_MAX_CATEGORIES = 12

/**
 * The text a chart states for assistive technology when `summary` is not given: the first series'
 * range and last value, or, for a bar series with `colorOf` (its x values are categories), each
 * category with a non-zero value. Honest about an empty series rather than inventing a number.
 */
export function autoSummary<D>(
  props: Pick<PlotInput<D>, 'data' | 'series'> & Partial<Pick<PlotInput<D>, 'x'>>,
  locale?: string,
  text: Translate<typeof charts> = plainMessages(charts),
): string {
  const drawn = props.series.find((s) => s.failed !== true)
  if (drawn === undefined) return ''
  const first = asGiven(drawn)
  // A loop, not `Math.min(...values)`: a spread of a large series overflows the argument limit.
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  let last: number | undefined
  const valueOf = seriesValue(first)
  const { x } = props
  const byCategory = first.mark === 'bar' && first.colorOf !== undefined && x !== undefined
  const named: string[] = []
  let nonZero = 0
  for (const d of props.data) {
    const v = valueOf(d)
    if (!finite(v)) continue
    if (v < min) min = v
    if (v > max) max = v
    last = v
    if (!byCategory || v === 0 || ++nonZero > SUMMARY_MAX_CATEGORIES) continue
    const at = x.value(d)
    const value = first.format?.(v, d) ?? defaultNumberFormat(v, locale)
    named.push(`${x.format ? x.format(at) : xLabel(at)} ${value}`)
  }
  if (last === undefined) return text('charts.seriesNoData', first.label)
  if (nonZero > 0 && nonZero <= SUMMARY_MAX_CATEGORIES) {
    const list = new Intl.ListFormat(locale, { type: 'unit' }).format(named)
    return text('charts.seriesCategories', first.label, list)
  }
  const fmt = (v: number): string =>
    first.format?.(v, props.data[0] as D) ?? defaultNumberFormat(v, locale)
  return text('charts.seriesSummary', first.label, fmt(min), fmt(max), fmt(last))
}

const xLabel = (v: ChartX): string => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v))

/** What a screen reader hears for a focused datum: its x, then each series and its value. */
function sentenceOf<D>(
  d: D,
  x: PlotInput<D>['x'],
  series: PlotInput<D>['series'],
  axes: { left: PlotInput<D>['y']; right: PlotInput<D>['y2'] },
  between: (from: string, to: string) => string,
  locale: string,
  /** The box header's rule: a day-granular x is named by its date alone. */
  dayOnly: boolean,
  tooltip: PlotInput<D>['tooltip'],
): string {
  const at = x.value(d)
  const values = series.flatMap((s) => {
    const v = s.failed === true || s.tooltip === false ? null : seriesValue(s)(d)
    if (v === null || !Number.isFinite(v)) return []
    const write = (n: number): string =>
      s.format?.(n, d) ??
      (s.axis === 'right' ? axes.right : axes.left)?.format?.(n) ??
      defaultNumberFormat(n, locale)
    const low = s.mark === 'band' ? s.low(d) : undefined
    if (low !== undefined && (low === null || !Number.isFinite(low))) return []
    return [`${s.label} ${low === undefined ? write(v) : between(write(low), write(v))}`]
  })
  // As the box header names it: a slot's start with its time, a day by its date whatever `x.format`.
  const named = (): string => {
    if (tooltip && tooltip.formatHeader) return tooltip.formatHeader(d)
    if (at instanceof Date && (!x.format || dayOnly)) return utcHeaderDate(at, dayOnly, locale)
    return x.format ? x.format(at) : xLabel(at)
  }
  return [named(), ...values].join(', ')
}

/** The data table behind the picture: every point of every series, up to {@link TABLE_MAX_POINTS}. */
function DataTable<D>(props: PlotInput<D> & Pick<PlotOptions<D>, 'rowName'>): ReactElement | null {
  const t = useMessages(mark)
  const header = useText(charts)
  const { data, series, x } = props
  const ariaLabel = props.label
  const { locale } = useIntl()
  if (data.length > TABLE_MAX_POINTS) return null
  const shown = series.filter((s) => s.failed !== true)
  return (
    <div data-basalt-chart-table-box="" style={srOnly}>
      <table data-basalt-chart-table="">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            {/* With `rowName` the first column holds the names, so the chart's own name heads it. */}
            <th scope="col">
              {props.rowName === undefined ? header('charts.xHeader') : ariaLabel}
            </th>
            {props.rowName !== undefined && (
              <th scope="col">{x.title ?? header('charts.xHeader')}</th>
            )}
            {shown.map((s) => (
              <th key={s.key} scope="col">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((d, i) => {
            const at = x.value(d)
            return (
              <tr key={i}>
                <th scope="row">{props.rowName?.(d) ?? (x.format ? x.format(at) : xLabel(at))}</th>
                {props.rowName !== undefined && <td>{x.format ? x.format(at) : xLabel(at)}</td>}
                {shown.map((s) => {
                  const write = (v: number | null): string =>
                    v === null ? '' : (s.format?.(v, d) ?? defaultNumberFormat(v, locale))
                  const v = seriesValue(s)(d)
                  const low = s.mark === 'band' ? s.low(d) : undefined
                  return (
                    <td key={s.key}>
                      {low === undefined || v === null
                        ? write(v)
                        : low === null
                          ? ''
                          : t('mark.rangeBetween', write(low), write(v))}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/**
 * The cartesian chart. `series` is the single source of color, legend entry and tooltip row; custom
 * engine marks come from the `marks` function and are drawn after the series' own. The series
 * fields, selection, custom marks, axis titles and y capping are in `cartesian-chart-guide.md`.
 *
 * @useWhen a metric needs a time or category chart, or a mix of lines, bars and dots
 * @neverWhen the chart is a tiny inline trend (use Sparkline) or a one-value readout (use a StatCard)
 * @instead Sparkline, StatCard
 *
 * @example
 * <CartesianChart
 *   label="Requests per day"
 *   data={rows}
 *   x={{ value: (d) => d.day }}
 *   series={[{ mark: 'line', key: 'requests', label: 'Requests', color: SERIES.requests, y: (d) => d.requests }]}
 * />
 */
export function CartesianChart<D, X extends number | Date | string = number | Date | string>(
  props: CartesianChartProps<D, X>,
): ReactElement {
  // `X` types the x formatters only: they are called with the values `x.value` returns.
  return <CartesianPlot {...(props as unknown as PlotInput<D>)} />
}

/**
 * Where the item at `last` ends on a time axis: one typical step (the median gap between the
 * items) after it. Any other x, or items with no gap to read, end where they start.
 */
function itemEnd(last: ChartX, xs: readonly ChartX[]): ChartX {
  if (!(last instanceof Date)) return last
  const times = xs
    .flatMap((v) => (v instanceof Date ? [v.getTime()] : []))
    .toSorted((a, b) => a - b)
  const gaps = times.flatMap((t, i) =>
    i > 0 && t > (times[i - 1] as number) ? [t - (times[i - 1] as number)] : [],
  )
  if (gaps.length === 0) return last
  const step = gaps.toSorted((a, b) => a - b)[gaps.length >> 1] as number
  return new Date(last.getTime() + step)
}

/** The rung `Lines` and `Bars` render through: the public props plus the kind-only options. */
/** The props as drawn: bar series with `under` hang below zero (`./bars-under`). */
function useUnder<D>(given: PlotInput<D> & PlotOptions<D>): PlotInput<D> & PlotOptions<D> {
  const { locale } = useIntl()
  const { series, y, y2 } = given
  const drawn = useMemo(
    () => mirrorUnder(series, y, y2, (v) => defaultNumberFormat(v, locale)),
    [series, y, y2, locale],
  )
  if (drawn.series === series) return given
  // Under `exactOptionalPropertyTypes` an absent axis stays absent.
  const axes = { ...(drawn.y && { y: drawn.y }), ...(drawn.y2 && { y2: drawn.y2 }) }
  return { ...given, series: drawn.series, ...axes }
}

export function CartesianPlot<D>(given: PlotInput<D> & PlotOptions<D>): ReactElement {
  const props = useUnder(given)
  const { summary, table, phase, layout = 'stacked', naming = 'auto', floating, controls } = props
  const ariaLabel = props.label
  const chartId = useId()
  const { locale } = useIntl()
  const t = useMessages(charts, mark, common)
  const rangeText = useCallback((from: string, to: string) => t('mark.rangeBetween', from, to), [t])
  const inCard = useInChartCard()
  // A chart in a card takes the card's box, whatever the slot passed: its own height law is taller
  // than the card's at 390 and the box would clip the x axis and the legend.
  const height = props.height ?? (inCard ? 'fill' : undefined)
  const axes = props.axes ?? 'all'
  const bare = axes === 'none'
  const { ref, node, width: measured, coarse } = useChartSize()
  const cardFrame = useServerFrame()
  const { initialSize } = props
  // The caller's size beats the card's guess for the server picture and the first frame.
  const serverFrame =
    initialSize === undefined
      ? cardFrame
      : { width: initialSize.width, height: initialSize.height ?? cardFrame.height }
  const [ownHidden, setOwnHidden] = useState<ReadonlySet<string>>(() => new Set())
  // A card's legend hides series too: the chart reads one set, its own toggles and the card's.
  const cardHidden = useCardHidden()
  const hidden = useMemo(
    () => (cardHidden.size === 0 ? ownHidden : new Set([...ownHidden, ...cardHidden])),
    [ownHidden, cardHidden],
  )
  const [ownHighlight, setOwnHighlight] = useState<string | null>(null)
  const [plot, setPlot] = useState<PlotSizes | null>(null)
  const onPlot = useCallback((next: PlotSizes) => {
    setPlot((prev) => (samePlots(prev, next) ? prev : next))
  }, [])

  const { data, x, series, refLines, cursor, tooltip, selection, y2, events } = props
  // The host reads the focus itself, so the page that holds the scope never renders for a hover.
  const focus = useFocusHandle(props.focus)
  // A slot axis (`x.end`): every mark that is one point per datum stands at its slot's middle.
  const slots = useMemo(() => slotsOf(data, x), [data, x])
  const xAt = slots?.mid ?? x.value
  // A card's `range` reaches every pane, and so does the stretch a drag holds before it commits.
  const sharedRange = useContext(RangeContext)
  const pageRange = props.range ?? sharedRange?.range
  // `compare` without a `range` holds the stretch itself.
  const xIsDate = data[0] === undefined ? undefined : x.value(data[0]) instanceof Date
  const comparing = props.compare !== undefined && xIsDate === true
  const refused = props.compare !== undefined && xIsDate === false
  useEffect(() => {
    if (refused && process.env.NODE_ENV !== 'production')
      // oxlint-disable-next-line no-console -- the development warning for a prop the chart ignores
      console.warn('[basalt] CartesianChart: `compare` needs a `Date` x; ignored')
  }, [refused])
  const [compared, setCompared] = useState<ChartStretch<ChartX> | null>(null)
  const ownRange = pageRange === undefined && comparing
  const asked = ownRange ? { value: compared, onChange: setCompared } : pageRange
  // A stretch of a slot axis is made of whole slots.
  const range =
    asked === undefined || slots === undefined || asked.snap !== undefined
      ? asked
      : { ...asked, snap: slots.holding }
  const [ownDraft, setOwnDraft] = useState<ChartStretch<ChartX> | null>(null)
  const shared = ownRange ? undefined : sharedRange
  const draft = shared ? shared.draft : ownDraft
  // The read-out says when it stands: a stretch the data no longer covers hides no tooltip.
  const [readout, setReadout] = useState(false)
  const marked = comparing && readout
  const ranged = range !== undefined
  const ownTapped = useRef<ChartX | null>(null)
  const Brush = useChunk(BRUSH, ranged && !comparing)?.RangeBrush
  const Compare = useChunk(COMPARE, comparing)?.RangeCompare
  const xFraction = useRef<((v: ChartX) => number | null) | null>(null)
  const engineDatum = useRef<D | null>(null)
  const [frameAt, setFrameAt] = useState<RangeGeometry | null>(null)
  const eventMarks = useEventMarks(events)
  const placeEvents = eventMarks.onFrame
  const onFrame = useCallback(
    (next: { x: number; y: number; width: number; height: number }) => {
      const fraction = xFraction.current
      if (fraction === null) return
      placeEvents(next, fraction)
      const at: RangeGeometry = {
        x: next.x,
        y: next.y,
        width: next.width,
        height: next.height,
        fraction,
      }
      setFrameAt((was) =>
        was !== null &&
        was.fraction === fraction &&
        was.x === at.x &&
        was.y === at.y &&
        was.width === at.width &&
        was.height === at.height
          ? was
          : at,
      )
    },
    [placeEvents],
  )
  // `tooltip.at: 'marks'` has no box, which was the live region: the focused point is said here.
  // Written to the node, never to state: a render between a press and its release loses the click.
  const saidRef = useRef<HTMLSpanElement>(null)
  const atMarks = tooltip !== false && tooltip?.at === 'marks'
  // Without a `focus` the engine's own focused point is the one the keys widen from.
  // The engine reports the datum or the plot row holding it.
  const onFocusDatum = useCallback(
    (datum: unknown) => {
      engineDatum.current =
        datum === null || props.data.includes(datum as D)
          ? (datum as D | null)
          : ((datum as { datum: D }).datum ?? null)
      if (!atMarks) return
      const d = engineDatum.current
      if (saidRef.current === null) return
      saidRef.current.textContent =
        d === null
          ? ''
          : sentenceOf(
              d,
              x,
              series.filter((s) => !hidden.has(s.key)),
              { left: props.y, right: props.y2 },
              (from, to) => t('mark.rangeBetween', from, to),
              locale,
              dayGranular(props.data.map(xAt)),
              props.tooltip,
            )
    },
    [props.data, props.y, props.y2, props.tooltip, atMarks, x, xAt, series, hidden, t, locale],
  )
  // Panes of one card share the widest y gutter unless the page fixed its own (`y.gutter`).
  const pane = useContext(PaneGutterContext)
  const paneTools = useContext(PaneToolsContext)
  const ownGutter = props.y?.gutter !== undefined
  const sharedGutter = ownGutter ? undefined : pane?.gutter
  const y = useMemo(
    () => (sharedGutter === undefined ? props.y : { ...props.y, gutter: sharedGutter }),
    [props.y, sharedGutter],
  )
  const report = ownGutter ? undefined : pane?.report
  const need = useRef<number | undefined>(undefined)
  const reportLeft = useMemo(
    () =>
      report &&
      ((left: number) => {
        need.current = left
        report(chartId, left)
      }),
    [report, chartId],
  )
  // A pane that leaves, or takes its own `y.gutter`, stops widening the others. The setup reports the
  // last need again, so a re-run effect (Strict Mode) loses nothing.
  useEffect(() => {
    if (report === undefined) return undefined
    if (need.current !== undefined) report(chartId, need.current)
    return () => report(chartId, undefined)
  }, [report, chartId])
  const custom = props.marks
  const { underlay, layers, dotLook } = props
  // A point of a series the legend hides is none the keys or the cursor can name.
  const pointY =
    props.nearest &&
    ((d: D): number | null =>
      series.some((s) => !hidden.has(s.key) && seriesValue(s)(d) !== null)
        ? (props.nearest?.y(d) ?? null)
        : null)
  const hostFocus = useCursorFocus(focus, {
    group: cursor,
    x: xAt,
    y: pointY,
    descending: props.nearest?.descending,
    label: ariaLabel,
    select:
      selection &&
      ((d: D): void => {
        if (data.includes(d)) selection.onSelect(selection.selected === d ? null : d)
      }),
  })
  const ownsKeys = hostFocus !== undefined
  // A held span (a list row that stands for a run of items) is drawn as one x band in the row
  // tint; no single datum is focused then, so no point marker or tooltip names one of them.
  // A point chart draws no x band: a held set of points is lit, and the rest dim.
  const held = focus !== undefined && focus.span.length > 1 ? focus.span : undefined
  const nearest = props.nearest !== undefined
  const { xReadout } = props
  const focused = held === undefined ? (focus?.datum ?? null) : null
  const spanFirst = held?.[0]
  const spanLast = held?.at(-1)
  const ownZones = props.zones
  const xValue = xAt
  const xEnd = slots?.extent === undefined ? undefined : x.end
  const focusItems = focus?.items
  const onBands = series.some((s) => s.mark === 'bar')
  const zones = useMemo((): readonly ChartZone[] | undefined => {
    if (nearest || spanFirst === undefined || spanLast === undefined) return ownZones
    const last = xValue(spanLast)
    const band: ChartZone = {
      axis: 'x',
      from: xEnd === undefined ? xValue(spanFirst) : x.value(spanFirst),
      // On a time axis an item stands for the interval after its x: the band runs to its end.
      to:
        xEnd !== undefined
          ? xEnd(spanLast)
          : onBands || focusItems === undefined
            ? last
            : itemEnd(last, focusItems.map(xValue)),
      fill: BASALT.selected,
    }
    return [...(ownZones ?? []), band]
  }, [ownZones, spanFirst, spanLast, xValue, xEnd, x, focusItems, onBands, nearest])
  // With a `focus` the emphasised series is the shared one: a list row of a series and the legend
  // set the same key, so either marks the other.
  const highlighted = focus === undefined ? ownHighlight : focus.series
  const setHighlighted = focus === undefined ? setOwnHighlight : focus.setSeries
  // A pointer on a line emphasises its series for the other parts of the `focus`.
  const setSeries = focus?.setSeries
  const lineKeys = series.flatMap((s) => (s.mark === 'line' ? [s.key] : [])).join('\n')
  const lineHover = useMemo(
    () =>
      setSeries && lineKeys !== ''
        ? { lines: new Set(lineKeys.split('\n')), onLine: setSeries }
        : undefined,
    [setSeries, lineKeys],
  )
  const stable = useShallowStable({
    data,
    x,
    y,
    y2,
    events,
    series,
    zones,
    refLines,
    cursor,
    tooltip,
    selection,
    custom,
    underlay,
    layers,
    dotLook,
    layout,
    naming,
    bare,
    axes,
    crosshair: props.crosshair,
  })

  const hasBars = stable.series.some((s) => s.mark === 'bar')
  // ── the canvas path: the one-node-per-datum marks paint on a canvas past the threshold (`../canvas`) ──
  const denseCount = useMemo(() => {
    let count = 0
    for (const s of stable.series) {
      if (s.mark !== 'dot' && s.mark !== 'bar' && s.mark !== 'custom') continue
      const value = seriesValue(s)
      for (const d of stable.data) if (value(d) !== null) count += 1
    }
    return count
  }, [stable.series, stable.data])
  const canvas = useCanvasPaint(wantsCanvas(props.renderer ?? 'auto', denseCount))
  // A failed series with no note of its own reads `common.unavailable` in the legend and the tooltip.
  const unavailable = t('common.unavailable')
  const base = useMemo(() => {
    const series = stable.series.map((s) =>
      s.failed === true && s.note === undefined ? { ...s, note: unavailable } : s,
    )
    const spec = toEngineSpec(
      { ...stable, label: ariaLabel } as PlotInput<D>,
      series,
      eventMarks.marked,
    )
    return applySeams(spec, stable)
  }, [stable, ariaLabel, unavailable, eventMarks.marked])
  // Bar shades are part of the series, so the legend swatch wears what the plot draws: the shade of
  // same-colored bars, else the per-datum `opacity` sampled on the first row, else the default.
  const opacityOf = useMemo(
    () =>
      new Map(
        stable.series.flatMap((s) =>
          s.mark === 'bar' && s.opacity ? [[s.key, s.opacity] as const] : [],
        ),
      ),
    [stable.series],
  )
  // Bar series that time their own arrival (the canvas paints at once).
  const enterDelayOf = useMemo(
    () =>
      new Map(
        stable.series.flatMap((s) =>
          s.mark === 'bar' && s.enterDelay ? [[s.key, s.enterDelay] as const] : [],
        ),
      ),
    [stable.series],
  )
  const footOf = useMemo(
    () =>
      new Map(
        stable.series.flatMap((s) =>
          s.mark === 'bar' && s.foot ? [[s.key, s.foot] as const] : [],
        ),
      ),
    [stable.series],
  )
  const spec = useMemo(() => {
    const bars = shadeBars(
      base.series.filter((s, i) => stable.series[i]?.mark === 'bar'),
      opacityOf.size > 0,
    )
    const sample = base.data[0]
    const shaded = new Map(
      bars.map((b) => {
        const first = sample === undefined ? undefined : opacityOf.get(b.key)?.(sample)
        return [b.key, first === undefined ? b : { ...b, fillOpacity: first }] as const
      }),
    )
    // A paint state toggled off in the legend draws none of its data.
    const series = base.series.map((s, i) => {
      const own = shaded.get(s.key) ?? s
      const v3 = stable.series[i]
      const paint = v3 === undefined ? undefined : paintOf(v3)
      if (paint === undefined || hidden.size === 0) return own
      const read = own.getValue
      return {
        ...own,
        getValue: (d: D) => {
          const v = paint(d)
          return v !== undefined && hidden.has(stateKey(own.key, v)) ? null : read(d)
        },
      }
    })
    if (floating === undefined) return { ...base, series }
    return {
      ...base,
      series: series.map((s, i) =>
        stable.series[i]?.mark === 'bar' ? { ...s, base: floating.base, fillOf: floating.fill } : s,
      ),
    }
  }, [base, stable.series, opacityOf, floating, hidden])

  // ── the legend gives way to end labels only when they WILL draw for every line ─────────────────
  const lineSeries = spec.series.filter((s, i) => stable.series[i]?.mark === 'line')
  const labelled = lineSeries.filter((s) => s.role !== 'reference')
  const namedByLabels =
    !hasBars &&
    // Lines under and over the bars paint in two passes, and end labels are planned in one.
    !stable.series.some((s) => s.mark === 'line' && s.behind === true) &&
    stable.series.every((s) => s.mark === 'line') &&
    spec.y2 === undefined &&
    spec.series.every((s) => s.role !== 'reference')
  // A chart shorter than its end labels' room (`END_LABEL_MIN_PLOT_PX` and an axis) names no line; a 'fill' box is read on its plot (`planEndLabels`).
  const short = typeof props.height === 'number' && props.height < END_LABEL_MIN_HEIGHT
  // Stepped lines draw no end labels: the legend names them.
  const effective: LinesNaming =
    namedByLabels && !short && slots === undefined ? stable.naming : 'legend'
  const placeable = labelled.every((s) => lastIsPlaceable(spec.data, spec.x, spec.xDomain, s))
  const labelsOnly = effective === 'endLabels'
  const namedAtEnds =
    effective === 'auto' && placeable && labelled.length > 0 && labelled.length <= AUTO_END_LABELS
  const hideAtWide = namedAtEnds
  // A phone names its lines at their ends when they fit without a collision, and the legend gives way
  // (decided from the data, so the server HTML agrees); otherwise the legend names them as before.
  const hideAtNarrow = useMemo(() => {
    if (!namedAtEnds) return false
    const lines = spec.series.filter(
      (s, i) => stable.series[i]?.mark === 'line' && s.role !== 'reference',
    )
    const last = lines.flatMap((s) => {
      const value = spec.data.findLast((d) => s.getValue(d) !== null)
      const v = value === undefined ? null : s.getValue(value)
      return typeof v === 'number' && Number.isFinite(v) ? [{ label: s.label, value: v }] : []
    })
    if (last.length !== lines.length) return false
    const all = lines.flatMap((s) =>
      spec.data.flatMap((d) => {
        const v = s.getValue(d)
        return typeof v === 'number' && Number.isFinite(v) ? [v] : []
      }),
    )
    if (all.length === 0) return false
    // A loop, not `Math.min(...all)`: a long series overflows the argument limit.
    let lo = all[0] as number
    let hi = lo
    for (const v of all) {
      if (v < lo) lo = v
      if (v > hi) hi = v
    }
    return phoneNamesFit({ last, extent: [lo, hi] })
  }, [namedAtEnds, spec, stable.series])

  // ── selection: the click and Enter proposal, through the engine's keyed selection ──────────────
  const indexOf = useMemo(() => indexMap(stable.data), [stable.data])
  const pick = stable.selection
  const controller = useMemo(
    () => (pick === undefined ? undefined : chartSelection(stable.data, indexOf, pick)),
    [pick, indexOf, stable.data],
  )

  // A tap holds no engine focus once it has marked a stretch: the tapped slot keeps its values.
  const only = range?.value
  const tapped = !coarse
    ? null
    : ((only === undefined || only === null || slots === undefined
        ? undefined
        : data.find((d) => {
            const [from, to] = slots.of(d)
            return from === Number(only.from) && to === Number(only.to)
          })) ??
      selection?.selected ??
      null)

  const marks = useCallback(
    (ctx: PlotContext<D, ChartX>): ChartMarks => {
      xFraction.current = ctx.xFraction
      const paintOn = (mark: ChartMarks[number]): ChartMarks[number] =>
        canvas === undefined ? mark : onCanvas(mark, canvas)
      const byMark = (mark: Series<D>['mark']): ReadonlySet<string> =>
        new Set(stable.series.filter((s) => s.mark === mark).map((s) => s.key))
      const out: ChartMarks[number][] = []
      const byKey = new Map(stable.series.map((s) => [s.key, s]))
      /** A page's marks, after the hairlines and plates their label pass asked for. */
      const pageMarks = (build: NonNullable<typeof stable.custom>): ChartMarks => {
        const built = asMarks(build(customPlot(ctx, byKey)))
        return [
          ...labelTieMarks({
            ties: takeLabelTies(),
            plot: { width: ctx.plotWidth, height: ctx.plotHeight },
            domain: ctx.yDomain,
            yScale: 'y',
          }),
          ...built,
        ]
      }
      /** A line of a slot axis is steps; `curve: 'linear'` alone joins the middles. */
      const stepped = (s: Series<D>): boolean =>
        slots !== undefined && s.mark === 'line' && s.curve !== 'linear'
      /** The line series under the bars or over them (`behind`), steps and curves alike. */
      const captionBoxes: LabelBox[] = []
      const linesOf = (behind: boolean): void => {
        const own = stable.series.filter((s) => s.mark === 'line' && (s.behind === true) === behind)
        const curved = new Set(own.filter((s) => !stepped(s)).map((s) => s.key))
        if (curved.size > 0)
          out.push(
            ...lineMarks(ctx, {
              all: spec.series,
              keys: curved,
              naming: effective,
              rules: (spec.refLines ?? []).flatMap((r) => (r.axis === 'right' ? [] : [r.value])),
              extremeWords: { high: t('charts.extremeHigh'), low: t('charts.extremeLow') },
              captionBoxes,
            }),
          )
        for (const s of own) {
          const engine = spec.series.find((e) => e.key === s.key)
          if (slots === undefined || !stepped(s) || engine === undefined) continue
          if (!ctx.visible.some((v) => v.key === s.key)) continue
          const yScale = s.axis === 'right' && ctx.y2 !== undefined ? ctx.y2 : undefined
          out.push(
            ...stepLine(ctx, {
              series: engine,
              slot: slots.of,
              paint: linePaint(ctx, engine.color),
              opacity: emphasis(ctx.highlighted, engine),
              yScale,
            }),
            ...cursorDots(
              engine,
              ctx.rows(s.key).filter((row) => row.y !== null),
              yScale,
            ),
          )
        }
      }
      const engineOf = (key: string): ChartSeries<D> | undefined =>
        spec.series.find((e) => e.key === key)
      const yScaleFor = (s: Series<D>): 'y2' | undefined =>
        s.axis === 'right' && ctx.y2 !== undefined ? ctx.y2 : undefined
      const shownOn = (s: Series<D>): boolean => ctx.visible.some((v) => v.key === s.key)
      const bandsOf = (): void => {
        for (const s of stable.series) {
          if (s.mark !== 'band' || !shownOn(s)) continue
          const engine = engineOf(s.key)
          if (engine === undefined) continue
          const rows = ctx.rows(s.key)
          const yScale = yScaleFor(s)
          const low = s.low
          const steps = slots !== undefined && s.curve !== 'linear' ? slots.of : undefined
          out.push(
            decorative(
              areaY(steps === undefined ? rows : stepRows(rows, steps), {
                id: `${s.key}-band`,
                ...(steps !== undefined && {
                  key: (row: unknown) => (row as { edge: string }).edge,
                }),
                x: rowX,
                y1: (row: { datum: D }) => low(row.datum),
                y2: 'y',
                fill: linePaint(ctx, engine.color),
                fillOpacity: BAND_OPACITY * emphasis(ctx.highlighted, engine),
                curve: chartCurve(steps === undefined ? (s.curve ?? 'linear') : 'linear'),
                ...(yScale !== undefined && { yScale }),
              }),
            ),
            ...cursorDots(
              engine,
              rows.filter((row) => row.y !== null),
              yScale,
            ),
          )
        }
      }
      if (stable.underlay !== undefined) out.push(...pageMarks(stable.underlay))
      if (slots !== undefined) bandsOf()
      linesOf(true)
      for (const layer of stable.layers ?? [])
        if (!hidden.has(layer.key)) out.push(...pageMarks(layer.draw))
      const barKeys = byMark('bar')
      if (barKeys.size > 0) {
        const bars = spec.series.filter((s) => barKeys.has(s.key))
        out.push(
          ...barMarks(ctx, {
            bars,
            layout: stable.layout,
            ...(opacityOf.size > 0 && {
              opacityOf: (d: D, key: string) => opacityOf.get(key)?.(d),
            }),
            ...(enterDelayOf.size > 0 && {
              enterDelayOf: (d: D, key: string, block?: number) =>
                enterDelayOf.get(key)?.(d, block),
            }),
            emptyTicks: stable.bare && floorIsZero(spec.y?.domain),
            ...(slots !== undefined && { slot: slots.of }),
            ...(footOf.size > 0 && {
              footOf: (d: D, key: string) => footOf.get(key)?.(d) === true,
            }),
            ...(canvas !== undefined && { bodies: paintOn }),
          }),
        )
      }
      linesOf(false)
      const focused = ctx.focused
      // A held span keeps its marks and dims the rest, as one focused datum does.
      const lit = (d: D): boolean => (held === undefined ? d === focused : held.includes(d))
      const resting = focused === null && held === undefined
      // A slot axis draws its bands first, under the steps and the bars.
      if (slots === undefined) bandsOf()
      const dots = stable.series.filter((s) => s.mark === 'dot')
      for (const s of dots) {
        if (!shownOn(s) || s.mark !== 'dot') continue
        const r = s.r
        const rows = ctx.rows(s.key).filter((row) => row.y !== null)
        if (rows.length === 0) continue
        const color = engineOf(s.key)?.color ?? 'currentColor'
        const paint = s.paint
        const inkOf = (d: D): string => {
          const v = paint?.(d)
          return v === undefined ? color : toneInk(v.tone)
        }
        const lookOf = (d: D): { ink: string; hollow: boolean; opacity: number } => ({
          ink: inkOf(d),
          hollow: stable.dotLook?.hollow?.(d) ?? false,
          opacity: stable.dotLook?.opacity?.(d) ?? 1,
        })
        const dotsOf = (
          group: typeof rows,
          id: string,
          fill: string,
          hollow: boolean,
          opacity: number,
        ) => {
          const radius = (d: D): number =>
            (r?.(d) ?? BASALT.dotR) - (hollow ? HOLLOW_STROKE / 2 : 0)
          return dot(group, {
            id,
            // The datum's index in the data: unique by construction, so the engine never infers a key.
            key: (row: { datum: D }) => indexOf.get(row.datum) ?? -1,
            x: rowX,
            y: 'y',
            r: r || hollow ? (row: { datum: D }) => radius(row.datum) : BASALT.dotR,
            ...(hollow ? { fill: 'none', stroke: fill, strokeWidth: HOLLOW_STROKE } : { fill }),
            ...(opacity < 1 && { fillOpacity: opacity, strokeOpacity: opacity }),
            ...(s.axis === 'right' && ctx.y2 !== undefined && { yScale: ctx.y2 }),
          })
        }
        // `dot.fill` is constant: one mark per look, the series color first so a state draws over it.
        const looks = new Map<string, ReturnType<typeof lookOf> & { group: typeof rows }>()
        for (const row of rows) {
          const look = lookOf(row.datum)
          const key = `${look.ink}|${look.hollow}|${look.opacity}`
          const held = looks.get(key)
          if (held === undefined) looks.set(key, { ...look, group: [row] })
          else (held.group as (typeof row)[]).push(row)
        }
        const ordered = [...looks.values()].toSorted(
          (a, b) => Number(b.ink === color) - Number(a.ink === color),
        )
        ordered.forEach(({ ink, hollow, opacity, group }, i) => {
          const id = i === 0 ? s.key : `${s.key}:${i}`
          // A `focus` holding a datum dims every other dot; the focused one is its own mark, on top,
          // at full opacity. It stays SVG on the canvas path: one node, drawn over the canvas layer.
          if (resting) out.push(paintOn(dotsOf(group, id, ink, hollow, opacity)))
          else
            out.push(
              paintOn(
                dotsOf(
                  group.filter((row) => !lit(row.datum)),
                  id,
                  dimmedPaint(ink),
                  hollow,
                  opacity,
                ),
              ),
              dotsOf(
                group.filter((row) => lit(row.datum)),
                `${id}:focused`,
                focusedPaint(ink),
                hollow,
                1,
              ),
            )
        })
      }
      for (const s of stable.series) {
        if (s.mark !== 'custom' || !shownOn(s)) continue
        const engine = engineOf(s.key)
        if (engine === undefined) continue
        const rows = ctx.rows(s.key).filter((row) => row.y !== null)
        const color = engine.color
        const quiet = emphasis(ctx.highlighted, engine) < 1
        // The page's marks dim as the kit's do: the whole series under another legend entry, the
        // data outside the focus while one is held.
        const ink = (d?: D): string => {
          if (quiet) return dimmedPaint(color)
          if (d === undefined) return linePaint(ctx, color)
          if (resting) return color
          return lit(d) ? focusedPaint(color) : dimmedPaint(color)
        }
        out.push(
          ...asMarks(
            s.draw({
              rows: rows.map((row) => row.datum),
              ink,
              plot: customPlot(ctx, byKey),
            }),
          ).map(paintOn),
          ...cursorDots(engine, rows, yScaleFor(s)),
        )
      }
      if (stable.custom !== undefined) out.push(...pageMarks(stable.custom))
      if (slots !== undefined)
        for (const engine of spec.series)
          if (engine.now !== undefined && ctx.visible.some((v) => v.key === engine.key))
            out.push(
              ...nowDot(ctx, {
                series: engine,
                extent: slots.extent,
                lane: footOf.has(engine.key),
                paint: engine.color,
                yScale: engine.axis === 'right' && ctx.y2 !== undefined ? ctx.y2 : undefined,
              }),
            )
      if (stable.tooltip !== false && stable.tooltip?.at === 'marks')
        out.push(
          ...markValues(ctx, {
            held: tapped,
            series: stable.series,
            stacked: barKeys.size > 1 && stable.layout === 'stacked',
            normalized: stable.layout === 'normalized',
            ownLabels: slots === undefined,
            ...(stable.layout === 'grouped' && { grouped: { slot: slots?.of } }),
            format: (s, v, d) =>
              s.format?.(v, d) ??
              (s.axis === 'right' ? stable.y2 : stable.y)?.format?.(v) ??
              defaultNumberFormat(v, locale),
            between: rangeText,
          }),
        )
      if (controller !== undefined) {
        const rows = ctx.visible.flatMap((s) => ctx.rows(s.key)).filter((row) => row.y !== null)
        out.push(
          whenSelected(
            dot(rows, {
              id: 'selection',
              x: rowX,
              y: 'y',
              r: BASALT.dotR + 2,
              fill: 'none',
              stroke: CV.brand,
              strokeWidth: 2,
              key: (row: { datum: D }) => indexOf.get(row.datum) ?? -1,
            }),
            controller,
          ),
        )
      }
      return out
    },
    [
      stable,
      spec,
      effective,
      controller,
      indexOf,
      opacityOf,
      enterDelayOf,
      held,
      hidden,
      canvas,
      t,
      slots,
      rangeText,
      locale,
      tapped,
      footOf,
    ],
  )

  // The largest radius each dot series draws: the plot keeps that much room at its edge.
  const dotRadius = useMemo(() => {
    const out = new Map<string, number>()
    for (const s of stable.series) {
      if (s.mark !== 'dot' || s.r === undefined) continue
      // A loop, not `Math.max(...radii)`: a spread of a large series overflows the argument limit.
      let largest = BASALT.dotR
      for (const d of stable.data) largest = Math.max(largest, s.r(d))
      out.set(s.key, largest)
    }
    return out
  }, [stable.series, stable.data])
  // The axis each `spread` dot series moves its coincident dots along.
  const dotSpread = useMemo(() => {
    const out = new Map<string, 'x' | 'y'>()
    for (const s of stable.series)
      if (s.mark === 'dot' && s.spread !== undefined) out.set(s.key, s.spread)
    return out
  }, [stable.series])
  const width = measured || serverFrame.width
  // A line drawn as its envelope (`thinLine`) says so in the tooltip: what the picture keeps of the data.
  // The rows the longest line draws through, counted as `drawnRows` counts them (a connected line skips its gaps).
  const pointCount = useMemo(() => {
    let most = 0
    for (const s of stable.series) {
      if (s.mark !== 'line') continue
      const value = seriesValue(s)
      const rows =
        s.gaps === 'connect'
          ? stable.data.reduce((n, d) => (value(d) === null ? n : n + 1), 0)
          : stable.data.length
      most = Math.max(most, rows)
    }
    return most
  }, [stable.series, stable.data])
  const reduced = isReduced(pointCount, width)
  const tooltipConfig = useMemo(() => {
    // The read-out of a marked stretch takes the tooltip's place.
    const own = marked ? false : spec.tooltip
    if (!reduced || own === false) return own
    // A row with no value is a note: the rich body spans it, the plain one gives it the whole row.
    const note = { label: t('charts.reduced', pointCount), value: '' }
    return {
      ...own,
      rows: (d: D, ctx: Parameters<NonNullable<NonNullable<typeof own>['rows']>>[1]) => [
        ...(own?.rows?.(d, ctx) ?? []),
        note,
      ],
    }
  }, [spec.tooltip, marked, reduced, t, pointCount])
  const [drawnSize, setDrawnSize] = useState('')
  const glides = useGlide(useShallowStable({ stable, hidden, highlighted, focused }), drawnSize)
  // The engine reads the system setting only: a subtree the app stilled is said here, and a chart
  // that paints a canvas stays immediate (the engine would crossfade its whole frames).
  const morphs = props.morph === true && glides && canvas === undefined && !inStillSubtree(node)
  const definition = useMemo(() => {
    const compiled = compileCartesian<D, ChartX>({
      ...spec,
      tooltip: tooltipConfig,
      marks,
      chartId,
      locale,
      rangeText,
      dotRadius,
      ...(dotSpread.size > 0 && { dotSpread }),
      hidden,
      highlighted,
      coarse,
      plot,
      focused,
      ...(nearest && { nearest }),
      ...(xReadout === false && { xReadout }),
      ...(effective !== 'legend' && { endLabels: effective }),
      ...(hideAtNarrow && { endLabelsNarrow: true }),
      // A pane of stacked charts shares one gutter, so only a chart that owns its y axis moves the labels inside.
      // A bar fills the plot from its left edge, under any label placed there: the bar kinds keep their axis column.
      ...(pane === undefined && !hasBars && { yInside: true }),
      // With `focus` the wrapper is the one tab stop and steps `focus.items` itself.
      ...(ownsKeys && { keyboard: false }),
      ...(hasBars && {
        band: slots === undefined,
        crosshair: false,
        focusRing: false,
        reverseRows: stable.layout !== 'grouped',
        stack: stable.layout === 'grouped' ? undefined : stable.layout,
      }),
      ...(stable.bare && { bare: true, tooltipBelow: true }),
      ...(stable.axes === 'x' && { yAxis: false }),
      ...(morphs && { morph: true }),
      ...(controls !== undefined && {
        controls,
        yAxis: false,
        keyboard: false,
        crosshair: false,
        focusRing: false,
      }),
      // The page's word on the rule beats the kind's: bars take none unless it asks.
      ...(stable.crosshair !== undefined && { crosshair: stable.crosshair }),
      ...(eventMarks.room && { eventRoom: true }),
    } as Parameters<typeof compileCartesian<D, ChartX>>[0])
    // Selection is part of the definition, not of any mark; the server never runs its handlers.
    return withSelection(compiled, controller)
  }, [
    spec,
    tooltipConfig,
    marks,
    chartId,
    locale,
    rangeText,
    dotRadius,
    dotSpread,
    hidden,
    highlighted,
    coarse,
    plot,
    focused,
    effective,
    eventMarks.room,
    stable.crosshair,
    hideAtNarrow,
    ownsKeys,
    hasBars,
    nearest,
    xReadout,
    stable.layout,
    stable.bare,
    stable.axes,
    controller,
    pane,
    controls,
    morphs,
    slots,
  ])

  // ── legend: micro has none, compact shows dots, regular and wide show chips (CSS) ──────────────
  // Each state a series' `paint` names is a key after the series: its tone, its word.
  const stateSeries = useMemo(
    () =>
      stable.series.flatMap((s): ChartSeries<D>[] => {
        const paint = paintOf(s)
        if (paint === undefined || s.legend === false) return []
        return paintStates(stable.data, paint).map((v) => ({
          key: stateKey(s.key, v),
          label: v.label,
          color: toneInk(v.tone),
          mark: s.mark === 'bar' ? 'bar' : 'dot',
          role: 'reference',
          tooltip: false,
          getValue: () => null,
        }))
      }),
    [stable.series, stable.data],
  )
  const legendSeries = useMemo(
    () => [
      ...spec.series,
      ...stateSeries,
      ...refLegendSeries<D>(spec.refLines),
      ...zoneLegendSeries<D>(spec.zones),
      // A page's mark: a key the reader toggles, out of the isolate as a reference line is.
      ...(stable.layers ?? []).map((layer): ChartSeries<D> => ({
        key: layer.key,
        label: layer.label,
        color: layer.color,
        mark: SWATCH_MARK[layer.swatch],
        ...(layer.swatch === 'dashed' && { dash: 'dashed' }),
        role: 'reference',
        tooltip: false,
        getValue: () => null,
      })),
    ],
    [spec.series, stateSeries, spec.refLines, spec.zones, stable.layers],
  )
  const entryCount = legendEntries(legendSeries, false)[0]?.length ?? 0
  const state = toChartState(phase)
  const resolved = resolveChartState(state)
  // A `colorBy` line keeps its legend alone too: the ramp key says what its colors mean.
  const ramped = spec.series.some((s) => s.colorBy !== undefined)
  // A tile ('x') or a cell ('none') has no room for a legend: its toggles would sit clipped in the slot.
  // A page's mark is switched off in the legend even where it is the only entry.
  const layered = stable.layers !== undefined && stable.layers.length > 0
  const shown = axes === 'all' && !labelsOnly && (entryCount > 1 || ramped || layered)
  const toggle = entryCount >= 2 || layered
  const onToggle = useCallback((key: string) => setOwnHidden((prev) => toggledKeys(prev, key)), [])
  const isolatable = useMemo(() => isolatableKeys(legendSeries), [legendSeries])
  const onIsolate = useCallback(
    (key: string) => setOwnHidden((prev) => isolatedKeys(prev, key, isolatable)),
    [isolatable],
  )
  const legendNode: ReactNode = shown ? (
    <ChartLegend
      series={legendSeries as readonly ChartSeries<D>[]}
      hidden={hidden}
      mode="auto"
      groups={false}
      toggle={toggle}
      onToggle={onToggle}
      onIsolate={onIsolate}
      onHighlight={setHighlighted}
      concealed={resolved !== null}
      hideAtWide={hideAtWide}
      hideAtNarrow={hideAtNarrow}
    />
  ) : null

  const text = summary ?? autoSummary(stable, locale, t)
  const rangeLayer = (): ReactNode => {
    if (range === undefined) return null
    const brush = {
      range,
      values: stable.data.map(xAt),
      format: x.format,
      geometry: frameAt,
      focused: () => {
        const d = focus === undefined ? engineDatum.current : focus.datum
        return d === null ? null : xAt(d)
      },
      ...(slots !== undefined && { slots: true }),
      draft,
      setDraft: shared ? shared.setDraft : setOwnDraft,
      tapped: shared ? shared.tapped : ownTapped,
    }
    if (!comparing) return Brush && <Brush {...brush} />
    // A touch on the plot stays the tooltip's and the page's scroll where only `compare` marks.
    return (
      Compare && (
        <Compare
          {...brush}
          taps={!ownRange}
          data={stable.data}
          series={stable.series}
          colors={spec.series}
          hidden={hidden}
          y={stable.y}
          y2={stable.y2}
          zoom={props.compare?.zoom}
          slot={slots?.of}
          percentOf={changeOf}
          onShown={setReadout}
        />
      )
    )
  }

  return (
    <>
      <div
        ref={ref}
        data-basalt-chart=""
        data-chart-id={chartId}
        data-in-card={inCard ? '' : undefined}
        data-renderer={canvas === undefined ? 'svg' : 'canvas'}
        // A fill chart's root takes its parent's height too: the box inside is `height: 100%` of it,
        // and a root left at `auto` hands the engine its 320 px fallback (a card body sets h-full itself).
        style={{
          ...(inCard ? cardRootStyle : rootStyle),
          ...(height === 'fill' && { blockSize: '100%', minBlockSize: 0 }),
        }}
      >
        {resolved === null ? (
          <FocusWrap props={hostFocus} live={focus?.live}>
            <ChartEngine
              definition={definition}
              ariaLabel={ariaLabel}
              height={height}
              frame={serverFrame}
              idPrefix={idPrefixOf(chartId)}
              coarse={coarse}
              onPlot={onPlot}
              onPlotLeft={reportLeft}
              lineHover={lineHover}
              {...(props.morph === true && { onSize: setDrawnSize })}
              {...(atMarks && focus === undefined && { onFocusDatum })}
              {...(ranged && focus === undefined && { onFocusDatum })}
              {...((ranged || (stable.events?.length ?? 0) > 0) && {
                onFrame,
                overlay: (
                  <>
                    {rangeLayer()}
                    {eventMarks.layer}
                  </>
                ),
              })}
            />
          </FocusWrap>
        ) : (
          <ChartPlaceholder state={state} height={height} />
        )}
        {paneTools === undefined ? (
          legendNode
        ) : (
          // In a pane the legend's row also takes what the pane below puts there (`pane-tools.ts`).
          <div className={legendClasses.line}>
            {legendNode}
            <div
              className={legendClasses.end}
              // On a bleeding card the end keeps the card's edge, as the legend does.
              style={END_INSET}
              data-basalt-legend-end=""
              ref={paneTools.offer}
            />
          </div>
        )}
      </div>
      {atMarks && focus === undefined && (
        <span
          ref={saidRef}
          aria-live="polite"
          aria-atomic="true"
          data-basalt-chart-said=""
          style={srOnly}
        />
      )}
      {resolved === null && text !== '' && (
        <p data-basalt-chart-summary="" style={srOnly}>
          {text}
        </p>
      )}
      {resolved === null && table === true && <DataTable {...props} />}
    </>
  )
}
