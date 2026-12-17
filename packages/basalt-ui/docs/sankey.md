---
name: Sankey
use when: 'a total flows through stages into many groups and the sizes of the flows, not their order, are the answer'
never when: 'there are fewer than about five nodes (use a one-row stacked BarList), the graph has a cycle, or the exact values matter more than the pattern (use a table)'
instead: [BarList, Waterfall, DataTable]
subpath: basalt-ui/charts
peers: []
slots: []
---

# Sankey

Flows between stages as ribbons whose width is their value: a total into a few stages into a few dozen
groups. Two arrays, `nodes` and `links`, with ids; the columns are the longest path from a start, in the
order of `nodes`. A node is one fill (a status token), never filled in parts; a flow takes the color
of its target at a quiet alpha. Pointing at a node, or arrowing to it, keeps the nodes and flows on its
paths drawn, upstream to the first column and downstream to the last, and dims the rest; pointing at a
flow focuses its target node. Hover rows are data. Every fact in a hover row must also be reachable in
a list or table beside the chart: a phone has no hover. The chart is one tab stop with arrow keys:
up and down step within a column, right follows the largest flow out of the node and left the largest
in, Home and End go to the first and last node of the column, Escape lets go. A label that does not
fit its room is dropped and the node keeps its tooltip. A flow of zero or a negative value draws nothing;
a cycle, a duplicate id or an unknown end is the engine's error.

## Signature

```ts
Sankey<N extends object, L extends object>(props: SankeyProps<N, L>): ReactElement
  nodes: readonly N[]  // The nodes, one per id: stages and groups
  links: readonly L[]  // The flows between two nodes
  nodeId: (n: N) => string  // A node's identity: `source` and `target` name it, focus follows it
  nodeName: (n: N) => string  // The node's label and the tooltip's header
  source: (l: L) => string  // The id of the node a flow leaves
  target: (l: L) => string  // The id of the node a flow enters
  value: (l: L) => number  // The flow's size, the width of its ribbon
  color?: SeriesColor | ((n: N) => SeriesColor)  // A node's fill, a `{ light, dark }` pair: one for all, or per node (a status token)
  format?: ((v: number) => string)  // Writes the sizes in labels and tooltips
  tooltip?: false | { nodeRows?: ((n: N) => readonly Omit<ChartTooltipRow, "status">[]) | undefined; linkRows?: ((l: L) => readonly Omit<ChartTooltipRow, "status">[]) | undefined; valueLabel?: string | undefined; }  // Rows after the value row (and, for a flow, the share of its source), per node or flow
  focus?: FocusSource<N>  // `useChartFocus(nodes, …)`: the hovered or arrowed node focuses its datum, the nodes and flows on its paths stay drawn and the rest dims
  annotate?: ((n: N) => string | null)  // A second line in a node's label that has room for it, `null` for none
  height?: number | "fill"  // A pixel height, or `'fill'` for the parent's height
  phase?: Phase | QueryStateLike  // The load state, as on every data part: a `Phase` or a query result
  empty?: Empty | null  // The measured-empty state once the query settled; `cause` is the line the chart prints
  label: string
```

`Empty`, `Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Empty, Phase, QueryStateLike } from 'basalt-ui/cards'`.

`FocusSource`, `SankeyProps`, `SeriesColor` import from `basalt-ui/charts`: `import type { FocusSource, SankeyProps, SeriesColor } from 'basalt-ui/charts'`.
