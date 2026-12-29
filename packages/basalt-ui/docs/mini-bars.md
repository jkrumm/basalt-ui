---
name: MiniBars
use when: 'a card, a table row or a strip shows a state or a count per item: runs, hosts, days; rows of counts under a chart''s hours'
never when: 'the items need axes, a legend or more than two series (use a bar chart), or one share of a limit (use Meter)'
instead: [Sparkline, Bars]
subpath: basalt-ui/charts
peers: []
slots: [spark-bar, spark-caret, spark-stack, time-bars]
---

# MiniBars

A row of small marks, one per item, with the state of each: `bars` from a zero baseline, `ticks`, one per
item, whose height ranks its state (a fleet by state) or `capsules` whose height is the value (each run's duration; an
item with a tone and no value is a dot). A counted zero is a 2 px baseline mark in a firmer ink, so it
never reads as a dropped run (a gap, `null`, draws nothing). A `tone` on a point is closed to the tone set: `neutral`
and the `common` one (default `good`) are drawn quiet, every other tone at full strength, so the
exception stands out of the texture. Untoned bars are dim ink with the `highlight` item (default
the last) lit; the lit bar is drawn in the foreground ink, and a host may set `--basalt-spark-now` to recolor it. No
`color`. A point's `stack` puts a second series on its `value` (`bars` only): the value in firm
ink from the baseline, the stack faint on it, both in the readout ("5 + 2") and neither lit at
rest; name the two in `sentence`. `max` sets the top of the scale, so the strips of a list compare.
`sentence` says what the strip shows and is its name; the marks are hidden from it.
Past 120 `bars` each bar stands for a run of items (the `highlight` one first, then an exception
one), so a count belongs in the sentence; `ticks` and `capsules` draw every item. A tick tells its
state by height as well as hue: `neutral` is the shortest, the common tone next, `bad` the full strip.
A `bad` capsule is broken near its top, a head over a gap, since its height is its value.
With `axisLabels` the arrow keys and a pointer walk the items into the middle label; with a
`focus` (`useChartFocus` over the same items) they walk the page's one focus, and the page reads
`focus.readout`. A `StatCard` or a `StatCell` chart slot draws it as it is.
With `x` each bar stands at its point's `at` on a time axis, `x.step` wide: give it the chart's
`y.gutter`, `y.gutterEnd` and `cursor`, and rows of strips stand on the chart's hours with its
line running through them.

## Signature

```ts
MiniBars(props: MiniBarsProps & MiniBarsTimeProps): ReactElement
  format?: (v: number) => string
  summary?: string
  height: number | "fill"
  tooltip?: false  // `false` leaves out the tooltip a hover or a key step shows: the point's name over its value, as the chart kinds' tooltip does
  focus?: ListFocus<unknown>  // The one focus seam (`useChartFocus`) over the points: arrow keys and a pointer walk them and the page reads `focus.readout`
  width?: number
  cap?: number  // The highest value the plot scales to: a point above it is drawn on the top edge with the off-scale caret, so one outlier does not flatten the rest
  axisLabels?: readonly [string, string, string]  // The label row (start, middle, end)
  sentence: string  // What the mark shows, in one sentence ("ROAS 4.3x against a 2.5x target")
  points: readonly MiniBarPoint[]
  form?: "ticks" | "bars" | "capsules"  // `bars` (default) from a zero baseline; `ticks`, one per item, whose height ranks its state (a fleet by state); `capsules` whose height is the value (each run's duration), an item without one a dot
  common?: Tone  // The tone drawn quiet, with `neutral`; every other tone is full
  max?: number  // The value at the top of the strip, in `bars` and `capsules`: several strips given one `max` share a scale
  highlight?: number | "last"  // The lit item, at full strength
  enterDelay?: ((point: MiniBarPoint, index: number) => number | undefined)  // When each item arrives, in ms after the strip mounts: an item fades in and rises 4 px at the delay you return for its point and its place in `points` (a bar that stands for a run of pooled items takes the delay of the item it shows)
  x?: { domain: readonly [Date, Date]; step: number; }
  y?: Pick<YConfig, "gutter" | "gutterEnd">  // The room left and right of the bars, px: the numbers the chart above takes in `y`
  cursor?: string  // With `x`: the shared cursor group
```

`Tone` import from `basalt-ui/cards`: `import type { Tone } from 'basalt-ui/cards'`.

`MiniBarPoint`, `MiniBarsProps`, `MiniBarsTimeProps`, `YConfig` import from `basalt-ui/charts`: `import type { MiniBarPoint, MiniBarsProps, MiniBarsTimeProps, YConfig } from 'basalt-ui/charts'`.

## Example

```tsx
<MiniBars points={perDay} height={72} axisLabels={['Mon', 'Today', 'Sun']} sentence="Shipped 41 this week, most on Friday" />
<MiniBars
  points={week.map((d) => ({ value: d.planned, stack: d.upkeep, label: d.day }))}
  max={busiestDay}
  height={20}
  width={48}
  sentence="12 shipped in 7 days: 9 planned, 3 upkeep"
/>
<MiniBars
  points={hours.map((h) => ({ value: h.shipped, at: h.from }))}
  x={{ domain: [from, now], step: 3_600_000 }}
  y={{ gutter: 120, gutterEnd: 80 }}
  cursor="clock"
  max={busiestHour}
  height={32}
  sentence="Argo, shipped by hour"
/>
<MiniBars
  form="capsules"
  points={runs.map((r) => ({ value: r.seconds, tone: r.tone, label: r.at, text: r.outcome }))}
  height={24}
  sentence="Last 20 runs: 18 succeeded, 2 failed"
/>
```
