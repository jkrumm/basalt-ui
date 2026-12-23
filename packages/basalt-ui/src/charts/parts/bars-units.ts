/**
 * The unit mode of a bar series (`Series.unit`): a bar is drawn as whole blocks of `unit` each, stacked
 * from its baseline with a gap between them, on the scale, paint and focus of the solid bar.
 */
import type { PlotRow, ChartSeries, ChartX, PlotContext } from '../types'

/** Above this many blocks in one bar a unit series draws solid, unless it names its own `unitMax`. */
export const DEFAULT_UNIT_MAX = 20
/** The gap between two blocks, px: the bottom block stands on the baseline, the gap is above it. */
const BLOCK_GAP_PX = 2
/** A block shorter than this, px, cannot be counted: the series draws solid. */
const MIN_BLOCK_PX = 4

/** One drawn rect: a block of a bar, or the whole body of a series that draws solid beside it. */
export type BlockRow<D> = PlotRow<D, ChartX> & {
  from: number
  to: number
  /** The block's place in its bar, from the baseline; absent on a solid body. */
  block?: number
}

/** The whole blocks of `value`, or `undefined` where it is not a whole number of them. */
function blocksOf(value: number, unit: number): number | undefined {
  const count = Math.abs(value) / unit
  const whole = Math.round(count)
  return Math.abs(count - whole) < 1e-9 ? whole : undefined
}

/** The keys of the series that draw as blocks: every value a whole number of blocks within the limit, each block tall enough to count. */
function blockSeries<D>(
  rows: readonly PlotRow<D, ChartX>[],
  series: readonly ChartSeries<D>[],
  plot: PlotContext<D, ChartX>,
): ReadonlySet<string> {
  const [lo, hi] = [Math.min(...plot.yDomain), Math.max(...plot.yDomain)]
  const out = new Set<string>()
  for (const { key, unit, unitMax = DEFAULT_UNIT_MAX } of series) {
    if (unit === undefined || !Number.isFinite(unit) || unit <= 0) continue
    if ((unit / (hi - lo)) * plot.plotHeight < MIN_BLOCK_PX) continue
    const fits = rows.every((row) => {
      if (row.series !== key || row.y === null || !Number.isFinite(row.y)) return true
      const count = blocksOf(row.y, unit)
      return count !== undefined && count <= unitMax
    })
    if (fits) out.add(key)
  }
  return out
}

/**
 * The rects of the bars of a chart where a series draws as blocks, or `undefined` where none does.
 * A stack is laid out here (positive and negative parts apart, in `order`), so a solid series of the
 * same stack sits on the blocks under it.
 */
export function blockRows<D>(
  plot: PlotContext<D, ChartX>,
  rows: readonly PlotRow<D, ChartX>[],
  series: readonly ChartSeries<D>[],
  order: readonly string[],
  stacked: boolean,
): BlockRow<D>[] | undefined {
  const keys = blockSeries(rows, series, plot)
  if (keys.size === 0) return undefined
  const [lo, hi] = [Math.min(...plot.yDomain), Math.max(...plot.yDomain)]
  const gap = (BLOCK_GAP_PX * (hi - lo)) / plot.plotHeight
  const units = new Map(series.map((s) => [s.key, s.unit]))
  // Where the next segment of a stack starts, per x and side.
  const tops = new Map<string, number>()
  const starts = new Map<PlotRow<D, ChartX>, number>()
  if (stacked)
    for (const row of rows.toSorted((a, b) => order.indexOf(a.series) - order.indexOf(b.series))) {
      if (row.y === null || !Number.isFinite(row.y)) continue
      const x = row.x instanceof Date ? row.x.getTime() : row.x
      const side = `${row.y < 0}:${x}`
      starts.set(row, tops.get(side) ?? 0)
      tops.set(side, (tops.get(side) ?? 0) + row.y)
    }
  // In row order, not stack order: a grouped layout places its series by first appearance.
  return rows.flatMap((row): BlockRow<D>[] => {
    if (row.y === null || !Number.isFinite(row.y)) return []
    const start = starts.get(row) ?? 0
    const unit = keys.has(row.series) ? units.get(row.series) : undefined
    // A zero stays one flat rect, so a grouped layout keeps its series' place.
    if (unit === undefined || row.y === 0) return [{ ...row, from: start, to: start + row.y }]
    const sign = Math.sign(row.y)
    return Array.from({ length: blocksOf(row.y, unit) ?? 0 }, (_, block) => {
      const from = start + sign * block * unit
      return { ...row, from, to: from + sign * (unit - gap), block }
    })
  })
}
