---
name: Bars
use when: 'values are counts or amounts per category or per period, or parts of a whole stack'
never when: 'the trend is the point (use Lines), or a custom mark is needed (compose CartesianChart: Bars takes none)'
instead: [Lines, CartesianChart]
subpath: basalt-ui/charts
peers: []
slots: []
---

# Bars

`CartesianChart` with the series narrowed to bars, plus line overlays: stacked, grouped or
normalised by `layout`. `height="fill"` takes the parent's height and follows it as it changes; the
parent needs a height of its own (a block size, a flex basis or a grid track), or the chart draws at the
engine's 320 px fallback. A server render measures nothing and draws 640 wide, shown only in a box
that wide, so a chart in static HTML takes `initialSize`, its box in px. A chart's first mount makes the browser restyle and lay out the page, a
long task on a slow CPU; inside a staged reveal that has a frame budget, mount it at rest with
every `y` returning `null` and give it values when the stage opens. A series with `unit` draws each
bar as whole blocks of that size (one block a vote), and its `enterDelay` times each block.

## Signature

```ts
Bars<D>(props: BarsProps<D>): ReactElement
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
  morph?: boolean  // The marks glide for 200 ms instead of jumping when the chart redraws: new data (a filter, a window), a legend toggle, a linked focus or a highlighted entry
  label: string
  x: XConfig<D> & { end?: undefined; } | XConfig<D> & { end: (d: D) => string | number | Date; }
  series: readonly BarsSeries<D>[] | readonly ((SeriesBase<D> & Y<D> & { mark: "bar"; stack?: string; opacity?: (d: D) => number; foot?: (d: D) => boolean; values?: boolean | ((v: number, d: D) => string); valuesAt?: "end" | "segment"; under?: boolean; highlight?: (d: D) => boolean; paint?: Paint<D>; colorOf?: (d: D) => SeriesColor | undefined; enterDelay?: (d: D, block?: number) => number | undefined; unit?: number; unitMax?: number; }) | (SeriesBase<D> & Y<D> & { mark: "line"; curve?: CurveName; dash?: boolean; area?: "fade" | "zones"; behind?: boolean; weight?: "quiet" | "strong"; gaps?: "connect"; parent?: string; colorBy?: ColorBy<D>; extremes?: boolean; } & { curve: "linear" | "stepAfter"; }))[]
  y?: Omit<YConfig, "scale">  // A bar stands on zero, so `y` takes no `scale`: a log y is a type error here
  layout?: "stacked" | "grouped" | "normalized"  // Default `'stacked'`
```

`Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Phase, QueryStateLike } from 'basalt-ui/cards'`.

`BarsProps`, `BarsSeries`, `ChartEvent`, `ChartRange`, `ChartRefLine`, `ChartSelection`, `ChartTooltipConfig`, `ChartZone`, `ChartZoomTarget`, `ColorBy`, `CurveName`, `FocusSource`, `Paint`, `SeriesBase`, `SeriesColor`, `XConfig`, `YConfig` import from `basalt-ui/charts`: `import type { BarsProps, BarsSeries, ChartEvent, ChartRange, ChartRefLine, ChartSelection, ChartTooltipConfig, ChartZone, ChartZoomTarget, ColorBy, CurveName, FocusSource, Paint, SeriesBase, SeriesColor, XConfig, YConfig } from 'basalt-ui/charts'`.

## Example

```tsx
<Bars
  label="Orders per week"
  data={rows}
  x={{ value: (d) => d.week }}
  series={[{ mark: 'bar', key: 'orders', label: 'Orders', color: SERIES.orders, y: (d) => d.orders }]}
/>
```
