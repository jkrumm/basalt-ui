/**
 * The arithmetic of a marked stretch (`range`), free of React and the DOM: the data's buckets, which
 * of them a value covers, their pixel columns and the words that name a stretch.
 */
import type { Format } from '../core/format'
import type { ChartStretch } from './contract'
import type { ChartX } from './types'

/** One step of the x axis: its bounds and the x values of the data that stand in it. */
export type Bucket = {
  from: ChartX
  /** Time and number axes: the end of the step, not part of it. A category: itself. */
  to: ChartX
  xs: readonly ChartX[]
}

const num = (v: ChartX): number => (v instanceof Date ? v.getTime() : (v as number))
const same = (a: ChartX, b: ChartX): boolean =>
  a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b

/** The median gap between ascending, distinct positions; `0` with fewer than two. */
function medianStep(sorted: readonly number[]): number {
  const gaps = sorted.slice(1).map((v, i) => v - (sorted[i] as number))
  return gaps.toSorted((a, b) => a - b)[gaps.length >> 1] ?? 0
}

/**
 * The buckets of the data's x values. A datum's bucket runs from its x to the next one's (the last
 * one a median step), or, with `snap`, is the step `snap` names for it. String x keeps data order.
 */
export function bucketsOf(
  values: readonly ChartX[],
  snap?: (x: ChartX) => ChartStretch<ChartX>,
): Bucket[] {
  const category = typeof values[0] === 'string'
  const distinct = [...new Map(values.map((v) => [category ? v : num(v), v])).values()]
  const sorted = category ? distinct : distinct.toSorted((a, b) => num(a) - num(b))
  const step = category ? 0 : medianStep(sorted.map(num))
  const own = (x: ChartX, i: number): ChartStretch<ChartX> => {
    if (category) return { from: x, to: x }
    const next = sorted[i + 1]
    if (next !== undefined) return { from: x, to: next }
    return { from: x, to: x instanceof Date ? new Date(x.getTime() + step) : (x as number) + step }
  }
  const out: { from: ChartX; to: ChartX; xs: ChartX[] }[] = []
  sorted.forEach((x, i) => {
    const { from, to } = snap ? snap(x) : own(x, i)
    const last = out.at(-1)
    if (last !== undefined && same(last.from, from)) last.xs.push(x)
    else out.push({ from, to, xs: [x] })
  })
  return out
}

/** A first and a last bucket index, in order. */
export type Span = readonly [number, number]

export const spanOf = (a: number, b: number): Span => (a <= b ? [a, b] : [b, a])

/** The buckets a value covers, or `null` when the data holds none of it. */
export function spanOfValue(
  buckets: readonly Bucket[],
  value: ChartStretch<ChartX> | null,
): Span | null {
  if (value === null) return null
  if (typeof buckets[0]?.from === 'string') {
    const first = buckets.findIndex((b) => b.from === value.from)
    const last = buckets.findIndex((b) => b.from === value.to)
    return first < 0 || last < 0 ? null : spanOf(first, last)
  }
  const [from, to] = [num(value.from), num(value.to)]
  const inside = (b: Bucket): boolean => {
    const [start, end] = [num(b.from), num(b.to)]
    if (start === end || from === to) return start >= from && start <= to
    return start < to && end > from
  }
  const first = buckets.findIndex(inside)
  return first < 0 ? null : [first, buckets.findLastIndex(inside)]
}

export function valueOfSpan(buckets: readonly Bucket[], [a, b]: Span): ChartStretch<ChartX> {
  return { from: (buckets[a] as Bucket).from, to: (buckets[b] as Bucket).to }
}

/** A bucket's pixel column inside the plot. */
export type Column = { left: number; right: number }

/**
 * Each bucket's column: from halfway to its neighbour on one side to halfway on the other, the
 * first and last to the plot's edges. `at` gives an x value's px, or `null` off the axis. With
 * `slots` (a slot axis) a bucket's column is its own two ends.
 */
export function columnsOf(
  buckets: readonly Bucket[],
  at: (x: ChartX) => number | null,
  plot: Column,
  slots = false,
): Column[] {
  const spans = buckets.map((b) => {
    const px = (slots ? [b.from, b.to] : b.xs).flatMap((x) => at(x) ?? [])
    return px.length === 0 ? null : { lo: Math.min(...px), hi: Math.max(...px) }
  })
  const clamp = (v: number): number => Math.min(plot.right, Math.max(plot.left, v))
  return spans.map((span, i) => {
    // Off the axis or outside the plot there is no column to point at. Half a px is rounding.
    if (span === null || span.hi < plot.left - 0.5 || span.lo > plot.right + 0.5)
      return { left: plot.left, right: plot.left }
    const prev = spans[i - 1]
    const next = spans[i + 1]
    if (slots) return { left: clamp(span.lo), right: clamp(span.hi) }
    return {
      left: !prev ? plot.left : clamp((prev.hi + span.lo) / 2),
      right: !next ? plot.right : clamp((span.hi + next.lo) / 2),
    }
  })
}

/**
 * The bucket whose column holds `px`, else the nearest one on screen: a narrowed `x.domain` leaves
 * the data outside it with no width, and no pointer marks what it cannot see. `-1` with none shown.
 */
export function bucketAt(columns: readonly Column[], px: number): number {
  const shown = columns.flatMap((c, i) => (c.right > c.left ? [i] : []))
  return shown.find((i) => px < (columns[i] as Column).right) ?? shown.at(-1) ?? -1
}

const DAY = 86_400_000
const HOUR = 3_600_000
const MINUTE = 60_000

export type RangeWords = {
  to: (from: string, to: string, length: string) => string
  one: (at: string, length: string) => string
  points: (count: number) => string
}

/**
 * The sentence a stretch is read out as: "22:00 to 01:00, 3 hours". A time stretch of whole days
 * names its last day, not the midnight after it; `format` is the page's own x formatter.
 */
export function describeSpan(
  buckets: readonly Bucket[],
  span: Span,
  o: { format?: ((x: ChartX) => string) | undefined; f: Format; words: RangeWords },
): string {
  const [a, b] = span
  const { from, to } = valueOfSpan(buckets, span)
  const { f, words } = o
  if (!(from instanceof Date) || !(to instanceof Date)) {
    const write = o.format ?? String
    const last = (buckets[b] as Bucket).from
    const length = words.points(b - a + 1)
    return a === b ? words.one(write(from), length) : words.to(write(from), write(last), length)
  }
  const ms = to.getTime() - from.getTime()
  // Whole days run midnight to midnight; 24 hours from 14:00 are hours.
  const days = ms > 0 && ms % DAY === 0 && from.getTime() % DAY === 0
  const unit = days ? 'day' : ms % HOUR === 0 ? 'hour' : 'minute'
  const size = days ? DAY : unit === 'hour' ? HOUR : MINUTE
  const length =
    ms > 0
      ? f.number(Math.round(ms / size), { style: 'unit', unit, unitDisplay: 'long' })
      : words.points(b - a + 1)
  const end = days ? new Date(to.getTime() - DAY) : to
  // Over a day, or over a midnight that is not the next one, a clock alone would not say which day.
  const dated = !days && ms > DAY
  const utc = { timeZone: 'UTC' } as const
  const write =
    o.format ??
    ((x: ChartX): string => {
      const at = x as Date
      if (days) return f.date(at, 'day', utc)
      const clock = f.time(at, { ...utc, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      return dated ? `${f.date(at, 'day', utc)} ${clock}` : clock
    })
  return days && ms === DAY
    ? words.one(write(from), length)
    : words.to(write(from), write(end), length)
}
