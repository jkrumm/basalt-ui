/**
 * `basalt-ui/charts` — the chart layer on TanStack Charts (`docs/v3/concepts/charts-cards-kanban.md`).
 * The rung (`CartesianChart`), the kinds (`Lines`, `Bars`, `Sparkline`,
 * `Heatmap`, `Treemap`, `Sankey`, `Waffle`, `Gauge`, `BandStrip`, `Strips`, `Waterfall`, `RangeNavigator`), the card (`ChartCard`), the shared cursor (`chartCursor`) and the geometry seam (`useChartFocus`, `chartLabels`). The mark
 * constructors a `marks` function or a custom series needs are exported here; any other
 * engine mark comes from its allowed `@tanstack/charts/*` subpath. Tokens come from
 * `basalt-ui/tokens`, formatters from the root `basalt-ui` entry; neither is re-exported here.
 */
export { areaY, dot, lineY, link, rect, text } from './engine-marks'
export { CartesianChart } from './parts/cartesian'
export { Lines, type LinesProps, type LineSeries } from './parts/lines'
export { Bars, type BarsProps, type BarsSeries } from './parts/bars'
export { Sparkline } from '../core/spark/sparkline'
export { MiniBars } from './parts/mini-bars'
export {
  BandStrip,
  type BandStripProps,
  type BandStripSeries,
  type BandSpan,
  type BandFold,
  type BandStretch,
} from './parts/band-strip'
export { Heatmap, type HeatmapProps, type HeatmapState } from './parts/heatmap'
export { Treemap, type TreemapProps, type TreemapShade, type TreemapState } from './parts/treemap'
export { Gauge, type GaugeProps, type GaugeThreshold } from './parts/gauge'
export { Sankey, type SankeyProps } from './parts/sankey'
export { Waffle, type WaffleProps } from './parts/waffle'
export {
  Scatter,
  type ScatterLabelTone,
  type ScatterMark,
  type ScatterProps,
  type ScatterSeries,
  type ScatterX,
  type ScatterY,
} from './parts/scatter'
export {
  IntervalTrack,
  type IntervalSeries,
  type IntervalTrackProps,
  type IntervalX,
} from './parts/interval-track'
export { Strips, type StripsProps } from './parts/strips'
export { Waterfall, type WaterfallProps } from './parts/waterfall'
export {
  RangeNavigator,
  type ChartWindow,
  type ChartWindowSpans,
  type RangeNavigatorProps,
  type WindowHandle,
} from './parts/range-navigator'
export { ChartCard } from './parts/chart-card'
export { chartCursor } from './core/cursor'
export {
  useChartFocus,
  useFocusScope,
  type FocusScope,
  type FocusSource,
  type ChartFocus,
  type ChartFocusGroupItem,
  type ChartFocusClick,
  type ChartFocusItem,
  type ChartFocusOptions,
  type ChartFocusTarget,
} from './focus'
export {
  chartLabels,
  type ChartLabel,
  type LabelBox,
  type LabelSpot,
  type LabelWeight,
  type PlacedLabel,
} from './chart-labels'
export type {
  PlacedRowLabel,
  RowLabel,
  RowSpot,
  TrackAxis,
  TrackAxisOptions,
  TrackProps,
  TrackRow,
  TrackRowOptions,
  TrackTick,
  TrackValue,
} from './track'
export type {
  CartesianChartProps,
  SlotSeries,
  ChartCardProps,
  ChartCsv,
  ChartEvent,
  ChartFigure,
  ChartPane,
  ChartPlot,
  ChartRange,
  ChartRefLine,
  ChartSelection,
  ChartStretch,
  ChartZoomTarget,
  ChartTooltipConfig,
  ChartZone,
  BandSeries,
  ColorBy,
  CurveName,
  CustomMarks,
  CustomSeries,
  ChartMarks,
  ChartMark,
  LegendEntry,
  Marker,
  Paint,
  Series,
  SeriesBase,
  SeriesColor,
  SeriesDraw,
  SeriesDrawContext,
  SparklineProps,
  SparkPoint,
  SparkThreshold,
  MiniBarsProps,
  MiniBarsTimeProps,
  MiniBarPoint,
  MarkName,
  XConfig,
  YConfig,
} from './contract'
