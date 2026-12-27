---
name: Scatter
use when: 'two measures of the same things are compared, and which thing is which matters'
never when: 'x is time or a category and the order is the point (use Lines or Bars)'
instead: [CartesianChart, Lines, Bars]
subpath: basalt-ui/charts
peers: []
slots: []
---

# Scatter

Points on two numeric axes: each row one dot, with a name, an optional radius and group. The
pointer (or a finger) focuses the point nearest in both dimensions, arrow keys step the points
from left to right, and `focus` links a table to them. `labelled` names the points that carry a
label on the plot, placed so no label lies over another or over a dot; a `required` one is never
left out. `labelText` words a label apart from the name and `labelTone` sets one strong or muted.
Either axis takes
`scale: 'log'`, and a `domain` from high to low reverses it. `zones` with `axis: 'x'` mark ranges of x
with a caption. `tooltip.rows` gives a point's tooltip its own rows under its name, in place of the
y and x rows; `x.readout: false` also keeps the focused point's x off the axis.

## Signature

```ts
Scatter<D>(props: ScatterProps<D>): ReactElement
  renderer?: "auto" | "svg" | "canvas"  // Where the marks that are one node per datum paint: dots, bar bodies and a custom series' marks
  data: readonly D[]
  summary?: string
  table?: boolean
  height?: number | "fill"
  initialSize?: { width: number; height?: number | undefined; }  // The chart box in px for a server render, where nothing is measured: the plot is drawn at this size instead of 640 wide, and shows only in a box that wide (the box stays empty otherwise)
  phase?: Phase | QueryStateLike
  zones?: readonly ChartZone[]
  refLines?: readonly ChartRefLine[]
  selection?: ChartSelection<D>
  focus?: FocusSource<D>  // Pointer and arrow keys focus a datum of `focus.items`; the rest dims, the readout follows
  label: string
  x: ScatterX<D>
  y: ScatterY<D>
  name: (d: D) => string  // A point's name: the tooltip title, and the text of its label unless `labelText` says other
  labelled?: (d: D) => boolean  // The points that carry a label on the plot
  required?: (d: D) => boolean  // The points whose label is never left out, `labelled` or not
  labelText?: (d: D) => string  // A label's text where it differs from the name
  labelTone?: (d: D) => ScatterLabelTone  // A label set apart from the others
  radius?: (d: D) => number  // A point's radius in px
  opacity?: (d: D) => number  // A point's opacity, 0 to 1: a dimmed point
  hollow?: (d: D) => boolean  // A point drawn as a ring, not a disc: a value that stands apart, such as a fallback measure
  marks?: CustomMarks<D> | readonly ScatterMark<D>[]  // What joins or circles the points
  series?: readonly ScatterSeries[]  // The groups the points fall in, with `seriesOf`
  seriesOf?: (d: D) => string  // The `key` of the group a row is in; a row of no listed group is not drawn
  paint?: Paint<D>  // A status per point, as a dot series takes it: the point draws in its tone
  tooltip?: Required<Pick<ChartTooltipConfig<D>, "rows">>  // The tooltip's rows for the focused point, under its name, in place of the y and x rows
```

`Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Phase, QueryStateLike } from 'basalt-ui/cards'`.

`ChartRefLine`, `ChartSelection`, `ChartTooltipConfig`, `ChartZone`, `CustomMarks`, `FocusSource`, `Paint`, `ScatterLabelTone`, `ScatterMark`, `ScatterProps`, `ScatterSeries`, `ScatterX`, `ScatterY` import from `basalt-ui/charts`: `import type { ChartRefLine, ChartSelection, ChartTooltipConfig, ChartZone, CustomMarks, FocusSource, Paint, ScatterLabelTone, ScatterMark, ScatterProps, ScatterSeries, ScatterX, ScatterY } from 'basalt-ui/charts'`.

## Example

```tsx
<Scatter
  label="Response time against request volume"
  data={routes}
  x={{ value: (d) => d.requests, scale: 'log', title: 'Requests a day' }}
  y={{ value: (d) => d.p95, title: 'p95 ms' }}
  name={(d) => d.route}
  labelled={(d) => d.p95 > 800}
  marks={(plot) => [lineY(plot.data, { x: (d) => d.requests, y: (d) => d.p95 })]}
  selection={{ selected: route, onSelect: setRoute }}
/>
```
