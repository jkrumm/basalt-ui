/**
 * `IntervalTrack` — rows of spans and point events over one shared x axis (a calendar week by the
 * hour, the steps of a run by elapsed time, the outages of a line by day). Each row is a band; spans of
 * one row that overlap take a lane each, and a series on the `back` layer spans the row's full height
 * behind the lanes and takes none. A span is a tinted block: its series' registered `{ light, dark }`
 * pair mixed into the card at `TINT`, outlined, or hatched (one grammar with `BandStrip`: solid is
 * work, hatched waits, outline is to come, a ring is a mark); with one lane series the spans paint neutral and the
 * accent is kept for the focused span. A datum with no end is a point; coincident points take a lane each. A mark
 * draws at least `MIN_MARK_PX`. Labels are placed by the kit's lane pass at the plot's own px width
 * (after, inside, before, else dropped by priority; never cut), so no page writes a breakpoint.
 * Built like `Heatmap`: its own definition on `core/compile` and the host, because `CartesianChart`
 * has no band y.
 */
import { decorative } from '@tanstack/charts/mark/decorative'
import { rect } from '@tanstack/charts/rect'
import { ruleX } from '@tanstack/charts/rule'
import { text } from '@tanstack/charts/text'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scaleUtc } from '@tanstack/charts/scales/time'
import type {
  ChartBounds,
  ChartBuildContext,
  ChartPoint,
  StoredChartSpec,
} from '@tanstack/charts/types/core'
import { useCallback, useId, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactElement } from 'react'
import type { BasaltProps } from '../../common/props'
import type { Empty } from '../../core/phase'
import { useIntl } from '../../core/provider-props'
import { EXACT_DIGITS, numberFormat } from '../../format/shared'
import type { Phase, QueryStateLike } from '../../core/ports'
import { BASALT, alpha } from '../../tokens'
import type { GroupRef } from '../../tokens/core'
import { resolveContainerClass } from '../../tokens/size-classes'
import { HEIGHT_MIN } from '../box'
import { exactClock, headerDay } from '../chart-dates'
import type { ChartName, ChartSelection, SeriesColor, YConfig } from '../contract'
import type { FocusSource } from '../../core/focus-store'
import { engineRow, xGuide } from '../core/compile'
import type { CartesianDefinition } from '../core/compile'
import { engineTooltip } from '../core/cursor'
import { cardPortal } from '../core/portal'
import { xScaleFor } from '../core/scales'
import { CHART_THEME, CV, CV_STATUS, GRID_LINE } from '../core/theme'
import { useFocusHandle } from '../focus'
import { idPrefixOf } from '../host'
import { dateTickFormat } from '../date-tick-format'
import { ChartLegend } from '../legend'
import { resolveChartState } from '../state'
import type { ChartSeries, ChartTooltipRow, ResponsiveChartHeight } from '../types'
import { cssColor, toChartState } from './cartesian-adapt'
import { chartSelection, indexMap, withSelection } from './cartesian-selection'
import { HatchDefs, hatchCss, hatchUrl } from './hatch'
import type { Hatch } from './hatch'
import { assignLanes } from '../../core/lanes'
import { mark } from '../../core/messages/mark'
import { useMessages } from '../../core/messages/use-messages'
import { fitLabel, placeLaneLabels, slackWidth } from './interval-layout'
import type { PlacedLaneLabel } from './interval-layout'
import { RowPlot, RowRoot, rowAxis } from './row-plot'
import { TimeRule, useTimeCursor } from './time-rule'

/** A value the x axis spans: a number (minutes, ms, a count) or a `Date`. */
export type IntervalX = number | Date

/** One series of spans: its legend entry and its paint. */
export type IntervalSeries<K extends string = string> = {
  key: K
  label: string
  /** A `{ light, dark }` pair from the app's series file, or a `groupTokens` ref. */
  color: SeriesColor | GroupRef
  /**
   * `solid` (default) tints the span; `hatched` draws diagonal lines in its color on a pale ground
   * (waiting); `outline` draws it hollow (declined, planned, free).
   */
  fill?: 'solid' | 'outline' | 'hatched' | undefined
  /**
   * A span of this series with no end (`getEnd` returns `null`) is still running: it runs to the
   * end of the axis with an open right side, not a point.
   */
  open?: boolean | undefined
  /**
   * `back` draws the series' spans the row's full height behind the lanes, taking no lane (a free
   * block, a maintenance window). Default `lane`.
   */
  layer?: 'lane' | 'back' | undefined
  /** `false` keeps it out of the legend. */
  legend?: false | undefined
}

export type IntervalTrackProps<
  T,
  X extends IntervalX = IntervalX,
  K extends string = string,
> = BasaltProps &
  ChartName & {
    data: readonly T[]
    /** The row a datum sits on (a day, a step, a host). */
    getRow: (d: T) => string
    /** Explicit row order, top to bottom. Default: first seen in `data`. A row with no data still draws. */
    rows?: readonly string[] | undefined
    /** A row's axis label. Default: the row key. Cut with an ellipsis where it does not fit. */
    formatRow?: ((row: string) => string) | undefined
    getStart: (d: T) => X
    /** The span's end; `null` or omitted draws a point event at the start, on an `open` series a span to the axis' end. */
    getEnd?: ((d: T) => X | null) | undefined
    series: readonly IntervalSeries<K>[]
    getSeries: (d: T) => K
    /** A span's label, placed by the lane pass; `null` for none. */
    getLabel?: ((d: T) => string | null) | undefined
    /** Which label wins room first. Default: the span's length (a point ranks last). */
    getPriority?: ((d: T) => number) | undefined
    /** A row's own extent (working hours), drawn as a quiet band behind its spans. */
    rowExtent?: ((row: string) => readonly [X, X] | null) | undefined
    /** `[min, max]` of the x axis. Default: the extent of the spans and the row extents. */
    xDomain?: readonly [X, X] | undefined
    /** Tick and tooltip text for an x value. */
    formatX?: ((x: X) => string) | undefined
    /** A tick count, or the exact tick values. Default: round ticks by the container class. */
    xTicks?: number | readonly X[] | undefined
    /** The x axis name with its unit. */
    xTitle?: string | undefined
    /**
     * The left and right margins in px, locked: the numbers a chart above takes in `y`, so both plots
     * stand on one pixel column. Row labels are cut to the left one, and `rowEnd` stands in the right.
     * Default: what the labels need.
     */
    y?: Pick<YConfig, 'gutter' | 'gutterEnd'> | undefined
    /**
     * The shared cursor group, with `xDomain`: the group's line runs through the track, and the
     * pointer over the track writes it. A chart joins one with the same name in its `cursor`.
     */
    cursor?: string | undefined
    /**
     * With `cursor`: the width of one column of the axis (ms on a time axis). The line stands in the
     * middle of the column the cursor is in, as on a chart of slots (`x.end`).
     */
    xStep?: number | undefined
    /** `false` hides the legend. */
    legend?: false | undefined
    /** A ring round a span in a status tone (a run that was for nothing): `warn`, `bad` or none. */
    getMark?: ((d: T) => 'warn' | 'bad' | null) | undefined
    /**
     * A click and Enter propose the span under the pointer or focus, a click on blank ground
     * `null`; the selected span takes a ring in the brand color.
     */
    selection?: ChartSelection<T> | undefined
    /** A figure at the end of each row (a sum), right aligned with tabular figures. */
    rowEnd?: ((row: string) => string) | undefined
    /** Rows after the span row (a status, an owner). `false` turns the tooltip off. */
    tooltip?:
      | false
      | { rows?: ((d: T) => readonly Omit<ChartTooltipRow, 'status'>[]) | undefined }
      | undefined
    /**
     * `useChartFocus(data, …)`: pointing at a span or stepping with the arrow keys focuses it, it takes a
     * ring (a lane span also lifts one tone) while every other span keeps its paint, and `focus.readout` drives a card
     * fact. The track stays one tab stop.
     */
    focus?: FocusSource<T> | undefined
    /** A fixed height, or `'fill'` (a `ChartCard` box) to take the parent's. Default: by lane count. */
    height?: number | ResponsiveChartHeight | 'fill' | undefined
    /** The load state, as on every data part: a `Phase` or a query result. */
    phase?: Phase | QueryStateLike | undefined
    /** The measured-empty state once the query settled; `cause` is the line the tile prints. */
    empty?: Empty | null | undefined
  }

/** Px per lane at the natural height, and the air round a row's lanes, in lanes. */
const LANE_PX = 26
const ROW_PAD = 0.15
/** A span's share of its lane. */
const SPAN_INSET = 0.08
const MARGIN_TOP = 4
const LABEL_SIZE = BASALT.text.micro
/** The x tick row under the plot, and the axis title under it. */
const X_AXIS_PX = LABEL_SIZE + 14
const X_TITLE_PX = LABEL_SIZE + 8
const LABEL_GAP = 4
/** The least a mark paints, px: a short span or a point is widened to it, centred on its time. */
const MIN_MARK_PX = 6
/** The rect mark's default inset per edge, px: a box paints this much inside its edges. */
const RECT_INSET_PX = 0.75
/** Row labels take at most this share of the chart's width. */
const ROW_LABEL_SHARE = 0.3
const ROW_LABEL_AIR = 8
const OUTLINE_PX = 1
const RADIUS = 3
/** The focused span's ring, px. */
const LIFT_PX = 1.5
/** The card-colored seam round a tinted span, px: two neighbours of one series read as two. */
const SEAM_PX = 1
/** The row extent's band: a quiet neutral, under the tint of the quietest span. */
const BAND_SHARE = 0.08

/** A ring's stroke by tone, px: told apart by weight as well as hue. */
const MARK_PX = { warn: 1.5, bad: 2.5 } as const
/** A selected span's ring, px. */
const SELECT_PX = 2
/** Air before a row's end figure, px. */
const ROW_END_AIR = 8

/**
 * The most of a color mixed into the card that still holds `ink` at 4.5:1 for any color at all
 * (black on the light card, white on the dark one): 43 % and 25 % with the shipped tokens, held here
 * with a margin for a derived palette. A focused lane span lifts to it (a back span takes a ring only); `interval-ink.test.tsx` holds it.
 */
export const TINT_CAP = { light: 0.4, dark: 0.22 } as const
/** A span's share of its color at rest, under the cap, so an inside label is always `ink`. */
export const TINT = { light: 0.16, dark: 0.16 } as const
/** A color mixed into the card at its scheme's share: an opaque fill, so its contrast is known. */
export const tint = (color: string, share: { light: number; dark: number }): string =>
  `light-dark(${mixCard(color, share.light)}, ${mixCard(color, share.dark)})`
const mixCard = (color: string, share: number): string =>
  `color-mix(in srgb, ${color} ${Math.round(share * 100)}%, ${CV.surface})`
/** Round x ticks per container class. */
const TICKS = { micro: 2, narrow: 3, regular: 5, wide: 8 } as const

const DAY_MS = 86_400_000

type Item<T> = {
  i: number
  d: T
  row: number
  /** The lane, or -1 on the `back` layer. */
  lane: number
  start: number
  end: number
  point: boolean
  /** No end yet, on a series marked `open`: it runs to the end of the axis. */
  open: boolean
  series: string
  label: string | null
  priority: number
}

/** A drawn span on the y unit scale (0 at the top): `y1`..`y2` in lanes, `x1`..`x2` in data. */
type Box<T> = {
  id: number
  x1: number
  x2: number
  y1: number
  y2: number
  item: Item<T> | null
  /** What the engine hands the focus on a pointer: the span's own datum. */
  datum: T | null
}

type Text = {
  id: number
  x: number
  y: number
  text: string
  fill: string
  anchor: 'start' | 'end'
  dx: number
}

const toNum = (x: IntervalX): number => (x instanceof Date ? x.getTime() : x)

/** Lanes per row, each datum's lane, and the unit band each row spans. */
function trackModel<T>(input: {
  data: readonly T[]
  rows: readonly string[]
  getRow: (d: T) => string
  getStart: (d: T) => IntervalX
  getEnd: ((d: T) => IntervalX | null) | undefined
  getSeries: (d: T) => string
  getLabel: ((d: T) => string | null) | undefined
  getPriority: ((d: T) => number) | undefined
  back: ReadonlySet<string>
  open: ReadonlySet<string>
}) {
  const { data, rows } = input
  const rowIndex = new Map(rows.map((r, i) => [r, i]))
  const raw = data.flatMap((d, i) => {
    const row = rowIndex.get(input.getRow(d))
    if (row === undefined) return []
    const start = toNum(input.getStart(d))
    const endX = input.getEnd?.(d) ?? null
    const series = input.getSeries(d)
    const open = endX === null && input.open.has(series)
    const end = endX === null ? start : Math.max(start, toNum(endX))
    return [{ i, d, row, start, end, series, open }]
  })
  const items: Item<T>[] = []
  const laneCounts = rows.map((_, r) => {
    const own = raw.filter((it) => it.row === r)
    const laned = own.filter((it) => !input.back.has(it.series))
    // An open span holds its lane to the end of the axis.
    const { lanes, count } = assignLanes(
      laned.map((it) => (it.open ? { ...it, end: Number.MAX_SAFE_INTEGER } : it)),
    )
    for (const it of own) {
      const k = laned.indexOf(it)
      items.push({
        ...it,
        lane: k === -1 ? -1 : (lanes[k] ?? 0),
        point: it.end === it.start && !it.open,
        label: input.getLabel?.(it.d) ?? null,
        priority: input.getPriority?.(it.d) ?? it.end - it.start,
      })
    }
    return count
  })
  const tops: number[] = []
  let total = 0
  for (const n of laneCounts) {
    tops.push(total)
    total += n + 2 * ROW_PAD
  }
  return { items, laneCounts, tops, total: Math.max(total, 1) }
}

/**
 * Rows of spans and point events on one shared x axis, with labels the kit places or drops.
 *
 * @useWhen spans or dated points sit on rows over time: a calendar week by the hour, the steps of a run, outages by day, shifts by person, items that wait for a date (no `getEnd`, no value)
 * @neverWhen the spans are one gap-free row of states (use BandStrip), a value is the answer (use Bars or Lines), or tasks depend on each other (a dependency view)
 * @instead Schedule, EventList
 */
export function IntervalTrack<T, X extends IntervalX = IntervalX, K extends string = string>(
  props: IntervalTrackProps<T, X, K>,
): ReactElement {
  const ariaLabel = props.label
  const {
    data,
    getRow,
    formatRow = String,
    getStart,
    getEnd,
    series,
    getSeries,
    getLabel,
    getPriority,
    rowExtent,
    xDomain,
    formatX,
    xTicks,
    xTitle,
    y,
    cursor,
    xStep,
    legend,
    tooltip,
    focus: focusSource,
    getMark,
    selection,
    rowEnd,
    height,
    phase,
    empty,
    className,
    style,
  } = props
  const gutter = y?.gutter
  const gutterEnd = y?.gutterEnd
  // The host reads the focus itself, so the page that holds the scope never renders for a hover.
  const focus = useFocusHandle(focusSource)
  const state = toChartState(phase, empty)
  const chartId = useId()
  const { locale } = useIntl()
  const t = useMessages(mark)
  const focused = focus?.datum ?? null
  // A boolean, not the handle: the handle is a new object every render and would rebuild the chart.
  const ownsKeys = focus !== undefined
  // One box object per datum across rebuilds: the engine re-reports focus whenever the focused
  // point's datum changes identity, and a fresh box per build would loop focus and render.
  const boxCache = useRef(new Map<number, Box<T>>())
  const tooltipRows = tooltip === false ? undefined : tooltip?.rows
  const showTooltip = tooltip !== false
  const rows = useMemo(
    () => props.rows ?? [...new Set(data.map(getRow))],
    [props.rows, data, getRow],
  )
  const seriesByKey = useMemo(
    () => new Map<string, IntervalSeries>(series.map((s) => [s.key, s])),
    [series],
  )
  const back = useMemo(
    () => new Set<string>(series.filter((s) => s.layer === 'back').map((s) => s.key)),
    [series],
  )
  const open = useMemo(
    () => new Set<string>(series.filter((s) => s.open === true).map((s) => s.key)),
    [series],
  )
  const model = useMemo(
    () =>
      trackModel({
        data,
        rows,
        getRow,
        getStart,
        getEnd,
        getSeries,
        getLabel,
        getPriority,
        back,
        open,
      }),
    [data, rows, getRow, getStart, getEnd, getSeries, getLabel, getPriority, back, open],
  )
  // One pattern per hatched series: its paint on the tint a solid span of it would take.
  const hatches = useMemo(() => {
    const single = isOneSeries(series)
    return new Map<string, Hatch>(
      series.flatMap((s, i) => {
        if (s.fill !== 'hatched') return []
        const color = paintOf(s, single)
        const id = `${idPrefixOf(chartId, 'hatch')}-${i}`
        return [[s.key, { id, color, ground: tint(color, TINT) }] as const]
      }),
    )
  }, [series, chartId])
  const indexOf = useMemo(() => indexMap(data), [data])
  const pick = selection?.onSelect
  const selected = selection?.selected ?? null
  const controller = useMemo(
    () =>
      pick === undefined ? undefined : chartSelection(data, indexOf, { selected, onSelect: pick }),
    [data, indexOf, selected, pick],
  )
  const markWord = (d: T): string | undefined => {
    const tone = getMark?.(d) ?? null
    return tone === null ? undefined : t(tone === 'warn' ? 'mark.warnMark' : 'mark.badMark')
  }
  const fill = height === 'fill'
  const boxHeight =
    height ??
    Math.max(
      HEIGHT_MIN,
      Math.round(model.total * LANE_PX + MARGIN_TOP + X_AXIS_PX + (xTitle ? X_TITLE_PX : 0)),
    )

  const definition = useMemo<CartesianDefinition>(() => {
    const { items, laneCounts, tops, total } = model
    const given = rows.map((r) => rowExtent?.(r) ?? null)
    const extents = given.map((e) => (e === null ? null : ([toNum(e[0]), toNum(e[1])] as const)))
    const xs = [
      ...items.flatMap((it) => [it.start, it.end]),
      ...extents.flatMap((e) => (e === null ? [] : [...e])),
    ]
    const first = data[0]
    const isDate =
      (first !== undefined && getStart(first) instanceof Date) ||
      xDomain?.[0] instanceof Date ||
      given.find((e) => e !== null)?.[0] instanceof Date
    const domain =
      xDomain === undefined ? undefined : ([toNum(xDomain[0]), toNum(xDomain[1])] as const)
    const xModel = xScaleFor<number>(xs.length > 0 ? xs : [0, 1], false, domain)
    const [lo, hi] = xModel.extent ?? [0, 1]
    const span = hi > lo ? hi - lo : 1
    const asX = (v: number): X => (isDate ? new Date(v) : v) as X
    // An instant in full: the date with its clock time, or the number with every digit.
    const instantText = (v: number): string => {
      if (formatX) return formatX(asX(v))
      if (!isDate) return numberFormat(locale, EXACT_DIGITS).format(v)
      const at = new Date(v)
      const day = headerDay(at, locale)
      return v % DAY_MS === 0 ? day : `${day} ${exactClock(at, locale)}`
    }
    const laneTop = (it: Item<T>): number => (tops[it.row] ?? 0) + ROW_PAD + Math.max(0, it.lane)
    const rowBand = (r: number): [number, number] => [
      (tops[r] ?? 0) + ROW_PAD * 0.5,
      (tops[r] ?? 0) + (laneCounts[r] ?? 1) + ROW_PAD * 1.5,
    ]
    const header = (it: Item<T>): string => {
      const name = it.label ?? formatRow(rows[it.row] ?? '')
      const tone = getMark?.(it.d) ?? null
      return tone === null
        ? name
        : `${name}, ${t(tone === 'warn' ? 'mark.warnMark' : 'mark.badMark')}`
    }

    const tooltipOptions = showTooltip
      ? {
          use: engineTooltip,
          portal: cardPortal('card'),
          placement: ['bottom', 'top'] as const,
          content: (points: readonly ChartPoint[]) => {
            const it = (points[0]?.datum as Box<T> | undefined)?.item
            if (!it) return { rows: [] }
            const s = seriesByKey.get(it.series)
            const when = it.point
              ? instantText(it.start)
              : it.open
                ? t('mark.openFrom', instantText(it.start))
                : t('mark.rangeBetween', instantText(it.start), instantText(it.end))
            const head: ChartTooltipRow = {
              label: s?.label ?? it.series,
              value: when,
              ...(s && { color: paintOf(s, isOneSeries(series)) }),
            }
            return {
              title: header(it),
              rows: [head, ...(tooltipRows?.(it.d) ?? [])].map(engineRow),
            }
          },
        }
      : (false as const)

    const compiled: CartesianDefinition = {
      chart: ({ width, height: boxPx }: ChartBuildContext): StoredChartSpec => {
        const cls = resolveContainerClass(width)
        // Round ticks over the domain (whole hours on a time axis), as many as the class holds.
        const count = typeof xTicks === 'number' ? xTicks : TICKS[cls]
        const tickValues = Array.isArray(xTicks)
          ? xTicks.map(toNum)
          : isDate
            ? scaleUtc()
                .domain([new Date(lo), new Date(hi)])
                .ticks(count)
                .map((d) => d.getTime())
            : scaleLinear().domain([lo, hi]).ticks(count)
        // Tick text goes by the tick step (a day, a clock time); the default never abbreviates.
        const dateTick =
          formatX === undefined && isDate
            ? dateTickFormat(
                tickValues.map((v) => new Date(v)),
                locale,
              )
            : undefined
        const tickText = (v: number): string => (dateTick ? dateTick(new Date(v)) : instantText(v))
        // Row labels: as wide as the widest needs, at most a share of the chart, cut to fit; measured
        // with the lane pass's slack, so a wider face than the width table still fits its gutter.
        const measure = (t: string): number => slackWidth(t, LABEL_SIZE)
        const room =
          gutter === undefined
            ? Math.max(24, width * ROW_LABEL_SHARE)
            : Math.max(0, gutter - ROW_LABEL_AIR)
        const rowText = rows.map((r) => fitLabel(formatRow(r), room, LABEL_SIZE))
        const widest = Math.max(0, ...rowText.map(measure))
        const left = gutter ?? Math.ceil(widest) + ROW_LABEL_AIR
        const endText = rowEnd === undefined ? [] : rows.map(rowEnd)
        const endRoom =
          endText.length > 0 ? Math.ceil(Math.max(0, ...endText.map(measure))) + ROW_END_AIR : 0
        const right = gutterEnd ?? Math.max(Math.ceil(measure(tickText(hi)) / 2) + 2, endRoom)
        const bottom = X_AXIS_PX + (xTitle ? X_TITLE_PX : 0)
        const plotW = Math.max(1, width - left - right)
        const plotH = Math.max(1, boxPx - MARGIN_TOP - bottom)
        const px = (v: number): number => ((v - lo) / span) * plotW
        const minSpan = ((MIN_MARK_PX + 2 * RECT_INSET_PX) * span) / plotW
        // A mark draws at least MIN_MARK_PX: a short span or a point is widened about its time and
        // held inside the plot, so a mark at the edge never reaches the row labels.
        const markX = (it: Item<T>): [number, number] => {
          const end = it.open ? hi : it.end
          if (end - it.start >= minSpan) return [it.start, end]
          const mid = (it.start + end) / 2
          const x1 = Math.max(lo, Math.min(mid - minSpan / 2, hi - minSpan))
          return [x1, x1 + minSpan]
        }
        const labelsFit = plotH / total >= LABEL_SIZE + 2

        const boxOf = (it: Item<T>): Box<T> => {
          const [b0, b1] = rowBand(it.row)
          const y = laneTop(it)
          const [x1, x2] = markX(it)
          const next: Box<T> = {
            id: it.i,
            x1,
            x2,
            y1: it.lane < 0 ? b0 : y + SPAN_INSET,
            y2: it.lane < 0 ? b1 : y + 1 - SPAN_INSET,
            item: it,
            datum: it.d,
          }
          const kept = boxCache.current.get(it.i)
          if (kept === undefined) boxCache.current.set(it.i, next)
          return kept === undefined ? next : Object.assign(kept, next)
        }
        const isFocused = (it: Item<T>): boolean => focused !== null && it.d === focused
        const single = isOneSeries(series)

        const marks = []
        marks.push(
          decorative(
            ruleX(tickValues, {
              id: 'grid',
              x: (v: number) => v,
              stroke: CV.grid,
              ...GRID_LINE,
            }),
          ),
        )
        const backdrops: Box<T>[] = extents.flatMap((e, r) => {
          if (e === null) return []
          const [y1, y2] = rowBand(r)
          return [{ id: -1 - r, x1: e[0], x2: e[1], y1, y2, item: null, datum: null }]
        })
        if (backdrops.length > 0)
          marks.push(
            decorative(
              rect(backdrops, {
                id: 'row-extent',
                ...AT_BOX,
                fill: alpha(CV.neutral, BAND_SHARE),
                radius: RADIUS,
              }),
            ),
          )
        // The back layer first, so a lane span over it wins the pointer.
        const ordered = [
          ...series.filter((s) => s.layer === 'back'),
          ...series.filter((s) => s.layer !== 'back'),
        ]
        // One interactive mark per series (two where it has open spans), the same whatever is focused, so the pointer's hit never moves.
        for (const s of ordered) {
          const boxes = items.filter((it) => it.series === s.key).map(boxOf)
          if (boxes.length === 0) continue
          const color = paintOf(s, single)
          const hatch = hatches.get(s.key)
          const paint = hatch ? hatchUrl(hatch.id) : seriesPaint(s, single)
          // An open span is a mark of its own: cut square at the axis' end and, as an outline, with no
          // stroke of its own. Its edges are drawn below, three of four.
          for (const open of [false, true]) {
            const own = boxes.filter((b) => (b.item?.open === true) === open)
            if (own.length === 0) continue
            marks.push(
              rect(own, {
                id: open ? `span:${s.key}:open` : `span:${s.key}`,
                ...AT_BOX,
                radius: open ? 0 : RADIUS,
                ...(s.fill === 'outline'
                  ? { fill: CV.surface, stroke: open ? 'none' : color, strokeWidth: OUTLINE_PX }
                  : { fill: paint, stroke: CV.surface, strokeWidth: SEAM_PX }),
              }),
            )
          }
        }
        // The open right side: an edge above, below and before the span, none after it.
        const openBoxes = items.filter((it) => it.open).map(boxOf)
        for (const s of ordered) {
          const own = openBoxes.filter((b) => b.item?.series === s.key)
          if (own.length === 0) continue
          // Three thin boxes: an engine rule spans the whole plot, an edge only its span.
          const color = paintOf(s, single)
          const wide = (LIFT_PX * span) / plotW
          const high = (LIFT_PX * total) / plotH
          const edges: [string, (b: Box<T>) => Box<T>][] = [
            ['top', (b) => ({ ...b, y2: b.y1 + high })],
            ['bottom', (b) => ({ ...b, y1: b.y2 - high })],
            ['start', (b) => ({ ...b, x2: b.x1 + wide })],
          ]
          for (const [side, cut] of edges)
            marks.push(
              decorative(
                rect(own.map(cut), {
                  id: `open-${side}:${s.key}`,
                  ...AT_BOX,
                  inset: 0,
                  fill: color,
                }),
              ),
            )
        }
        // The focused span takes a ring in its own color (the accent on a one-series track) and a lane
        // span lifts one tone, to the cap; every other span keeps its paint. Decorative: no pointer.
        for (const it of items.filter(isFocused)) {
          const s = seriesByKey.get(it.series)
          if (s === undefined) continue
          const ring = isNeutral(s, single) ? CV.brand : cssColor(s.color)
          marks.push(
            decorative(
              rect([boxOf(it)], {
                id: 'lift',
                ...AT_BOX,
                radius: RADIUS,
                // A back span is a ring only: a tint over its full row would cover the lanes on it.
                // A tint would cover a hatched span's lines: it takes the ring only.
                fill:
                  s.fill === 'outline' || s.fill === 'hatched' || s.layer === 'back'
                    ? 'none'
                    : tint(ring, TINT_CAP),
                stroke: ring,
                strokeWidth: LIFT_PX,
              }),
            ),
          )
        }

        // Labels, one lane at a time at the plot's px width; a back span labels in its row's first lane.
        const texts: Text[] = []
        if (labelsFit) {
          const lanes = new Map<string, Item<T>[]>()
          for (const it of items) {
            const k = `${it.row}:${Math.max(0, it.lane)}`
            lanes.set(k, [...(lanes.get(k) ?? []), it])
          }
          for (const lane of lanes.values()) {
            const spans = lane.map((it) => {
              const b = boxOf(it)
              return { key: it.i, from: px(b.x1), to: px(b.x2) }
            })
            const marksOn = spans.filter((sp) => lane.find((it) => it.i === sp.key)?.lane !== -1)
            const labels = lane.flatMap((it) => {
              const sp = spans.find((x) => x.key === it.i)
              return it.label === null || sp === undefined
                ? []
                : [
                    {
                      ...sp,
                      text: it.label,
                      priority: it.priority,
                      noInside: hatches.has(it.series),
                    },
                  ]
            })
            const { placed } = placeLaneLabels(labels, marksOn, {
              width: plotW,
              size: LABEL_SIZE,
              gap: LABEL_GAP,
            })
            for (const p of placed) {
              const it = lane.find((x) => x.i === p.key)
              if (it) texts.push(textOf(it, p))
            }
          }
        }
        if (texts.length > 0)
          marks.push(
            decorative(
              text(texts, {
                id: 'labels',
                x: 'x',
                y: 'y',
                key: 'id',
                text: 'text',
                fill: (t: Text) => t.fill,
                anchor: (t: Text) => t.anchor,
                dx: (t: Text) => t.dx,
                fontSize: LABEL_SIZE,
              }),
            ),
          )

        // Rings last, a little outside the span, so no neighbour cuts one.
        for (const tone of ['warn', 'bad'] as const) {
          const ringed = items.filter((it) => getMark?.(it.d) === tone).map(boxOf)
          if (ringed.length > 0)
            marks.push(
              decorative(
                rect(ringed, {
                  id: `ring-${tone}`,
                  ...AT_BOX,
                  radius: RADIUS,
                  inset: 0,
                  fill: 'none',
                  stroke: CV_STATUS[tone],
                  strokeWidth: MARK_PX[tone],
                }),
              ),
            )
        }
        const picked = selected === null ? [] : items.filter((it) => it.d === selected).map(boxOf)
        if (picked.length > 0)
          marks.push(
            decorative(
              rect(picked, {
                id: 'selection',
                ...AT_BOX,
                radius: RADIUS,
                inset: -SELECT_PX / 2,
                fill: 'none',
                stroke: CV.brand,
                strokeWidth: SELECT_PX,
              }),
            ),
          )
        if (endText.length > 0) {
          const ends = endText.map((value, r) => ({
            id: r,
            x: hi,
            y: (tops[r] ?? 0) + ROW_PAD + (laneCounts[r] ?? 1) / 2,
            text: value,
          }))
          marks.push(
            decorative(
              text(ends, {
                id: 'row-ends',
                x: 'x',
                y: 'y',
                key: 'id',
                text: 'text',
                fill: CV.ink,
                anchor: 'end',
                dx: right,
                fontSize: LABEL_SIZE,
              }),
            ),
          )
        }

        const guide = xGuide({
          model: xModel,
          xTicks: tickValues,
          format: (v) => tickText(+v),
          title: xTitle,
          cls,
          width,
        })
        const centres = rows.map((_, r) => (tops[r] ?? 0) + ROW_PAD + (laneCounts[r] ?? 1) / 2)
        return {
          marks,
          margin: { left, right, top: MARGIN_TOP, bottom },
          scales: {
            x: { scale: xModel.scale, ...guide },
            y: rowAxis(total, centres, rowText, LABEL_SIZE),
          },
          theme: CHART_THEME,
        } as StoredChartSpec

        function textOf(it: Item<T>, p: PlacedLaneLabel): Text {
          const b = boxOf(it)
          const y = it.lane < 0 ? laneTop(it) + 0.5 : (b.y1 + b.y2) / 2
          const s = seriesByKey.get(it.series)
          // Ink by what the label sits on: a tinted span is under the cap, so `ink` holds on it; the
          // card and the row band take the muted ink, which holds on both.
          const onBar = p.spot === 'inside' && s?.fill !== 'outline'
          const base = { id: it.i, y, text: p.text, fill: onBar ? CV.ink : CV.inkMuted }
          if (p.spot === 'after') return { ...base, x: b.x2, anchor: 'start', dx: LABEL_GAP }
          if (p.spot === 'inside') return { ...base, x: b.x2, anchor: 'end', dx: -LABEL_GAP }
          return { ...base, x: b.x1, anchor: 'end', dx: -LABEL_GAP }
        }
      },
      tooltip: tooltipOptions,
      // With `focus` the wrapper is the one tab stop and steps the track itself.
      ...(ownsKeys && { keyboard: false as const }),
      // With a selection a click names what it is on: blank ground is `null`, not the nearest span.
      ...(controller !== undefined && { maxFocusDistance: 4 }),
    }
    return withSelection(
      compiled,
      controller as unknown as CartesianDefinition['selection'] | undefined,
    )
  }, [
    boxCache,
    hatches,
    getMark,
    selected,
    rowEnd,
    controller,
    model,
    rows,
    rowExtent,
    data,
    getStart,
    xDomain,
    formatX,
    xTicks,
    xTitle,
    formatRow,
    series,
    seriesByKey,
    focused,
    showTooltip,
    tooltipRows,
    ownsKeys,
    locale,
    t,
    gutter,
    gutterEnd,
  ])

  const legendSeries = useMemo<ChartSeries<T>[]>(
    () =>
      series.map((s) => ({
        key: s.key,
        label: s.label,
        // The swatch shows the paint its spans take: neutral on a one-series track, tinted when solid.
        color: seriesPaint(s, isOneSeries(series)),
        mark: s.fill === 'outline' ? ('hollow' as const) : ('bar' as const),
        ...(s.fill === 'hatched' && {
          hatch: hatchCss(
            paintOf(s, isOneSeries(series)),
            tint(paintOf(s, isOneSeries(series)), TINT),
          ),
        }),
        ...(s.legend !== undefined && { legend: s.legend }),
        getValue: () => null,
      })),
    [series],
  )
  const engineHeight = fill ? 'fill' : boxHeight
  // The plot's place in the box, known after a layout: where the cursor's line and pointer live.
  const [frame, setFrame] = useState<ChartBounds | null>(null)
  const onFrame = useCallback((next: ChartBounds) => {
    setFrame((was) =>
      was !== null &&
      was.x === next.x &&
      was.y === next.y &&
      was.width === next.width &&
      was.height === next.height
        ? was
        : next,
    )
  }, [])
  const [plotBox, setPlotBox] = useState<HTMLDivElement | null>(null)
  const share = useTimeCursor(plotBox, {
    group: frame === null ? undefined : cursor,
    span: xDomain && {
      from: toNum(xDomain[0]),
      to: toNum(xDomain[1]),
      step: xStep,
      date: xDomain[0] instanceof Date,
    },
    plot: () => ({ left: frame?.x ?? 0, width: frame?.width ?? 0 }),
    layer: true,
  })
  return (
    <RowRoot
      kind="interval-track"
      fill={fill}
      {...(className !== undefined && { className })}
      {...(style !== undefined && { style })}
    >
      <RowPlot
        definition={definition}
        label={ariaLabel}
        state={state}
        height={engineHeight}
        chartId={chartId}
        focus={focus}
        {...(cursor !== undefined && {
          onFrame,
          overlay: (
            <div ref={setPlotBox} style={CURSOR_LAYER}>
              {share !== null && frame !== null && (
                <TimeRule
                  left={frame.x + share * frame.width}
                  top={frame.y}
                  height={frame.height}
                />
              )}
            </div>
          ),
        })}
        onKey={(key, index) => {
          // The wrapper owns the keys, so Enter proposes the focused span here.
          if (key === 'Enter' && pick !== undefined && index !== null) {
            pick(focus?.items[index] ?? null)
            return index
          }
          const at = index === null ? undefined : focus?.items[index]
          return stepTrack(model.items, key, at, (d) => (focus?.items ?? []).indexOf(d))
        }}
      >
        {/* The app words the focus readout; the ring's tone is the track's to say. */}
        <span aria-live="polite" data-mark-live="" style={SR_ONLY}>
          {focused === null ? '' : markWord(focused)}
        </span>
      </RowPlot>
      {legend !== false && legendSeries.some((s) => s.legend !== false) && (
        <ChartLegend
          series={legendSeries}
          hidden={NONE_HIDDEN}
          mode="chips"
          groups={false}
          toggle={false}
          onToggle={noop}
          onHighlight={noop}
          concealed={resolveChartState(state) !== null}
        />
      )}
      <HatchDefs hatches={[...hatches.values()]} />
    </RowRoot>
  )
}

/** The box of the cursor's line: it takes no pointer, so the chart under it keeps every one. */
const CURSOR_LAYER: CSSProperties = { position: 'absolute', inset: 0, pointerEvents: 'none' }

const SR_ONLY: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
}
const AT_BOX = { x1: 'x1', x2: 'x2', y1: 'y1', y2: 'y2', key: 'id' } as const
/**
 * Color names a category only when there are two: one lane series paints neutral, and the accent is
 * kept for the focused span. A back series keeps its own color.
 */
const isOneSeries = (series: readonly IntervalSeries[]): boolean =>
  series.filter((s) => s.layer !== 'back').length <= 1
const isNeutral = (s: IntervalSeries, single: boolean): boolean => single && s.layer !== 'back'
const paintOf = (s: IntervalSeries, single: boolean): string =>
  isNeutral(s, single) ? CV.line : cssColor(s.color)
/** What a series shows in its legend swatch and paints its spans with: a solid span's tint, an outline's stroke. */
const seriesPaint = (s: IntervalSeries, single: boolean): string =>
  s.fill === 'outline' ? paintOf(s, single) : tint(paintOf(s, single), TINT)
const NONE_HIDDEN: ReadonlySet<string> = new Set()
const noop = (): void => {}
// A column: the box takes the height the legend row leaves, so the legend sits inside the parent.

/**
 * The arrow keys over a track: Left and Right step along the row in start order, Up and Down move to
 * the adjacent row's span nearest in start, Home and End are the first and last span, Escape clears.
 * From no focus the first key lands on the first span (Left, Up and End: the last).
 */
export function stepTrack<T>(
  items: readonly { d: T; row: number; start: number }[],
  key: string,
  current: T | undefined,
  indexOf: (d: T) => number,
): number | null | undefined {
  if (key === 'Escape') return null
  const moves = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']
  if (!moves.includes(key)) return undefined
  const order = items.toSorted((a, b) => a.row - b.row || a.start - b.start)
  const pick = (it: { d: T } | undefined): number | undefined =>
    it === undefined ? undefined : indexOf(it.d)
  const here = order.find((it) => it.d === current)
  const back = key === 'ArrowLeft' || key === 'ArrowUp' || key === 'End'
  if (key === 'Home' || key === 'End' || here === undefined)
    return pick(back ? order.at(-1) : order[0])
  const at = order.indexOf(here)
  if (key === 'ArrowRight' || key === 'ArrowLeft') {
    const next = order[at + (key === 'ArrowRight' ? 1 : -1)]
    return pick(next !== undefined && next.row === here.row ? next : here)
  }
  const rowsWith = [...new Set(order.map((it) => it.row))]
  const target = rowsWith[rowsWith.indexOf(here.row) + (key === 'ArrowDown' ? 1 : -1)]
  if (target === undefined) return pick(here)
  const nearest = order
    .filter((it) => it.row === target)
    .reduce((best, it) =>
      Math.abs(it.start - here.start) < Math.abs(best.start - here.start) ? it : best,
    )
  return pick(nearest)
}
