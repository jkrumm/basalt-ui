---
name: Lines
use when: 'a metric over time or an ordered axis reads as one or more lines'
never when: 'the values are counts per category (use Bars), or a word must sit on one mark (compose CartesianChart with a custom text mark)'
instead: [Bars, CartesianChart, Sparkline]
subpath: basalt-ui/charts
peers: []
slots: []
---

# Lines

`CartesianChart` with the series narrowed to lines: n series, an `area` fade, zones and reference
lines, and names at the line ends or in the legend (`naming`).

## Signature

```ts
Lines<D>(props: LinesProps<D>): ReactElement
  y?: YConfig
  y2?: Omit<YConfig, "gutter" | "gutterEnd" | "side">  // The right axis, which the series with `axis: 'right'` are measured against: its own domain, format, title and `scale: 'log'` (a price over years beside a 0 to 100 score)
  renderer?: "auto" | "svg" | "canvas"  // Where the marks that are one node per datum paint: dots, bar bodies and a custom series' marks
  data: readonly D[]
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
  range?: ChartRange<string | number | Date>  // A stretch of the x axis the reader marks by dragging over the plot, see {@link ChartRange}
  compare?: { zoom?: ChartZoomTarget | undefined; }  // On a time x: the reader marks a stretch (drag, or Shift and the arrows) and a read-out over the plot gives, for up to three shown series, the change, the percent (where the start is not zero) and the mean, beside the stretch's two ends; Escape clears, and the tooltip hides while it is marked
  focus?: FocusSource<D>  // Pointer and arrow keys focus a datum of `focus.items`; the rest dims, the readout follows
  axes?: "x" | "all" | "none"  // Which axes the chart draws
  naming?: "auto" | "legend" | "endLabels"  // Who names the lines: `'auto'` (default: end labels from the wide class on a chart tall enough to hold them, the legend below it), `'legend'` or `'endLabels'`
  morph?: boolean  // The marks glide for 200 ms instead of jumping when the chart redraws: new data (a filter, a window), a legend toggle, a linked focus or a highlighted entry
  label: string
  x: XConfig<D> & { end?: undefined; } | XConfig<D> & { end: (d: D) => string | number | Date; }
  series: readonly LineSeries<D>[] | readonly ((SeriesBase<D> & BandSeries<D>) | (SeriesBase<D> & Y<D> & { mark: "line"; curve?: CurveName; dash?: boolean; area?: "fade" | "zones"; behind?: boolean; weight?: "quiet" | "strong"; gaps?: "connect"; parent?: string; colorBy?: ColorBy<D>; extremes?: boolean; } & { curve: "linear" | "stepAfter"; }))[]
```

`Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Phase, QueryStateLike } from 'basalt-ui/cards'`.

`BandSeries`, `ChartEvent`, `ChartRange`, `ChartRefLine`, `ChartSelection`, `ChartTooltipConfig`, `ChartZone`, `ChartZoomTarget`, `ColorBy`, `CurveName`, `FocusSource`, `LineSeries`, `LinesProps`, `SeriesBase`, `XConfig`, `YConfig` import from `basalt-ui/charts`: `import type { BandSeries, ChartEvent, ChartRange, ChartRefLine, ChartSelection, ChartTooltipConfig, ChartZone, ChartZoomTarget, ColorBy, CurveName, FocusSource, LineSeries, LinesProps, SeriesBase, XConfig, YConfig } from 'basalt-ui/charts'`.

## Example

```tsx
<Lines
  label="Sessions per day"
  data={rows}
  x={{ value: (d) => d.day }}
  series={[{ mark: 'line', key: 'sessions', label: 'Sessions', color: SERIES.sessions, y: (d) => d.sessions }]}
/>
```
