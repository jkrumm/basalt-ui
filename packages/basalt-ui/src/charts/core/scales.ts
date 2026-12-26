/**
 * Scales basalt owns: every y domain, and the x scale by value type.
 * TanStack receives CONFIGURED instances, never a factory: a factory infers its domain from
 * every scale-contributing mark (a 60–100 zone widened a 30–70 line's axis to 0–100) and cannot see
 * a legend-hidden series.
 */
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import type { LinearScale } from '@tanstack/charts/scales/linear'
import { scalePoint } from '@tanstack/charts/scales/point'
import { scaleUtc } from '@tanstack/charts/scales/time'
import type { ChartPositionScaleOptions } from '@tanstack/charts/types/core'
import { reportOnce } from '../../common/validate'
import { logExtent, logFraction, logHalfStep } from '../axis-gaps'
import type { AxisConfig, ChartSeries, ChartX, XZoneSpec } from '../types'

const DEFAULT_AUTO_PAD = 1.1

/** Pad AWAY from zero: a positive floor moves down, a negative one further down; zero stays. */
export function padAutoLower(candidate: number, pad: number): number {
  if (candidate === 0) return 0
  return candidate > 0 ? candidate / pad : candidate * pad
}

/** The mirror of {@link padAutoLower}: a positive ceiling moves up, a negative one toward zero. */
export function padAutoUpper(candidate: number, pad: number): number {
  if (candidate === 0) return 0
  return candidate > 0 ? candidate * pad : candidate / pad
}

/**
 * Raises `upper` until the axis' top tick (for `count` ticks over `[lower, upper]`) reaches `max`:
 * a padded domain can end between ticks, so the line peaks above the last label. Each step adds
 * one tick interval, so the loop ends within a few turns.
 */
function coverTop(lower: number, upper: number, max: number, count: number): number {
  let top = upper
  for (let i = 0; i < 4; i++) {
    const ticks = scaleLinear().domain([lower, top]).ticks(count)
    const last = ticks.at(-1)
    const step = ticks.length > 1 ? (ticks[1] as number) - (ticks[0] as number) : 0
    if (last === undefined || step <= 0 || last >= max) return top
    top = last + step
  }
  return top
}

/** The dev warning for a log `y.domain` that cannot be drawn: `reportOnce` dedups on its text, so both callers share it. */
export const LOG_DOMAIN_WARNING =
  "[basalt] CartesianChart: a log y.domain needs positive bounds, min below max; using the data's extent"

/** A log y domain: the positive values (and positive rule bounds) padded by `pad` at both ends. */
function resolveLogDomain<T>(
  cfg: AxisConfig<T>,
  data: readonly T[],
  series: readonly ChartSeries<T>[],
  extraBounds: readonly number[],
): readonly [number, number] {
  const domain = cfg.domain ?? 'auto'
  const positive = (v: number | null): v is number => v !== null && Number.isFinite(v) && v > 0
  const given = typeof domain === 'function' ? domain(data, series) : domain
  const ordered = (from: number, to: number): boolean =>
    from < to || (cfg.reversible === true && from > to)
  if (Array.isArray(given) && given.every(positive) && ordered(given[0], given[1]))
    return given as readonly [number, number]
  if (given !== 'auto') reportOnce('CartesianChart', LOG_DOMAIN_WARNING)
  let min = Infinity
  let max = -Infinity
  for (const d of data)
    for (const s of series)
      for (const v of [s.getValue(d), s.getLow?.(d) ?? null]) {
        if (!positive(v)) continue
        if (v < min) min = v
        if (v > max) max = v
      }
  for (const v of extraBounds) {
    if (!positive(v)) continue
    if (v < min) min = v
    if (v > max) max = v
  }
  if (min === Infinity) return [1, 10]
  const pad = cfg.autoPad ?? DEFAULT_AUTO_PAD
  return [min / pad, max * pad]
}

/** A series that reads its extent, not a zero baseline: a line or a band between two values (a custom series stands on zero). */
const drawsExtent = <T>(s: ChartSeries<T>): boolean =>
  s.custom !== true && (s.mark === undefined || s.mark === 'line' || s.mark === 'area')

/**
 * One y axis' domain. `extraBounds` are the finite zone and reference-line values pinned to this
 * axis — a target past the data must stay inside the plot. Infinite bounds clamp to the domain by
 * definition and are ignored. The 1.x law, unchanged (`resolveAxisDomain`).
 */
export function resolveYDomain<T>(
  cfg: AxisConfig<T> | undefined,
  data: readonly T[],
  series: readonly ChartSeries<T>[],
  extraBounds: readonly number[] = [],
  /** The number of ticks the axis will draw (0: none, or its own tick values): when set, an AUTO
   * domain ends on a tick at or above the data's maximum. */
  tickCount = 0,
): readonly [number, number] {
  if (cfg?.scale === 'log') return resolveLogDomain(cfg, data, series, extraBounds)
  const domain = cfg?.domain ?? 'auto'
  if (Array.isArray(domain)) return domain as readonly [number, number]
  if (typeof domain === 'function') return domain(data, series)

  let min = Infinity
  let max = -Infinity
  const take = (v: number | null): void => {
    if (v === null || !Number.isFinite(v)) return
    if (v < min) min = v
    if (v > max) max = v
  }
  // A band's lower edge is drawn too: the domain holds it.
  for (const d of data)
    for (const s of series) {
      take(s.getValue(d))
      if (s.getLow !== undefined) take(s.getLow(d))
    }
  for (const v of extraBounds) take(v)

  const pad = cfg?.autoPad ?? DEFAULT_AUTO_PAD
  if (min === Infinity) return [0, cfg?.autoMaxFloor ?? 1]

  // Clamp the RAW bounds first, then pad once, away from zero: padding before the clamp lands a
  // floored top exactly on the floor, with a target line glued to the plot edge.
  // A line or area chart with no baseline of its own draws the data's extent (a feed that moves by cents on a five-figure price would be flat on a zero baseline); bars, dots and customs stand on zero.
  if (cfg?.autoMinCeil === undefined && max > min && series.every(drawsExtent)) {
    const top = Math.max(max, cfg?.autoMaxFloor ?? -Infinity)
    const margin = (top - min) * Math.max(pad - 1, 0)
    const [lo, hi] = scaleLinear()
      .domain([min - margin, top + margin])
      .nice(tickCount > 0 ? tickCount : 5)
      .domain() as [number, number]
    // Padding and rounding never carry the axis across zero that the data does not cross.
    return [min >= 0 ? Math.max(lo, 0) : lo, top <= 0 ? Math.min(hi, 0) : hi]
  }
  const upper = padAutoUpper(Math.max(max, cfg?.autoMaxFloor ?? -Infinity), pad)
  const lower = padAutoLower(Math.min(min, cfg?.autoMinCeil ?? 0), pad)
  // A flat series would be a scale with no extent: every point on one pixel.
  if (lower === upper) return [Math.min(lower, 0), upper === 0 ? 1 : upper * pad]
  return [lower, tickCount > 0 && !cfg?.nice ? coverTop(lower, upper, max, tickCount) : upper]
}

/**
 * The space the label placement works in. A pixel is a fixed step in it, so the linear placement math
 * (a caption's air from a line, the room a label takes) is exact on any axis: the value itself on a
 * linear one, its base-10 logarithm on a log one. `to` and `from` convert, `domain` carries an
 * axis domain over.
 */
export type Warp = {
  to: (v: number) => number
  from: (w: number) => number
  domain: (d: readonly [number, number]) => [number, number]
}

const LINEAR_WARP: Warp = { to: (v) => v, from: (w) => w, domain: (d) => [d[0], d[1]] }
const LOG_WARP: Warp = {
  to: (v) => (v > 0 ? Math.log10(v) : Number.NEGATIVE_INFINITY),
  from: (w) => 10 ** w,
  domain: (d) => [
    Math.log10(Math.max(d[0], Number.MIN_VALUE)),
    Math.log10(Math.max(d[1], Number.MIN_VALUE)),
  ],
}

/** A warp turned over, so the larger placement value stays the one higher on the plot. */
const turned = (warp: Warp): Warp => {
  const to = (v: number): number => -warp.to(v)
  return { to, from: (w) => warp.from(-w), domain: (d) => [to(d[0]), to(d[1])] }
}
const TURNED_LINEAR = turned(LINEAR_WARP)
const TURNED_LOG = turned(LOG_WARP)

/**
 * The {@link Warp} of an axis: the log one when `log`, and `turned` over on a point chart's reversed
 * axis, so a larger value in the warped space stays the one higher on the plot.
 */
export const warpFor = (log: boolean | undefined, turned?: boolean): Warp => {
  if (log === true) return turned === true ? TURNED_LOG : LOG_WARP
  return turned === true ? TURNED_LINEAR : LINEAR_WARP
}

/** What the engine asks of a configured scale, on a base-10 logarithm. It takes no `tickFormat`: every axis brings its own. */
export type LogScale = {
  (value: number | null | undefined): number | undefined
  domain(): [number, number]
  domain(values: Iterable<number>): LogScale
  range(): [number, number]
  range(values: Iterable<number>): LogScale
  invert(position: number): number
  ticks(count?: number): number[]
  copy(): LogScale
}

/** `10 ** e` read as a decimal literal, so a negative power is the nearest double in every engine. */
const pow10 = (e: number): number => Number(`1e${e}`)

/** The round values of a log axis from `lo` to `hi`, ascending: the digits 1 to 9 of each decade, or
 * whole decades when there are `count` or more, or linear ticks inside a domain too short for digits. */
function logScaleTicks(lo: number, hi: number, count: number): number[] {
  const [from, to] = [Math.log10(lo), Math.log10(hi)]
  if (!(to - from < count))
    return scaleLinear()
      .domain([from, to])
      .ticks(Math.min(to - from, count))
      .map(pow10)
  const out: number[] = []
  for (let e = Math.floor(from); e <= Math.ceil(to); e++)
    for (let digit = 1; digit < 10; digit++) {
      const tick = e < 0 ? digit / pow10(-e) : digit * pow10(e)
      if (tick >= lo && tick <= hi) out.push(tick)
    }
  return out.length * 2 < count ? scaleLinear().domain([lo, hi]).ticks(count) : out
}

/**
 * A log scale over a positive domain, either way round. Our own because d3-scale's brings d3-color,
 * d3-format and d3-interpolate into every chart; `scales.test.ts` compares the two.
 */
export function scaleLog(
  domain: readonly [number, number] = [1, 10],
  range: readonly [number, number] = [0, 1],
): LogScale {
  let [d0, d1] = domain
  let [r0, r1] = range
  const scale = ((value: number | null | undefined) => {
    if (value === null || value === undefined || Number.isNaN(Number(value))) return undefined
    const span = Math.log(d1) - Math.log(d0)
    const t = span === 0 ? 0.5 : (Math.log(value) - Math.log(d0)) / span
    return r0 * (1 - t) + r1 * t
  }) as LogScale
  scale.domain = ((values?: Iterable<number>) => {
    if (values === undefined) return [d0, d1]
    ;[d0, d1] = Array.from(values, Number) as [number, number]
    return scale
  }) as LogScale['domain']
  scale.range = ((values?: Iterable<number>) => {
    if (values === undefined) return [r0, r1]
    ;[r0, r1] = Array.from(values, Number) as [number, number]
    return scale
  }) as LogScale['range']
  scale.invert = (position) => {
    const t = r1 === r0 ? 0.5 : (position - r0) / (r1 - r0)
    return Math.exp(Math.log(d0) * (1 - t) + Math.log(d1) * t)
  }
  scale.ticks = (count = 10) =>
    d1 < d0 ? logScaleTicks(d1, d0, count).toReversed() : logScaleTicks(d0, d1, count)
  scale.copy = () => scaleLog([d0, d1], [r0, r1])
  return scale
}

/** A configured y scale instance for a resolved domain: a log scale on `scale: 'log'` (the one the x axis takes), else linear. */
export function yScaleFor<T>(
  cfg: AxisConfig<T> | undefined,
  domain: readonly [number, number],
): LinearScale | LogScale {
  if (cfg?.scale === 'log') return scaleLog(domain)
  const linear = scaleLinear().domain([domain[0], domain[1]])
  return cfg?.nice ? linear.nice() : linear
}

/**
 * `domain` split into equal buckets, one per `range` value, clamped at both ends: Heatmap's fill
 * steps, the one d3 scale the engine does not ship. A flat domain or a NaN maps to the first.
 */
export function quantize<R>(
  domain: readonly [number, number],
  range: readonly [R, ...R[]],
): (value: number) => R {
  const [lo, hi] = domain
  const last = range.length - 1
  const span = hi - lo
  return (value) => {
    if (!(span > 0) || Number.isNaN(value)) return range[0]
    // ±Infinity clamps to the ends like any value past the domain.
    const i = Math.floor(((value - lo) / span) * range.length)
    return range[Math.min(Math.max(i, 0), last)] as R
  }
}

export type XKind = 'date' | 'number' | 'string'

/** The value type `x` returns, read off the first row (a chart's x is homogeneous by type). */
export function xKindOf(values: readonly ChartX[]): XKind {
  const first = values[0]
  if (first instanceof Date) return 'date'
  if (typeof first === 'number') return 'number'
  return 'string'
}

/** A continuous x value as a number: a `Date` by timestamp. */
const toNumber = (v: ChartX): number => (v instanceof Date ? v.getTime() : (v as number))

const keyOf = (v: ChartX): number | string => (v instanceof Date ? v.getTime() : v)

/** Distinct x values in data order (dates by timestamp). */
export function distinctX<X extends ChartX>(values: readonly X[]): X[] {
  const seen = new Set<number | string>()
  const out: X[] = []
  for (const v of values) {
    const k = keyOf(v)
    if (seen.has(k)) continue
    seen.add(k)
    out.push(v)
  }
  return out
}

/** Point-scale padding for a categorical line: half a step at each edge. */
const POINT_PADDING = 0.5
/** Band padding for bars: the gap between two bars, and the inset at the plot's ends. */
const BAND_PADDING_INNER = 0.2
const BAND_PADDING_OUTER = 0.1

/**
 * The steps of room a point scale keeps right of its last point when `room` asks for `px` of a plot
 * `plotWidth` wide: with `n` points and the step the plot ends up with (`plotWidth` over `n - 1/2 + right`),
 * `px = right * step`. Zero when there is no room to ask for (one point, or half the plot or more).
 */
function pointRoomSteps(n: number, room: { px: number; plotWidth: number } | undefined): number {
  if (room === undefined || n < 2 || room.px <= 0 || room.px >= room.plotWidth / 2) return 0
  return (room.px * (n - POINT_PADDING)) / (room.plotWidth - room.px)
}

/**
 * The x scale and the normalized position of any x value inside the plot (0 = left edge, 1 = right
 * edge). Zones and x-zones are drawn on a hidden `[0, 1]` scale from those fractions, so a band
 * spans the plot exactly whatever the x scale is.
 */
export type XScaleModel<X extends ChartX> = {
  kind: XKind
  band: boolean
  /** Goes straight into `scales.x.scale`. */
  scale: ChartPositionScaleOptions['scale']
  values: readonly X[]
  /** Center of `x` as a plot fraction; `null` for a value the scale does not contain. */
  fraction: (x: X) => number | null
  /** Half a sample step, as a plot fraction (the `'edge'` widening). */
  halfStep: number
  /** Continuous scales: the domain as numbers (ms for dates), and the median sample step. */
  extent?: readonly [number, number]
  step: number
  /** A log x: `extent` is the positive domain and `fraction` is on the log scale. */
  log?: true
  /** A descending `xDomain`: the axis runs from high to low; `extent` stays ascending. */
  reversed?: true
}

const DAY_MS = 86_400_000

/** The explicit x domain as ascending `[min, max]` numbers and whether it was given descending, or
 * `null` (unset, flat, not finite, or descending on a chart that cannot reverse: the data's own
 * extent stands, with a dev warning for a domain that was set but unusable). */
function explicitDomain(
  xDomain: readonly [ChartX, ChartX] | undefined,
  reversible: boolean,
): { extent: [number, number]; reversed: boolean } | null {
  if (xDomain === undefined) {
    return null
  }
  const [from, to] = [toNumber(xDomain[0]), toNumber(xDomain[1])]
  if (Number.isFinite(from) && Number.isFinite(to) && (from < to || (reversible && from > to))) {
    return { extent: from < to ? [from, to] : [to, from], reversed: from > to }
  }
  if (process.env.NODE_ENV !== 'production') {
    console.warn('[basalt] CartesianChart: `xDomain` needs finite min < max; using the data extent')
  }
  return null
}

type Band<X extends ChartX> = ReturnType<typeof scaleBand<X>>

/**
 * A band scale that answers a number or a time between two bands, so a mark drawn beside the bars
 * (an engine `rect` from half a step before a band to half a step after) lands on the plot instead
 * of at `NaN`. A band's own value stays the engine's (the band's start, to which a mark adds half a
 * band to centre itself); a value between two bands interpolates between their starts, so a mark
 * puts `i - 0.5` on the edge between band `i - 1` and band `i`. A value outside the first and last band extends their step; a categorical domain
 * answers only its own keys, as before.
 */
function betweenBands<X extends ChartX>(base: Band<X>): Band<X> {
  const answer = (value: X): number | undefined => {
    const hit = base(value)
    if (hit !== undefined) return hit
    const at = toNumber(value)
    const keys = base.domain()
    if (!Number.isFinite(at) || keys.length === 0) return undefined
    const nums = keys.map(toNumber)
    if (!nums.every((n, i) => Number.isFinite(n) && (i === 0 || n > (nums[i - 1] as number))))
      return undefined
    const start = (i: number): number => base(keys[i] as X) as number
    if (keys.length === 1) return start(0)
    // The pair of neighbours the value sits between, or the nearest pair when it is past an end.
    const next = nums.findIndex((n) => n > at)
    const hi = next === -1 ? keys.length - 1 : Math.max(1, next)
    const lo = hi - 1
    const t = (at - (nums[lo] as number)) / ((nums[hi] as number) - (nums[lo] as number))
    return start(lo) + t * (start(hi) - start(lo))
  }
  const proxy: Band<X> = new Proxy(base, {
    apply: (_target, _this, args: [X]) => answer(args[0]),
    get(target, key) {
      const member = Reflect.get(target, key) as unknown
      if (typeof member !== 'function') return member
      return (...args: unknown[]) => {
        const out = (member as (...a: unknown[]) => unknown).apply(target, args)
        // A chained setter or a copy keeps the tolerance; a getter returns its value.
        if (out === target) return proxy
        return key === 'copy' ? betweenBands(out as Band<X>) : out
      }
    },
  })
  return proxy
}

export function xScaleFor<X extends ChartX>(
  raw: readonly X[],
  /** `'flush'`: a band scale with no outer padding, so the first and last band meet the plot's
   * edges (`MirroredBars`); `true` pads half a gap-and-a-bit at each end, as `Bars` does. */
  band: boolean | 'flush',
  /** Continuous scales only: the explicit `[min, max]` that replaces the data's own extent. */
  xDomain?: readonly [X, X],
  /** A numeric continuous x on a log scale (`withLogX` has dropped the rows with x <= 0). */
  log = false,
  /** Room kept right of the last point, px of a plot `plotWidth` wide: the end labels' gutter. A page's own `xDomain`, a band and a log axis keep theirs. */
  room?: { px: number; plotWidth: number },
  /** A point chart (`Scatter`): a descending `xDomain` draws the axis from high to low. */
  reversible = false,
): XScaleModel<X> {
  const values = distinctX(raw)
  // The kind comes from the data; an empty series has none to read, so the domain stands in.
  const kind = xKindOf(values.length > 0 || xDomain === undefined ? values : [xDomain[0]])
  const n = values.length

  if (band || kind === 'string') {
    const keys = values as X[]
    const index = new Map(keys.map((k, i) => [keyOf(k), i] as const))
    if (band) {
      const outer = band === 'flush' ? 0 : BAND_PADDING_OUTER
      // Total width in steps; no data has none, so a step of 1 (a lone flush band spans 0.8 of one).
      const steps = n - BAND_PADDING_INNER + 2 * outer
      const step = 1 / (steps > 0 ? steps : 1)
      const tuned = scaleBand<X>().domain(keys).paddingInner(BAND_PADDING_INNER).paddingOuter(outer)
      const scale = kind === 'string' ? tuned : betweenBands(tuned)
      return {
        kind,
        band: true,
        scale,
        values: keys,
        halfStep: step / 2,
        step: 1,
        fraction: (x) => {
          const i = index.get(keyOf(x))
          if (i === undefined) return null
          return step * (outer + i + (1 - BAND_PADDING_INNER) / 2)
        },
      }
    }
    // The room right of the last point, in steps: `px` over the step the plot ends up with.
    const right = Math.max(pointRoomSteps(n, room), POINT_PADDING)
    const outer = POINT_PADDING + right
    const step = 1 / Math.max(1, n - 1 + outer)
    return {
      kind,
      band: false,
      // The padding is split by `align`: half a step stays at the left, the rest goes right.
      scale: scalePoint<X>()
        .domain(keys)
        .padding(outer / 2)
        .align(POINT_PADDING / outer),
      values: keys,
      halfStep: step / 2,
      step: 1,
      fraction: (x) => {
        const i = index.get(keyOf(x))
        return i === undefined ? null : step * (POINT_PADDING + i)
      },
    }
  }

  const nums = values.map(toNumber)
  if (log && kind === 'number') {
    const given = explicitDomain(xDomain, reversible)
    const [lo, hi] = logExtent(nums, given?.extent ?? null)
    const reversed = given?.reversed === true
    const at = logFraction(lo, hi)
    return {
      kind,
      band: false,
      scale: scaleLog(reversed ? [hi, lo] : [lo, hi]),
      ...(reversed && { reversed: true as const }),
      values,
      halfStep: logHalfStep(nums, lo, hi),
      extent: [lo, hi],
      step: 0,
      log: true,
      fraction: (x) => {
        const f = at(toNumber(x))
        return f === null || !reversed ? f : 1 - f
      },
    }
  }
  // A loop, not Math.min(...nums): a spread of a long series overflows the call stack.
  let lo = Infinity
  let hi = -Infinity
  for (const v of nums) {
    // NaN poisons the extent, as Math.min/max did: the guard below falls back to [0, 1].
    if (Number.isNaN(v)) {
      lo = hi = NaN
      break
    }
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  if (!Number.isFinite(lo)) [lo, hi] = [0, 1]
  const explicit = explicitDomain(xDomain, reversible)
  if (explicit !== null) {
    ;[lo, hi] = explicit.extent
  } else {
    if (lo === hi) {
      // One sample: give the axis a day (or a unit) of width so the point sits in the middle.
      const half = kind === 'date' ? DAY_MS / 2 : 0.5
      lo -= half
      hi += half
    }
    if (room !== undefined && room.px > 0 && room.px < room.plotWidth / 2)
      hi += ((hi - lo) * room.px) / (room.plotWidth - room.px)
  }
  const span = hi - lo
  const sorted = nums.toSorted((a, b) => a - b)
  const gaps = sorted.slice(1).map((v, i) => v - (sorted[i] as number))
  const medianGap = gaps.length ? (gaps.toSorted((a, b) => a - b)[gaps.length >> 1] as number) : 0
  const reversed = explicit?.reversed === true
  const [from, to] = reversed ? [hi, lo] : [lo, hi]
  const scale =
    kind === 'date'
      ? scaleUtc().domain([new Date(from), new Date(to)])
      : scaleLinear().domain([from, to])
  return {
    kind,
    band: false,
    scale,
    values,
    halfStep: medianGap / span / 2,
    extent: [lo, hi],
    step: medianGap,
    ...(reversed && { reversed: true as const }),
    fraction: (x) => {
      const v = toNumber(x)
      return typeof v === 'number' && Number.isFinite(v) ? (v - from) / (to - from) : null
    },
  }
}

/**
 * How far an x-zone's bounds reach past the centres of their bands: half a step on a band axis,
 * where a zone covers whole bands whatever the key type, else only when the zone asks for `'edge'`.
 */
export function xZoneWiden<X extends ChartX>(zone: XZoneSpec<X>, model: XScaleModel<X>): number {
  return zone.align === 'edge' || model.band ? model.halfStep : 0
}

/**
 * The plot fraction a zone bound sits at (a band's centre on a band axis). A Date or number bound
 * between two bands snaps inward to the nearest band inside the zone: `from` to the first key at
 * or after it, `to` to the last key at or before it. `null` when no band is there.
 */
export function xZoneBound<X extends ChartX>(
  value: X,
  side: 'from' | 'to',
  model: XScaleModel<X>,
): number | null {
  const hit = model.fraction(value)
  if (hit !== null || !model.band || model.kind === 'string') return hit
  const at = toNumber(value)
  const inside = model.values
    .map(toNumber)
    .filter((n) => Number.isFinite(n) && (side === 'from' ? n >= at : n <= at))
  if (inside.length === 0) return null
  const key = side === 'from' ? Math.min(...inside) : Math.max(...inside)
  const snapped = model.values.find((k) => toNumber(k) === key)
  return snapped === undefined ? null : model.fraction(snapped)
}

/** An x-zone's [left, right] as plot fractions, clamped to the plot; `null` when it is empty. */
export function xZoneFractions<X extends ChartX>(
  zone: XZoneSpec<X>,
  model: XScaleModel<X>,
): readonly [number, number] | null {
  const widen = xZoneWiden(zone, model)
  // An open bound runs to the plot edge on its side of the axis, which a reversed axis swaps.
  const [start, end] = model.reversed === true ? [1, 0] : [0, 1]
  const first = zone.from === undefined ? start : (xZoneBound(zone.from, 'from', model) ?? start)
  const last = zone.to === undefined ? end : (xZoneBound(zone.to, 'to', model) ?? end)
  // A window between two bands holds none: its snapped bounds cross.
  const ordered =
    zone.from === undefined || zone.to === undefined || toNumber(zone.from) <= toNumber(zone.to)
  if (model.band && model.kind !== 'string' && ordered && first > last) return null
  const from = first - widen
  const to = last + widen
  const left = Math.max(0, Math.min(from, to))
  const right = Math.min(1, Math.max(from, to))
  return right > left ? [left, right] : null
}
