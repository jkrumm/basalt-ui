---
name: BandStrip
use when: 'a single row of states over time is the figure (up, degraded, down; running, failed, idle)'
never when: 'there is a value axis (use Lines or Bars), or two categories cross (use Heatmap)'
instead: [Lines, Bars, Heatmap]
subpath: basalt-ui/charts
peers: []
slots: []
---

# BandStrip

A one-dimensional strip of gap-free bands over the shared x axis, each band in one of the `states`
(an uptime day, a deploy, a phase), with an optional inset marker.

## Signature

```ts
BandStrip<T, K extends string = string>(props: BandStripProps<T, K>): ReactElement
  label: string
  data: readonly T[]
  x: XConfig<T>  // The shared x axis: a slot's value, and its format, domain, ticks and title
  height?: number | "fill"  // A pixel height, or `'fill'` for the parent's height
  phase?: Phase | QueryStateLike  // The load state: a `Phase`, or the query result a frame reads
  legend?: false  // `false` hides the legend, which otherwise names every state when there are two or more
  cursor?: string  // Charts with the same cursor name share one hover; a chart that must not share omits it
  y?: Pick<YConfig, "gutter">  // `gutter`: the left margin in px; under a chart with its own `y.gutter` pass the same number, so both plots start on one column (unset, a strip in a card's `panes` takes only the gutter that panes with none of their own share)
  tooltip?: false | ChartTooltipConfig<T>  // `false` hides the tooltip; `rows` adds data rows beside the band's state
  events?: readonly ChartEvent[]  // Dated events, drawn as dashed rules on the x axis with their label
  refLines?: readonly ({ color: SeriesColor; dashed?: boolean; label?: string; } & { value: number | Date | string; axis: "x"; at?: "start" | "centre" | "end"; })[]  // Vertical rules on the x axis (`axis: 'x'`), in the given color
  states: readonly (Omit<NamedChartState, "color"> & { format?: ((d: T) => string | null) | undefined; color: SeriesColor; } & { key: K; })[]
  getBand: (d: T) => BandSpan  // Which state, fill and marker each datum has
  fold?: BandFold<T>
  absentState?: K  // The `states` key that means "not measured"
```

`Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Phase, QueryStateLike } from 'basalt-ui/cards'`.

`BandFold`, `BandSpan`, `BandStripProps`, `ChartEvent`, `ChartTooltipConfig`, `SeriesColor`, `XConfig`, `YConfig` import from `basalt-ui/charts`: `import type { BandFold, BandSpan, BandStripProps, ChartEvent, ChartTooltipConfig, SeriesColor, XConfig, YConfig } from 'basalt-ui/charts'`.
