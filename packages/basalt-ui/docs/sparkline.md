---
name: Sparkline
use when: 'a card, a table row or a strip shows the trend of one metric in a small box'
never when: 'the reader needs axes, a legend or several series (use a line chart)'
instead: [Lines, StatCard, MiniBars]
subpath: basalt-ui/charts
peers: []
slots: [spark-band, spark-breach, spark-breach-run, spark-caret, spark-compare, spark-guide, spark-guide-y, spark-line, spark-now, spark-reference, spark-span, spark-threshold, spark-threshold-label]
---

# Sparkline

A quiet inline trend: a neutral line, or an area that fades to nothing, with the now dot on the
last point. Hand SVG, no engine. A hover (or the keys, with `axisLabels`) shows the point's name over its
value in a tooltip, as the chart kinds do; `tooltip={false}` leaves it out. Without `axisLabels` it is an image with a name and
no tab stop; with them it is a chart host: the arrow keys, Home and End (or a pointer) move a readout
of the point's x and y (`18 · W41`: its `label`, else its day, else its place, `#8`) into the label
row's middle slot, a polite live region reads each step, the line dims round the point and a guide
crosses it to both edges. `cap` holds an outlier on the top edge under an
off-scale caret. `compare` draws a second series in muted ink on the same scale; `threshold` draws a
dashed rule, names it where the plot is 40 px or taller, draws a run of breaching samples as that stretch of the line in the rule's tone and dots a breach between two that are not, and its summary says how long the series was past it. With a `focus`
(`useChartFocus` over the same items) the points walk the page's one focus, and a held run (a table row that stands for several points) is a band over them. `tone` paints the line, its area and the now dot in a status tone (default `neutral`, the muted ink);
a host may still set `--basalt-spark-now` to recolor the dot. `sentence` says what the line shows and is its name; the drawing is hidden
from it.

## Signature

```ts
Sparkline(props: SparklineProps): ReactElement
  points: readonly SparkPoint[]
  height: number | "fill"
  width?: number
  form?: "line" | "area"
  tone?: Tone  // The line, its area and the now dot in a status tone; `neutral` (default) is the muted ink
  reference?: number | "mean" | { min: number; max: number; }  // A value, the `'mean'`, or a target range: two dashed lines with a faint band between
  compare?: readonly SparkPoint[]  // A second series in muted ink on the same scale, point for point (the period before)
  threshold?: SparkThreshold
  focus?: ListFocus<unknown>  // The one focus seam (`useChartFocus`) over the points: arrow keys and a pointer walk them and the page reads `focus.readout`
  cap?: number  // The highest value the plot scales to: a point above it is drawn on the top edge with the off-scale caret, so one outlier does not flatten the rest
  axisLabels?: readonly [string, string, string]  // The label row (start, middle, end)
  tooltip?: false  // `false` leaves out the tooltip a hover or a key step shows: the point's name over its value, as the chart kinds' tooltip does
  format?: (v: number) => string
  summary?: string
  sentence: string  // What the mark shows, in one sentence ("ROAS 4.3x against a 2.5x target")
```

`Tone` import from `basalt-ui/cards`: `import type { Tone } from 'basalt-ui/cards'`.

`SparklineProps`, `SparkPoint`, `SparkThreshold` import from `basalt-ui/charts`: `import type { SparklineProps, SparkPoint, SparkThreshold } from 'basalt-ui/charts'`.

## Example

```tsx
<Sparkline points={perDay} height={72} axisLabels={['Mon', 'Today', 'Sun']} sentence="Shipped per day, 41 this week" />
<Sparkline
  points={hours}
  compare={yesterday}
  threshold={{ value: 99.5, label: 'SLO 99.5%', breach: 'below' }}
  height={56}
  sentence="Success rate against the 99.5% objective, below it in 7 of 24 hours"
/>
<Sparkline
  points={weeks.map((w) => ({ value: w.hours, label: w.name }))}
  cap={12}
  height={56}
  axisLabels={['W41', 'Time in queue', 'W52']}
  sentence="Time in queue per week"
/>
```
