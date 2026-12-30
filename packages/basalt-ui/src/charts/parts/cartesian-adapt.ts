/**
 * The v3 prop vocabulary (`charts/contract.ts`) in, the engine-side chart spec out. Pure and
 * React-free. v3 `Series` is a union by `mark`; the compiler in `core/compile.ts` reads one flat
 * `ChartSeries`, so this module is the only place the two vocabularies meet.
 */
import type {
  CartesianChartBase,
  ChartName,
  ChartEvent,
  ChartRefLine,
  ChartTooltipConfig,
  ChartZone,
  LegendEntry,
  Series,
  SeriesColor,
  XConfig,
  YConfig,
} from '../contract'
import { resolveFrame } from '../../core/phase'
import type { GroupRef } from '../../tokens/core'
import type { Tone } from '../../core/ports'
import type { Empty } from '../../core/phase'
import type {
  AxisConfig,
  ChartMarks,
  ChartSeries,
  ChartState,
  ChartX,
  ChartTooltipConfig as EngineTooltip,
  PlotContext,
  RefLine,
  XEvent,
  XRefLine,
  XZoneSpec,
  ZoneSpec,
} from '../types'
import { slotsOf } from '../core/slots'
import { CV, CV_STATUS } from '../core/theme'
import { plotScales } from '../seams/plot-scales'

/** The closed stroke scale: `weight` is the only way to thicken or soften a line. */
export const WEIGHT_WIDTH = { quiet: 1.25, strong: 2.5 } as const

/**
 * A `{ light, dark }` pair as one CSS color: `light-dark()` follows the page's `color-scheme`. A `groupTokens`
 * ref is already one `var()` color and passes through.
 */
export const cssColor = (c: SeriesColor | GroupRef): string =>
  typeof c === 'string' ? c : `light-dark(${c.light}, ${c.dark})`

/** The row's swatch shape per entry swatch: a line key, a dot, a ring, a square or an open square. */
export const SWATCH_MARK = {
  solid: 'line',
  dashed: 'line',
  dot: 'dot',
  ring: 'ring',
  bar: 'bar',
  hollow: 'hollow',
} as const satisfies Record<NonNullable<LegendEntry['swatch']>, ChartSeries<never>['mark']>

/** The value a series reads at a datum: its `y`, a band's upper edge. */
export const seriesValue = <D>(s: Series<D>): ((d: D) => number | null) =>
  s.mark === 'band' ? s.high : s.y

/** The legend swatch of a series' mark: a band and a custom `'band'` swatch are an area. */
function swatchOf<D>(s: Series<D>): NonNullable<ChartSeries<D>['mark']> {
  const mark = s.mark === 'custom' ? s.swatch : s.mark
  return mark === 'band' ? 'area' : mark
}

/** A status tone as the plot's ink: the status inks, the brand for `accent`, the line ink for `neutral`. */
const TONE_INK: Record<Tone, string> = {
  good: CV_STATUS.good,
  warn: CV_STATUS.warn,
  bad: CV_STATUS.bad,
  info: 'var(--basalt-info)',
  accent: CV.brand,
  neutral: CV_STATUS.neutral,
}

export const toneInk = (tone: Tone): string => TONE_INK[tone]

/** The categorical steps of the token sheet, for a chart of several series that left a color out. */
const CATEGORICAL = [1, 2, 3, 4, 5].map((n) => `var(--basalt-chart-${n})`)

/**
 * The ink of each series that gave no color: neutral when the chart has one series of its own (an
 * overlay or a reference draws beside it), else the next categorical step in the order they come.
 */
export function inksOf<D>(series: readonly Series<D>[]): readonly (string | undefined)[] {
  const own = series.filter((s) => s.role !== 'overlay' && s.role !== 'reference').length
  let next = 0
  return series.map((s) => {
    if (s.color !== undefined) return undefined
    if (own <= 1) return CV.seriesNeutral
    return CATEGORICAL[next++ % CATEGORICAL.length]
  })
}

/** The flat series the compiler, legend and tooltip read. `fallback` is the ink of a series with no color. */
export function toEngineSeries<D>(
  s: Series<D>,
  fallback: string = CV.seriesNeutral,
): ChartSeries<D> {
  const color = s.color === undefined ? fallback : cssColor(s.color)
  const base: ChartSeries<D> = {
    key: s.key,
    label: s.label,
    color,
    // A failed series is drawn as nothing: its legend entry stays and reads as unavailable.
    getValue: s.failed === true ? () => null : seriesValue(s),
    mark: swatchOf(s),
    ...(s.mark === 'custom' && { custom: true as const }),
    ...(s.axis !== undefined && { axis: s.axis }),
    ...(s.role !== undefined && { role: s.role }),
    ...(s.legend === false && { legend: false }),
    ...(s.tooltip === false && { tooltip: false }),
    ...(s.note !== undefined && { note: s.note }),
    ...(s.now !== undefined && Number.isFinite(s.now) && { now: s.now }),
    ...(s.format !== undefined && { formatValue: s.format }),
    ...(s.getMarker !== undefined && {
      getMarker: (d: D) => {
        const m = s.getMarker?.(d)
        if (!m) return null
        return {
          ...(m.tone !== undefined && { color: toneInk(m.tone) }),
          ...(m.r !== undefined && { r: m.r }),
          ...(m.ring !== undefined && { ring: m.ring }),
          ...(m.opacity !== undefined && { fillOpacity: m.opacity }),
        }
      },
    }),
    ...(s.compare !== undefined && {
      compare: { label: s.compare.label, getValue: s.compare.y },
    }),
    ...(s.status !== undefined && { status: s.status }),
    ...(s.mark === 'custom' &&
      s.swatch === 'line' &&
      s.dash === true && { dash: 'dashed' as const }),
  }
  // Its note is the caller's, or the provider's word `CartesianPlot` fills in.
  if (s.failed === true) return base
  if (s.mark === 'band')
    return {
      ...base,
      getLow: s.low,
      ...(s.curve !== undefined && { curve: s.curve }),
    }
  if (s.mark === 'bar') {
    const { paint, colorOf: pairOf } = s
    const colorOf =
      pairOf &&
      ((d: D): string | undefined => {
        // `paint` wins here too, so the tooltip swatch and the label ink read what the bar draws.
        const v = paint?.(d)
        if (v !== undefined) return toneInk(v.tone)
        const pair = pairOf(d)
        return pair && cssColor(pair)
      })
    return {
      ...base,
      ...(s.values !== undefined && { values: s.values }),
      ...(s.unit !== undefined && { unit: s.unit }),
      ...(s.unitMax !== undefined && { unitMax: s.unitMax }),
      ...(s.valuesAt !== undefined && { valuesAt: s.valuesAt }),
      ...(s.under === true && { under: true }),
      ...(s.highlight !== undefined && { highlight: s.highlight }),
      ...(colorOf !== undefined && { colorOf }),
      ...((paint !== undefined || colorOf !== undefined) && {
        fillOf: (d: D) => {
          const v = paint?.(d)
          return v === undefined ? (colorOf?.(d) ?? color) : toneInk(v.tone)
        },
      }),
    }
  }
  if (s.mark !== 'line') return base
  return {
    ...base,
    ...(s.curve !== undefined && { curve: s.curve }),
    ...(s.dash === true && { dash: 'dashed' as const }),
    ...(s.area === 'fade' && { area: true }),
    ...(s.area === 'zones' && { area: 'zones' as const }),
    ...(s.weight !== undefined && { strokeWidth: WEIGHT_WIDTH[s.weight] }),
    ...(s.gaps === 'connect' && { gaps: 'connect' as const }),
    ...(s.parent !== undefined && { parent: s.parent }),
    ...(s.extremes === true && { extremes: true }),
    ...(s.colorBy !== undefined && {
      colorBy: {
        value: s.colorBy.value,
        domain: s.colorBy.domain,
        label: s.colorBy.label,
        ramp:
          typeof s.colorBy.ramp === 'object'
            ? s.colorBy.ramp.map(cssColor)
            : (s.colorBy.ramp ?? 'good-bad'),
        ...(s.colorBy.format !== undefined && { format: s.colorBy.format }),
      },
    }),
  }
}

/** A y band (`axis` left, right or absent). */
export type YZone = Exclude<ChartZone, { axis: 'x' }>
/** An x range (`axis: 'x'`). */
export type XAxisZone = Extract<ChartZone, { axis: 'x' }>

export const isXZone = (z: ChartZone): z is XAxisZone => z.axis === 'x'

export function toEngineZone(z: YZone): ZoneSpec {
  return {
    from: z.from,
    to: z.to,
    fill: z.fill,
    ...(z.axis !== undefined && { axisSide: z.axis }),
    ...(z.legend !== undefined && { legend: { label: z.legend } }),
    ...(z.edge !== undefined && {
      edge: {
        side: z.edge.side,
        color: cssColor(z.edge.color),
        ...(z.edge.dashed === true && { dashed: true }),
      },
    }),
  }
}

/** A band key bound covers its band whole; a continuous bound is exact. */
export function toEngineXZone(z: XAxisZone): XZoneSpec {
  const keyed = typeof z.from === 'string' || typeof z.to === 'string'
  return {
    from: z.from,
    to: z.to,
    fill: z.fill,
    ...(keyed && { align: 'edge' as const }),
    ...(z.y !== undefined && { y: z.y }),
    ...(z.label !== undefined && { label: z.label }),
  }
}

/** A horizontal reference line (a y value on the left or right axis). */
export type YRefLine = Extract<ChartRefLine, { axis?: 'left' | 'right' }>
/** A vertical reference rule (`axis: 'x'`). */
export type XAxisRefLine = Extract<ChartRefLine, { axis: 'x' }>

export const isXRefLine = (r: ChartRefLine): r is XAxisRefLine => r.axis === 'x'

export function toEngineRefLine(r: YRefLine): RefLine {
  return {
    value: r.value,
    color: cssColor(r.color),
    ...(r.dashed !== undefined && { dashed: r.dashed }),
    ...(r.label !== undefined && { label: r.label }),
    ...(r.axis !== undefined && { axis: r.axis }),
    ...(r.labelAt !== undefined && { labelPosition: r.labelAt }),
    ...(r.onAxis === true && { onAxis: true }),
  }
}

export function toEngineXRefLine(r: XAxisRefLine): XRefLine {
  return {
    x: r.value,
    color: cssColor(r.color),
    ...(r.dashed !== undefined && { dashed: r.dashed }),
    ...(r.label !== undefined && { label: r.label }),
    ...(r.at !== undefined && { at: r.at }),
  }
}

export function toEngineTooltip<D>(t: ChartTooltipConfig<D>): EngineTooltip<D> {
  const { formatHeader, rows, change, follow } = t
  return {
    ...(formatHeader !== undefined && { formatHeader: (_x: ChartX, d: D) => formatHeader(d) }),
    ...(rows !== undefined && {
      rows: (d: D) =>
        rows(d).map((r) => ({
          label: r.label,
          value: r.value,
          ...(r.color !== undefined && { color: cssColor(r.color) }),
          ...(r.status !== undefined && { status: r.status }),
        })),
    }),
    ...(change !== undefined && { change }),
    ...(follow === true && { onFollow: true }),
  }
}

/** An event as the compiler reads it. */
export const toEngineEvent = (e: ChartEvent, mark = false): XEvent => ({
  at: e.at,
  label: e.label,
  ...(e.note !== undefined && { note: e.note }),
  ...(mark && { mark }),
})

/** An event's rule: dashed, in the axis ink, captioned with its label. */
export const eventRule = (e: ChartEvent): XRefLine => ({
  x: e.at,
  color: CV.axis,
  dashed: true,
  label: e.label,
})

/** `phase` and `empty` onto the three "nothing to draw" states the placeholders render. */
export function toChartState(
  phase: CartesianChartBase<unknown>['phase'],
  empty?: Empty | null,
): ChartState | undefined {
  const resolved = resolveFrame({ phase, empty })
  if (resolved.tag === 'loading' || resolved.tag === 'offline') return { pending: true }
  if (resolved.tag === 'error') return { error: resolved.message ?? true }
  if (resolved.tag === 'empty') return { empty: resolved.empty.cause }
  return undefined
}

/** The engine-side props of one chart: everything the compiler reads that is not chrome. */
export type EngineSpec<D> = {
  data: readonly D[]
  x: (d: D) => ChartX
  series: readonly ChartSeries<D>[]
  y?: Omit<AxisConfig<D>, 'domain'> & { domain?: readonly [number, number] }
  y2?: Omit<AxisConfig<D>, 'domain'> & { domain?: readonly [number, number] }
  events?: readonly XEvent[]
  xDomain?: readonly [ChartX, ChartX]
  /** A slot axis (`x.end`): the x a readout names for a point's x. */
  xStart?: (x: ChartX) => ChartX
  xTitle?: string
  xScale?: 'linear' | 'log'
  xTicks?: number | readonly ChartX[]
  formatX?: (x: ChartX) => string
  formatXTick?: (x: ChartX) => string
  zones?: readonly ZoneSpec[]
  xZones?: readonly XZoneSpec[]
  refLines?: readonly RefLine[]
  xRefLines?: readonly XRefLine[]
  cursorGroup?: string
  tooltip?: EngineTooltip<D> | false
}

/** `YConfig` as the engine axis: a tuple fixes the domain (the object and function forms are the `y.domain` seam's, which writes a tuple). */
function toEngineY<D>(
  y: (Omit<YConfig, 'gutter' | 'side'> & Pick<YConfig, 'side'>) | undefined,
): EngineSpec<D>['y'] {
  if (y === undefined) return undefined
  const { domain } = y
  const axis: AxisConfig<D> = {
    ...(y.title !== undefined && { title: y.title }),
    ...(y.format !== undefined && { format: y.format }),
    ...(y.scale === 'log' && { scale: 'log' as const }),
    ...(Array.isArray(domain) && { domain: domain as [number, number] }),
    ...(y.ticks !== undefined && { ticks: y.ticks }),
    ...('side' in y && y.side === 'right' && { side: 'right' as const }),
  }
  return Object.keys(axis).length === 0 ? undefined : (axis as EngineSpec<D>['y'])
}

const asXDomain = (d: NonNullable<XConfig<unknown>['domain']>): readonly [ChartX, ChartX] => d

/** The v3 props as the engine-side spec, before the seams run. */
export function toEngineSpec<D>(
  props: CartesianChartBase<D> & ChartName,
  series: readonly Series<D>[] = props.series,
  /** Which events are drawn as marks over the plot, so they draw no rule. */
  marked: (e: ChartEvent) => boolean = () => false,
): EngineSpec<D> {
  const { x, y, zones, refLines, cursor, tooltip, events } = props
  const slots = slotsOf(props.data, x)
  const xDomain = x.domain ?? (slots?.extent as readonly [number | Date, number | Date] | undefined)
  const engineY = toEngineY<D>(y)
  const xRules = [
    ...(refLines ?? []).filter(isXRefLine).map(toEngineXRefLine),
    ...(events ?? []).filter((e) => !marked(e)).map(eventRule),
  ]
  return {
    data: props.data,
    x: slots?.mid ?? x.value,
    ...(slots !== undefined && { xStart: slots.startOf, slot: slots.of }),
    series: series.map((s, i) => toEngineSeries(s, inksOf(series)[i])),
    ...(engineY !== undefined && { y: engineY }),
    // A right-axis series needs the chart's second axis, configured by `y2` or by default.
    ...(series.some((s) => s.axis === 'right') && { y2: toEngineY<D>(props.y2) ?? {} }),
    ...(events !== undefined &&
      events.length > 0 && {
        events: events.map((e) => toEngineEvent(e, marked(e))),
      }),
    ...(xDomain !== undefined && { xDomain: asXDomain(xDomain) }),
    ...(x.format !== undefined && { formatX: x.format }),
    ...(x.tickFormat !== undefined && { formatXTick: x.tickFormat }),
    ...(x.title !== undefined && { xTitle: x.title }),
    ...(x.scale !== undefined && { xScale: x.scale }),
    ...(x.ticks !== undefined && { xTicks: x.ticks as number | readonly ChartX[] }),
    ...(zones?.some((z) => !isXZone(z)) === true && {
      zones: zones.flatMap((z) => (isXZone(z) ? [] : [toEngineZone(z)])),
    }),
    ...(zones?.some(isXZone) === true && { xZones: zones.filter(isXZone).map(toEngineXZone) }),
    ...(refLines !== undefined && {
      refLines: refLines.flatMap((r) => (isXRefLine(r) ? [] : [toEngineRefLine(r)])),
    }),
    ...(xRules.length > 0 && { xRefLines: xRules }),
    ...(cursor !== undefined && { cursorGroup: cursor }),
    ...(tooltip !== undefined && {
      tooltip: tooltip === false || tooltip.at === 'marks' ? false : toEngineTooltip(tooltip),
    }),
  }
}

/** The plot a custom-marks builder sees: datums, not engine rows. */
export function customPlot<D>(
  plot: PlotContext<D, ChartX>,
  byKey: ReadonlyMap<string, Series<D>>,
): Parameters<NonNullable<CartesianChartBase<D>['marks']>>[0] {
  return {
    data: plot.data,
    rows: (key) => plot.rows(key).map((r) => r.datum),
    visible: plot.visible.flatMap((s) => {
      const v3 = byKey.get(s.key)
      return v3 === undefined ? [] : [v3]
    }),
    plotWidth: plot.plotWidth,
    plotHeight: plot.plotHeight,
    x: (value) => {
      const fraction = plot.xFraction(value)
      return fraction === null ? null : fraction * plot.plotWidth
    },
    y: (value, axis) => {
      const yDomain = axis === 'right' ? (plot.y2Domain ?? plot.yDomain) : plot.yDomain
      return plotScales(
        {
          plotWidth: plot.plotWidth,
          plotHeight: plot.plotHeight,
          yDomain,
          ...((axis === 'right' ? plot.y2Log : plot.yLog) === true && { yLog: true }),
        },
        [0, 1],
      ).y(value)
    },
    focused: plot.focused,
  }
}

export const asMarks = (marks: readonly unknown[]): ChartMarks => marks as ChartMarks
