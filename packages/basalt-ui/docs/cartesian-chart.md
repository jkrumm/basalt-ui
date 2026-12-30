---
name: CartesianChart
use when: 'a metric needs a time or category chart, or a mix of lines, bars and dots'
never when: 'the chart is a tiny inline trend (use Sparkline) or a one-value readout (use a StatCard)'
instead: [Sparkline, StatCard]
subpath: basalt-ui/charts
peers: []
slots: []
---

# CartesianChart

The cartesian chart. `series` is the single source of color, legend entry and tooltip row; custom
engine marks come from the `marks` function and are drawn after the series' own. The series
fields, selection, custom marks, axis titles and y capping are in `cartesian-chart-guide.md`.

## Signature

```ts
CartesianChart<D, X extends number | Date | string = string | number | Date>(props: CartesianChartProps<D, X>): ReactElement
  data: readonly D[]
  y?: YConfig
  y2?: Omit<YConfig, "gutter" | "gutterEnd" | "side">  // The right axis, which the series with `axis: 'right'` are measured against: its own domain, format, title and `scale: 'log'` (a price over years beside a 0 to 100 score)
  events?: readonly ChartEvent[]  // Dated events on the x axis, see {@link ChartEvent}
  crosshair?: boolean  // The vertical rule under the pointer or a shared cursor
  summary?: string
  table?: boolean
  height?: number | "fill"
  initialSize?: { width: number; height?: number | undefined; }  // The chart box in px for a server render, where nothing is measured: the plot is drawn at this size instead of 640 wide, and shows only in a box that wide (the box stays empty otherwise)
  phase?: Phase | QueryStateLike
  tooltip?: false | ChartTooltipConfig<D>
  zones?: readonly ChartZone[]
  refLines?: readonly ChartRefLine[]
  cursor?: string
  selection?: ChartSelection<D>
  range?: ChartRange<X>  // A stretch of the x axis the reader marks by dragging over the plot, see {@link ChartRange}
  compare?: { zoom?: ChartZoomTarget | undefined; }  // On a time x: the reader marks a stretch (drag, or Shift and the arrows) and a read-out over the plot gives, for up to three shown series, the change, the percent (where the start is not zero) and the mean, beside the stretch's two ends; Escape clears, and the tooltip hides while it is marked
  marks?: CustomMarks<D>
  focus?: FocusSource<D>  // Pointer and arrow keys focus a datum of `focus.items`; the rest dims, the readout follows
  axes?: "x" | "all" | "none"  // Which axes the chart draws
  renderer?: "auto" | "svg" | "canvas"  // Where the marks that are one node per datum paint: dots, bar bodies and a custom series' marks
  naming?: "auto" | "legend" | "endLabels"  // Who names the lines: `'auto'` (default: end labels from the wide class on a chart tall enough to hold them, the legend below it), `'legend'` or `'endLabels'`
  morph?: boolean  // The marks glide for 200 ms instead of jumping when the chart redraws: new data (a filter, a window), a legend toggle, a linked focus or a highlighted entry
  x: XConfig<D, X> & { end?: undefined; } | XConfig<D, X> & { end: (d: D) => X; }
  series: readonly Series<D>[] | readonly SlotSeries<D>[]
  label: string
```

`Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Phase, QueryStateLike } from 'basalt-ui/cards'`.

`CartesianChartProps`, `ChartEvent`, `ChartRange`, `ChartRefLine`, `ChartSelection`, `ChartTooltipConfig`, `ChartZone`, `ChartZoomTarget`, `CustomMarks`, `FocusSource`, `Series`, `SlotSeries`, `XConfig`, `YConfig` import from `basalt-ui/charts`: `import type { CartesianChartProps, ChartEvent, ChartRange, ChartRefLine, ChartSelection, ChartTooltipConfig, ChartZone, ChartZoomTarget, CustomMarks, FocusSource, Series, SlotSeries, XConfig, YConfig } from 'basalt-ui/charts'`.

## Example

```tsx
<CartesianChart
  label="Requests per day"
  data={rows}
  x={{ value: (d) => d.day }}
  series={[{ mark: 'line', key: 'requests', label: 'Requests', color: SERIES.requests, y: (d) => d.requests }]}
/>
```
