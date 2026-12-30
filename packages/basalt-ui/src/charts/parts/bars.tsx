/**
 * `Bars` — bar series on a band x scale, stacked, grouped or normalized, with line overlays. A
 * negative value draws below zero. In a visual slot it drops both axes, the grid and the legend and
 * fills the slot like a Sparkline.
 *
 * @useWhen discrete values per bucket (a daily total, a monthly count) are compared or stacked
 * @neverWhen the measure is continuous (use Lines) or the chart is an inline trend (use MiniBars)
 */
import type { ReactElement } from 'react'
import type {
  CartesianChartCommon,
  ChartName,
  Series,
  SlotSeries,
  XConfig,
  YConfig,
} from '../contract'
import { CartesianPlot } from './cartesian'

/** A series of `mark: 'bar'` or `mark: 'line'` (an overlay). */
export type BarsSeries<D> = Extract<Series<D>, { mark: 'bar' | 'line' }>

export type BarsProps<D> = Omit<CartesianChartCommon<D>, 'marks' | 'y' | 'naming'> &
  ChartName &
  (
    | { x: XConfig<D> & { end?: undefined }; series: readonly BarsSeries<D>[] }
    | {
        x: XConfig<D> & { end: (d: D) => string | number | Date }
        series: readonly Extract<SlotSeries<D>, { mark: 'bar' | 'line' }>[]
      }
  ) & {
    /** A bar stands on zero, so `y` takes no `scale`: a log y is a type error here. */
    y?: Omit<YConfig, 'scale'>
    /** Default `'stacked'`. `'normalized'` stacks each x to its share of the total. */
    layout?: 'stacked' | 'grouped' | 'normalized'
  }

/**
 * `CartesianChart` with the series narrowed to bars, plus line overlays: stacked, grouped or
 * normalised by `layout`. `height="fill"` takes the parent's height and follows it as it changes; the
 * parent needs a height of its own (a block size, a flex basis or a grid track), or the chart draws at the
 * engine's 320 px fallback. A server render measures nothing and draws 640 wide, shown only in a box
 * that wide, so a chart in static HTML takes `initialSize`, its box in px. A chart's first mount makes the browser restyle and lay out the page, a
 * long task on a slow CPU; inside a staged reveal that has a frame budget, mount it at rest with
 * every `y` returning `null` and give it values when the stage opens. A series with `unit` draws each
 * bar as whole blocks of that size (one block a vote), and its `enterDelay` times each block.
 *
 * @useWhen values are counts or amounts per category or per period, or parts of a whole stack
 * @neverWhen the trend is the point (use Lines), or a custom mark is needed (compose CartesianChart: Bars takes none)
 * @instead Lines, CartesianChart
 *
 * @example
 * <Bars
 *   label="Orders per week"
 *   data={rows}
 *   x={{ value: (d) => d.week }}
 *   series={[{ mark: 'bar', key: 'orders', label: 'Orders', color: SERIES.orders, y: (d) => d.orders }]}
 * />
 */
export function Bars<D>(props: BarsProps<D>): ReactElement {
  return <CartesianPlot {...props} naming="legend" />
}
