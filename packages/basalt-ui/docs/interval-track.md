---
name: IntervalTrack
use when: 'spans or dated points sit on rows over time: a calendar week by the hour, the steps of a run, outages by day, shifts by person, items that wait for a date (no `getEnd`, no value)'
never when: 'the spans are one gap-free row of states (use BandStrip), a value is the answer (use Bars or Lines), or tasks depend on each other (a dependency view)'
instead: [Schedule, EventList]
subpath: basalt-ui/charts
peers: []
slots: []
---

# IntervalTrack

Rows of spans and point events on one shared x axis, with labels the kit places or drops.

## Signature

```ts
IntervalTrack<T, X extends IntervalX = IntervalX, K extends string = string>(props: IntervalTrackProps<T, X, K>): ReactElement
  className?: string  // Appended to the root element's own class — never replaces it
  style?: CSSProperties  // Merged onto the root element's own inline style, if it has one
  label: string
  data: readonly T[]
  getRow: (d: T) => string  // The row a datum sits on (a day, a step, a host)
  rows?: readonly string[]  // Explicit row order, top to bottom
  formatRow?: ((row: string) => string)  // A row's axis label
  getStart: (d: T) => X
  getEnd?: ((d: T) => X | null)  // The span's end; `null` or omitted draws a point event at the start, on an `open` series a span to the axis' end
  series: readonly IntervalSeries<K>[]
  getSeries: (d: T) => K
  getLabel?: ((d: T) => string | null)  // A span's label, placed by the lane pass; `null` for none
  getPriority?: ((d: T) => number)  // Which label wins room first
  rowExtent?: ((row: string) => readonly [X, X] | null)  // A row's own extent (working hours), drawn as a quiet band behind its spans
  xDomain?: readonly [X, X]  // `[min, max]` of the x axis
  formatX?: ((x: X) => string)  // Tick and tooltip text for an x value
  xTicks?: number | readonly X[]  // A tick count, or the exact tick values
  xTitle?: string  // The x axis name with its unit
  y?: Pick<YConfig, "gutter" | "gutterEnd">  // The left and right margins in px, locked: the numbers a chart above takes in `y`, so both plots stand on one pixel column
  cursor?: string  // The shared cursor group, with `xDomain`: the group's line runs through the track, and the pointer over the track writes it
  xStep?: number  // With `cursor`: the width of one column of the axis (ms on a time axis)
  legend?: false  // `false` hides the legend
  getMark?: ((d: T) => "warn" | "bad" | null)  // A ring round a span in a status tone (a run that was for nothing): `warn`, `bad` or none
  selection?: ChartSelection<T>  // A click and Enter propose the span under the pointer or focus, a click on blank ground `null`; the selected span takes a ring in the brand color
  rowEnd?: ((row: string) => string)  // A figure at the end of each row (a sum), right aligned with tabular figures
  tooltip?: false | { rows?: ((d: T) => readonly Omit<ChartTooltipRow, "status">[]) | undefined; }  // Rows after the span row (a status, an owner)
  focus?: FocusSource<T>  // `useChartFocus(data, …)`: pointing at a span or stepping with the arrow keys focuses it, it takes a ring (a lane span also lifts one tone) while every other span keeps its paint, and `focus.readout` drives a card fact
  height?: number | "fill" | ResponsiveChartHeight  // A fixed height, or `'fill'` (a `ChartCard` box) to take the parent's
  phase?: Phase | QueryStateLike  // The load state, as on every data part: a `Phase` or a query result
  empty?: Empty | null  // The measured-empty state once the query settled; `cause` is the line the tile prints
```

`Empty`, `Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Empty, Phase, QueryStateLike } from 'basalt-ui/cards'`.

`ChartSelection`, `FocusSource`, `IntervalSeries`, `IntervalTrackProps`, `IntervalX`, `YConfig` import from `basalt-ui/charts`: `import type { ChartSelection, FocusSource, IntervalSeries, IntervalTrackProps, IntervalX, YConfig } from 'basalt-ui/charts'`.
