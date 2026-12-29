/**
 * A time or number x whose data are slots (`x.end`): each datum stands from `value` to `end`, the
 * marks that are one point per datum stand at the middle, bars fill the slot. Pure.
 */
import type { ChartStretch } from '../contract'
import type { ChartX } from '../types'

export type Slots<D> = {
  /** A datum's two ends as numbers (ms for a date), in order. */
  of: (d: D) => readonly [number, number]
  /** Where a datum's point stands: the middle of its slot. */
  mid: (d: D) => ChartX
  /** The first start and the last end. */
  extent: readonly [ChartX, ChartX]
  /** The start of the slot whose middle is `x`, else `x`: what a readout names. */
  startOf: (x: ChartX) => ChartX
  /** The slot holding `x`, else the nearest one. */
  holding: (x: ChartX) => ChartStretch<ChartX>
}

const num = (v: ChartX): number => (v instanceof Date ? v.getTime() : (v as number))

/** The slots of `data`, or `undefined` without `end`, without data or on a category x. */
export function slotsOf<D>(
  data: readonly D[],
  x: { value: (d: D) => ChartX; end?: ((d: D) => ChartX) | undefined },
): Slots<D> | undefined {
  const { value, end } = x
  if (end === undefined || data[0] === undefined || typeof value(data[0]) === 'string')
    return undefined
  const date = value(data[0]) instanceof Date
  const back = (n: number): ChartX => (date ? new Date(n) : n)
  const of = (d: D): readonly [number, number] => [num(value(d)), num(end(d))]
  const starts = new Map<number, number>()
  let [lo, hi] = [Infinity, -Infinity]
  for (const d of data) {
    const [from, to] = of(d)
    starts.set((from + to) / 2, from)
    lo = Math.min(lo, from)
    hi = Math.max(hi, to)
  }
  const ordered = data.map(of).toSorted((a, b) => a[0] - b[0])
  return {
    of,
    mid: (d) => {
      const [from, to] = of(d)
      return back((from + to) / 2)
    },
    extent: [back(lo), back(hi)],
    startOf: (x) => {
      const from = starts.get(num(x))
      return from === undefined ? x : back(from)
    },
    holding: (x) => {
      const at = num(x)
      const held =
        ordered.find(([from, to]) => from <= at && at < to) ??
        ordered.findLast(([from]) => from <= at) ??
        (ordered[0] as readonly [number, number])
      return { from: back(held[0]), to: back(held[1]) }
    },
  }
}
