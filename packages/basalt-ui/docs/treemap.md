---
name: Treemap
use when: 'parts of one whole are many (a few dozen) and their sizes, not their order, are the answer'
never when: 'there are fewer than about eight parts (use a one-row stacked BarList), the exact values matter more than the pattern (use a table), or a tile must fill in parts inside itself (one fill per tile: make each part a tile) or the chart must zoom or keep a breadcrumb itself (the app swaps `data` on `selection`: recipe `treemap-drill`)'
instead: [BarList, Bars, DataTable]
subpath: basalt-ui/charts
peers: []
slots: []
---

# Treemap

Parts of one whole as tiles whose area is their size: a long tail of categories, a disk's folders,
a budget's lines. One level, or two through `parent` with a header per group (areas compare within
a group; headers take their height off it). A tile's name wraps after `_` and `.` and at a space,
never inside a word; a tile too small for its text shows the name alone, then the value, then nothing; a tiny value is weighted as a 100 px² tile and none is painted thinner than 4 px, so
the tail stays visible (a plot too small for that shares what it has). Hover rows are data.
Every fact in a hover row must also be reachable in a table or a list beside the chart: a phone has
no hover. The tiles are one tab stop with arrow keys (largest first), Home, End and Escape. A click
or Enter on a tile is `selection`: the app swaps `data` for a drill-down and keeps its breadcrumb.
`value`, `name`, `id`, `parent`, `color`, `getState` and `shade` need a stable identity (module scope
or memoized) to spare the work: a new function every render rebuilds the chart on each pass.

## Signature

```ts
Treemap<D, K extends string = string>(props: TreemapProps<D, K>): ReactElement
  data: readonly D[]
  id: (d: D) => string  // A datum's identity: focus, motion between two data states and `parent` links follow it
  parent?: ((d: D) => string | null)  // The group a datum sits in, two levels at most: another datum's `id` (that datum is then the group, named by `name`, with no tile of its own) or a group's name
  name: (d: D) => string  // The tile's text, the tooltip's header
  value: (d: D) => number | null  // The tile's size; `null`, zero or a negative number draws no tile
  color?: SeriesColor | ((d: D) => SeriesColor)  // The tile fill, a `{ light, dark }` pair: one for all, or per tile (a status token)
  getState?: ((d: D) => K | undefined)  // The state a datum is in, a `states` key, or `undefined` for `color`
  states?: readonly TreemapState<K>[]  // The named states `getState` may return, legended under the tiles with a glyph for warn and bad
  shade?: TreemapShade<D>  // Color by a number, with a gradient legend
  legend?: boolean  // `false` hides the state chips and the gradient legend
  format?: ((v: number) => string)  // Writes the size in the tile, its header and the tooltip
  tooltip?: false | { rows?: ((d: D) => readonly Omit<ChartTooltipRow, "status">[]) | undefined; valueLabel?: string | undefined; }  // Rows after the value row, per tile
  focus?: FocusSource<D>  // `useChartFocus(data, …)`: the hovered or arrowed tile focuses its datum, the others dim, and `focus.readout` drives a card fact
  selection?: ChartSelection<D>  // A click or Enter on a tile proposes its datum to `onSelect`; a click on the blank surface proposes `null`
  annotate?: ((d: D) => string | null)  // A short third line in a tile that has room for it, `null` for none
  height?: number | "fill"  // A pixel height, or `'fill'` for the parent's height
  phase?: Phase | QueryStateLike  // The load state, as on every data part: a `Phase` or a query result
  empty?: Empty | null  // The measured-empty state once the query settled; `cause` is the line the tile prints
  label: string
```

`Empty`, `Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Empty, Phase, QueryStateLike } from 'basalt-ui/cards'`.

`ChartSelection`, `FocusSource`, `SeriesColor`, `TreemapProps`, `TreemapShade`, `TreemapState` import from `basalt-ui/charts`: `import type { ChartSelection, FocusSource, SeriesColor, TreemapProps, TreemapShade, TreemapState } from 'basalt-ui/charts'`.
