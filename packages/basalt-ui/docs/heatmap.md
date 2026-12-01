---
name: Heatmap
use when: 'two ordered categories cross (weekday by hour, service by day) and the cell value is the answer'
never when: 'there is one row of states over time (use BandStrip), or the exact value matters more than the pattern (use a table)'
instead: [Bars, Lines, BandStrip]
subpath: basalt-ui/charts
peers: []
slots: []
---

# Heatmap

A band by band grid of cells whose intensity is absolute (one scale across the whole grid), with
named states for cells that are failed, idle or absent. `y.value`, `x.value`, `value`, `getState` and
`x.ticks` need a stable identity (module scope or memoized) to spare the work: a new function every render
rebuilds the chart on each pass. Focus settles either way: an inline `data`, `domain`, `legend` or `tooltip`
and a build without the React Compiler hover, key and hold the grid without a render loop.

## Signature

```ts
Heatmap<T, K extends string = string>(props: HeatmapProps<T, K>): ReactElement
  data: readonly T[]
  x: { value: (d: T) => string; order?: readonly string[] | undefined; format?: ((col: string) => string) | undefined; ticks?: readonly string[] | undefined; }  // The x axis: a datum's column, and how its columns are ordered, labelled and ticked
  y: { value: (d: T) => string; order?: readonly string[] | undefined; format?: ((row: string) => string) | undefined; }  // The y axis: a datum's row, and how its rows are ordered and labelled
  value: (d: T) => number | null  // The intensity; `null` is an absent cell (flat neutral), never a zero
  color?: SeriesColor  // The ink at full intensity, a `{ light, dark }` pair
  domain?: readonly [number, number]  // The value range the color scale spans
  format?: ((v: number) => string)  // The tooltip's value format, and the legend's end labels unless `legend.format` says otherwise
  getState?: ((d: T) => K | undefined)  // The state a datum is in, a `states` key, or `undefined` for the plain value ramp
  states?: readonly HeatmapState<K>[]  // The named states `getState` may return, legended after the gradient (hidden with `legend={false}`)
  legend?: false | { label?: string | undefined; format?: ((v: number) => string) | undefined; }  // `false` hides the gradient legend
  tooltip?: false | { rows?: ((d: T) => readonly Omit<ChartTooltipRow, "status">[]) | undefined; valueLabel?: string | undefined; }  // Rows after the value row, per cell (a sample count, a failure reason)
  height?: number | "fill"  // A pixel height, or `'fill'` for the parent's height (the card's `box.height`)
  phase?: Phase | QueryStateLike  // The load state, as on every data part: a `Phase` or a query result
  empty?: Empty | null  // The measured-empty state once the query settled; `cause` is the line the tile prints
  focus?: FocusSource<T>  // `useChartFocus(data, …)`: pointing at a cell or stepping with the arrow keys focuses its datum, every other cell dims, and `focus.readout` drives a card fact
  annotate?: ((d: T) => string | null)  // A short mark in the cell (an onset glyph, a two-digit hour), `null` for none
  label: string
```

`Empty`, `Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Empty, Phase, QueryStateLike } from 'basalt-ui/cards'`.

`FocusSource`, `HeatmapProps`, `HeatmapState`, `SeriesColor` import from `basalt-ui/charts`: `import type { FocusSource, HeatmapProps, HeatmapState, SeriesColor } from 'basalt-ui/charts'`.
