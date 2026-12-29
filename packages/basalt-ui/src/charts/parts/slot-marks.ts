/**
 * The marks of a slot axis (`x.end`) beside its bars: a line or a band drawn as steps, one level per
 * slot from its start to its end, and the dot of a series' value as of now at the axis' right end.
 */
import { areaY } from '@tanstack/charts/area'
import { dot } from '@tanstack/charts/dot'
import { lineY } from '@tanstack/charts/line'
import { decorative } from '@tanstack/charts/mark/decorative'
import { rect } from '@tanstack/charts/rect'
import { CV, LINE_STROKE_WIDTH } from '../core/theme'
import { drawnRows } from '../marks'
import { rowX } from '../types'
import type { ChartMarks, ChartSeries, ChartX, PlotContext, PlotRow } from '../types'

type Slot<D> = (d: D) => readonly [number, number]

/** The opacity of a stepped line's area. */
const AREA_OPACITY = 0.12
/** The now dot's radius, px; its center stands this far plus its ring inside the right end. */
const NOW_R = 3.5
const NOW_RING = 1.5
/** A presence lane's mark for now, px: a short upright bar, told from the lane's blocks by shape. */
const LANE_NOW = { width: 3, height: 10 } as const

/**
 * A row at each end of its slot, in time order whatever the data's: joined by straight lines they are
 * steps at the slots' own edges. A stretch no slot covers is a gap (an empty row), unless `connect`.
 */
export function stepRows<D>(
  rows: readonly PlotRow<D, ChartX>[],
  slot: Slot<D>,
  connect = false,
): (PlotRow<D, ChartX> & { edge: string })[] {
  let covered: number | undefined
  return rows
    .toSorted((a, b) => slot(a.datum)[0] - slot(b.datum)[0])
    .flatMap((row, i) => {
      const date = row.x instanceof Date
      const [from, to] = slot(row.datum)
      const edge = (at: number, side: string) => ({
        ...row,
        x: date ? new Date(at) : at,
        edge: `${i}:${side}`,
      })
      const gap = !connect && covered !== undefined && from > covered
      covered = to
      return [...(gap ? [{ ...edge(from, 'gap'), y: null }] : []), edge(from, '0'), edge(to, '1')]
    })
}

const edgeKey = (row: { edge: string }): string => row.edge

export function stepLine<D>(
  plot: PlotContext<D, ChartX>,
  input: {
    series: ChartSeries<D>
    slot: Slot<D>
    paint: string
    opacity: number
    yScale: 'y2' | undefined
  },
): ChartMarks {
  const { series, slot, paint, opacity, yScale } = input
  const drawn = drawnRows(plot, series)
  // A thinned series skips slots it has: only a whole one can show where a slot is missing.
  const rows = stepRows(
    drawn,
    slot,
    series.gaps === 'connect' || drawn.length < plot.rows(series.key).length,
  )
  if (rows.length === 0) return []
  const scale = yScale !== undefined && { yScale }
  const floor = Math.min(...(yScale === undefined ? plot.yDomain : (plot.y2Domain ?? plot.yDomain)))
  return [
    ...(series.area
      ? [
          decorative(
            areaY(rows, {
              id: `${series.key}-area`,
              key: edgeKey,
              x: rowX,
              y1: () => floor,
              y2: 'y',
              fill: paint,
              fillOpacity: AREA_OPACITY * opacity,
              ...scale,
            }),
          ),
        ]
      : []),
    decorative(
      lineY(rows, {
        id: series.key,
        key: edgeKey,
        x: rowX,
        y: 'y',
        stroke: paint,
        strokeOpacity: opacity,
        strokeWidth: series.strokeWidth ?? LINE_STROKE_WIDTH,
        // The steps have square corners; the engine's lines are round.
        lineJoin: 'miter',
        lineCap: 'butt',
        ...(series.dash === 'dashed' && { strokeDasharray: '4 3' }),
        ...scale,
      }),
    ),
  ] as unknown as ChartMarks
}

/**
 * The dot of `series.now` just inside the right end of the last slot. On a presence lane (a series
 * with `foot`) a 3 by 10 px bar at the end, its middle at the value, held inside the plot.
 */
export function nowDot<D>(
  plot: PlotContext<D, ChartX>,
  input: {
    series: ChartSeries<D>
    extent: readonly [ChartX, ChartX]
    paint: string
    yScale: 'y2' | undefined
    lane: boolean
  },
): ChartMarks {
  const { series, extent, paint, yScale, lane } = input
  if (series.now === undefined || plot.plotWidth <= 0 || plot.plotHeight <= 0) return []
  const [first, last] = extent.map(Number) as [number, number]
  const asX = (at: number): ChartX => (extent[1] instanceof Date ? new Date(at) : at)
  if (lane) {
    const domain = yScale === undefined ? plot.yDomain : (plot.y2Domain ?? plot.yDomain)
    const [lo, hi] = [Math.min(...domain), Math.max(...domain)]
    const half = (LANE_NOW.height / 2 / plot.plotHeight) * (hi - lo)
    const middle = Math.max(lo + half, Math.min(series.now, hi - half))
    const from = last - (LANE_NOW.width / plot.plotWidth) * (last - first)
    return [
      decorative(
        rect([{ x1: asX(from), x2: asX(last), y1: middle - half, y2: middle + half }], {
          id: `${series.key}-now`,
          x1: 'x1',
          x2: 'x2',
          y1: 'y1',
          y2: 'y2',
          fill: CV.ink,
          stroke: CV.surface,
          strokeWidth: NOW_RING,
          inset: 0,
          ...(yScale !== undefined && { yScale }),
        }),
      ),
    ] as unknown as ChartMarks
  }
  const at = last - ((NOW_R + NOW_RING) / plot.plotWidth) * (last - first)
  return [
    decorative(
      dot([{ x: asX(at), y: series.now }], {
        id: `${series.key}-now`,
        x: 'x',
        y: 'y',
        r: NOW_R,
        fill: paint,
        stroke: CV.surface,
        strokeWidth: NOW_RING,
        ...(yScale !== undefined && { yScale }),
      }),
    ),
  ] as unknown as ChartMarks
}
