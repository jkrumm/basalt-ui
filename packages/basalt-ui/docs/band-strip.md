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
  height?: number | "fill"  // A pixel height, or `'fill'` for the parent's height; at 24 px and under, bands alone with no x axis or words
  phase?: Phase | QueryStateLike  // The load state: a `Phase`, or the query result a frame reads
  legend?: boolean  // `false` hides the legend of two or more states, `true` keeps it; unset, it goes once `labels` names every stretch
  labels?: boolean  // Writes each state's `label` into its stretches of neighbouring bands, left aligned: the `short` one where the long one does not fit, none where neither does (the tooltip has it); the `absentState` is never written, its band stays quiet and its legend key names it
  selection?: ChartSelection<BandStretch<T>>  // A click and Enter propose the stretch under the pointer or focus as its first and last datum, a click on blank ground `null`
  absent?: "flat" | "hatched"  // How the `absentState` paints: its flat fill (default) or pale hatching in its color
  cursor?: string  // Charts with the same cursor name share one hover; a chart that must not share omits it
  y?: Pick<YConfig, "gutter" | "gutterEnd">  // `gutter`: the left margin in px; under a chart with its own `y.gutter` pass the same number, so both plots start on one column (unset, a strip in a card's `panes` takes only the gutter that panes with none of their own share)
  tooltip?: false | ChartTooltipConfig<T>  // `false` hides the tooltip; `rows` adds data rows beside the band's state
  events?: readonly ChartEvent[]  // Dated events: dashed rules on the x axis with their label, or marks over the strip (`ChartEvent`; a bare strip keeps rules)
  refLines?: readonly ({ color: SeriesColor; dashed?: boolean; label?: string; } & { value: number | Date | string; axis: "x"; at?: "start" | "centre" | "end"; })[]  // Vertical rules on the x axis (`axis: 'x'`), in the given color
  states: readonly (Omit<NamedChartState, "color"> & { format?: ((d: T) => string | null) | undefined; color: SeriesColor; short?: string | undefined; } & { key: K; })[]
  getBand: (d: T) => BandSpan  // Which state, fill and marker each datum has
  fold?: BandFold<T>
  absentState?: K  // The `states` key that means "not measured"
```

`Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Phase, QueryStateLike } from 'basalt-ui/cards'`.

`BandFold`, `BandSpan`, `BandStretch`, `BandStripProps`, `ChartEvent`, `ChartSelection`, `ChartTooltipConfig`, `SeriesColor`, `XConfig`, `YConfig` import from `basalt-ui/charts`: `import type { BandFold, BandSpan, BandStretch, BandStripProps, ChartEvent, ChartSelection, ChartTooltipConfig, SeriesColor, XConfig, YConfig } from 'basalt-ui/charts'`.
