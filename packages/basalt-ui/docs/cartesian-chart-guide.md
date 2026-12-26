---
name: CartesianChart guide
use when: 'a CartesianChart needs its series fields, selection, custom marks, axis titles, log x or log y, or a capped y'
never when: 'you only need the props (read cartesian-chart.md)'
instead: [CartesianChart]
peers: []
slots: []
---

# CartesianChart guide

The one cartesian chart. `series` is a union by `mark` (`line`, `bar`, `dot`, `band`, `custom`) and the single source of
color, legend entry and tooltip row. `Lines` and `Bars` are this component with the series narrowed
to lines, or to bars plus line overlays. Source: `src/charts/parts/`. The props, the signature and
the example are in `cartesian-chart.md`.

## Series

Every series carries `key`, `label` and `y: (d) => number | null`, and a `color: { light, dark }` where a reader must tell it from another (left out, a lone series is neutral ink and several take the categorical steps) (`null` is
an absence: a gap, no tooltip row); a `band` carries `low` and `high` in its place. Shared: `format`, `axis`, `note`,
`role`, `legend: false`, `tooltip: false`, `failed`, `getMarker`. `getMarker` puts a dot on each datum it returns a
marker for (`() => ({})` marks every point of a line): `tone` paints it in a status, `r` sizes it, `ring: false` drops
its surface ring and `opacity` fades it.

| mark     | extra fields                                                                                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `line`   | `curve`, `dash`, `area: 'fade' or 'zones'`, `weight: 'quiet' or 'strong'`, `gaps: 'connect'`, `parent`                                      |
| `bar`    | `stack`, `opacity: (d) => number`, `values: true or (v, d) => text`, `valuesAt: 'segment'`, `highlight: (d) => boolean`, `paint`, `colorOf` |
| `dot`    | `r: (d) => number`, `spread`, `paint`                                                                                                       |
| `band`   | `low: (d) => number or null`, `high: (d) => number or null`, `curve` (no `y`)                                                               |
| `custom` | `y`, `swatch: 'line', 'dot' or 'band'`, `dash` (a line swatch drawn dashed), `draw: ({ rows, ink, plot }) => marks`                         |

A `band` fills the range between `low` and `high`: one legend key, one toggle, one tooltip row reading "low to high", and
the y domain holds both edges. A `custom` series is a mark the page draws (a trend, stems, a forecast) that keeps its legend
entry, toggle, color pair and a tooltip row from `y`: `draw` gets the series' rows with a value (it is not called while
the series is hidden) and `ink(d?)`, its color already dimmed for the focus. `lint --stats` records every
custom series. `paint: (d) => Verdict | undefined` gives a dot or a bar a status tone per datum, and the legend
names each state once; `undefined` keeps the series color, the quiet common state. Recipes: `band`, `trend-line`,
`lollipop`, `threshold-recolor`, `forecast-segment`, `end-marker`, `horizon`.

`axes: 'x'` drops the y axis, its grid and the legend (a 72 px tile with a time scale); `axes: 'none'` drops every axis, the grid, the
margin and the legend, so the plot is the box (a 24 px table cell). `y.side: 'right'` stands a chart's one y axis on the
right, `y.ticks` is a count or a list, and a `refLines` entry with `onAxis` writes its value on the y axis in the strong
weight; `labelAt` picks the spot its caption is tried at first. A y zone takes `legend` (its name in the legend) and `edge`
(a rule along its top, bottom or both).

There is no `tone`, no free color and no numeric stroke width: each is a type error. `weight` is the
closed stroke scale.

`values` labels each bar at its end (a stack once, by its total) clear of the rules, the captions and
the other labels, and drops what has no room, highlighted bars last; `true` writes the series `format`.
With `valuesAt: 'segment'` a series of a stack labels its own segment instead: its value inside the
segment, centred, in the ink read against the segment's fill, dropped where the segment is too small
for the text, and an empty text leaves a segment unlabelled. A stack may carry both, `values` on one
series for the total and `values` with `valuesAt: 'segment'` on another. An unstacked bar labels its
end either way.
`highlight` paints the bars that answer in the brand accent, in the tooltip too, without a second
series. `colorOf: (d) => pair | undefined` gives one bar series a hue per category (a distribution
over ordinal rungs), a `{ light, dark }` pair from the series file, in the plot and the tooltip; never
one stacked series per category. A bar of 0 draws no mark and still takes focus.

## Accessibility

- `label` is required and names the chart.
- `summary` is read by assistive technology beside the chart; without it the chart states the first
  series' min, max and last value, or, for a bar series with `colorOf`, each category with a non-zero
  value (up to 12).
- `table` renders a visually hidden data table for up to 200 points and none above.

## Selection

`selection={{ selected, onSelect }}` makes a click and the Enter key on a point propose that datum to
`onSelect`; a click on the blank plot proposes `null` while something is selected. With `focus`,
Enter proposes the focused datum, and `null` on the selected one. The selected datum
is ringed at its own value, so on stacked or normalized `Bars` the ring does not follow the segment.
The server render draws the ring and attaches no handler.

## Range

`range={{ value, onChange }}` lets users mark a stretch of the x axis, and your page decides what that stretch means: a filter, a query or a detail list. The marked stretch keeps its paint while the rest dims, and the chart never zooms.

```tsx
const [hours, setHours] = useState<{ from: Date; to: Date } | null>(null)

<CartesianChart … range={{ value: hours, onChange: setHours }} />
```

- **Value:** `{ from, to }` or `null`, snapped to the data's buckets. On a time or number axis, `to` is the exclusive end of the last step, so hours 22, 23 and 0 give 22:00 to 01:00. The last datum's step is the median gap. A category axis includes both ends. Use `snap(x)` to return a coarser step, such as days over hourly data.
- **Commits:** `onChange` runs once per gesture, on release, so a URL field is written once.
- **Pointer:** Drag to mark, or drag an edge to move it. Click beside the stretch or press Escape to clear. A press under 5 px stays a click for `selection` and `focus`.
- **Keyboard:** With a datum in focus, Shift+arrow marks from it, or widens the stretch it stands in, and Enter commits. Escape drops the draft, then clears. A live region reads "22:00 to 01:00, 3 hours", in UTC like the time axis, or formatted through `x.format`.
- **Touch:** A tap marks one bucket, a second tap marks the stretch between, and a tap inside clears. A moving finger scrolls the page.
- **Panes:** Give `ChartCard` the `range`, and a drag in any pane marks all panes.

## Custom marks

`marks={(plot) => marks}` is a plain function, so the datum is typed from `data` with no type argument
(`lint --stats` records each use). It gets
`plot.data`, `plot.rows(key)` (datums of a visible series), `plot.visible`, `plot.plotWidth` and
`plot.plotHeight` (the plot area in px), `plot.x(value)` and `plot.y(value, axis?)` (a value's px
from the plot's top-left on the axis' own scale: time, log or a band key's centre; `x` is `null` off
the scale) and `plot.focused` (the datum `focus` holds, else `null`: dim the rest against it), and
returns engine marks. The common constructors (`lineY`, `areaY`, `dot`, `link`, `rect`, `text`) come
from `basalt-ui/charts`, any other from its allowed `@tanstack/charts/*` subpath. They draw after the series' own.

A word on one mark (the slowest, the spike, last night) is an engine `text` mark
(`import { text } from 'basalt-ui/charts'`), placed by [`chartLabels`](chart-labels.md) in plot pixels so it clears the dots and the
other labels. Draw each placed label at its datum with the placed `dx`/`dy`:

```tsx
marks={(plot) => {
  const r = BASALT.dotR + 1
  const dots = plot.rows('d').flatMap((s) => {
    const px = plot.x(s.perWeek)
    return px === null ? [] : [{ left: px - r, top: plot.y(s.openPct) - r, width: 2 * r, height: 2 * r }]
  })
  const { placed } = chartLabels.place(
    worst.map((s) => ({ key: s.id, text: s.name, x: plot.x(s.perWeek) ?? 0, y: plot.y(s.openPct) })),
    { width: plot.plotWidth, height: plot.plotHeight },
    // The gap clears the anchor's own dot, which is one of the obstacles.
    { obstacles: dots, gap: BASALT.dotR + 3 },
  )
  return [
    text(placed, {
      x: (l) => byId.get(l.key)!.perWeek,
      y: (l) => byId.get(l.key)!.openPct,
      text: (l) => l.text,
      dx: (l) => l.dx,
      dy: (l) => l.dy,
      anchor: (l) => l.textAnchor,
    }),
  ]
}}
```

A label with no clear spot is dropped; name it in `summary`. A kind such as `Bars` takes no custom
mark, so a chart that needs the word is `CartesianChart` with that mark.

## Zones

A `zones` entry is a y band (`{ from, to, fill, axis?: 'left' | 'right' }`), or with `axis: 'x'` an
x range: `from` and `to` are numbers (a log x too), `Date`s or band keys (both bands covered whole),
`y: { from, to }` bounds it on the left axis and `label` is a muted caption at its top-start corner,
beside the zone when it does not fit inside, dropped when no spot stays in the plot. A bound the
scale cannot place (at or under 0 on a log x, an unknown key) reaches the plot's edge.

```tsx
zones={[{ axis: 'x', from: MIN_PER_WEEK, to: weekEnd, y: { from: 0, to: MAX_OPEN_PCT }, fill: alpha(BASALT.brand, 0.1), label: 'Mute' }]}
```

## Axis titles, log x and y, vertical rules

`x.title` and `y.title` name an axis with its unit. `x.scale: 'log'` puts a numeric x on decades; a
row with x <= 0 is not drawn. A `refLines` entry with `axis: 'x'` is a full-height rule at a band
key, number or Date; on a band axis `at: 'start' | 'end'` puts it on the band's edge, mid-gap between
two bars (default `centre`). A `mark: 'dot'` series legends as a dot. Dots that coincide or touch
(equal peaks, a heap of near-zero values) take `spread: 'x'` or `'y'` on the series: each moves the least
distance along that axis to a free spot, the same data always draws the same layout, and the tooltip
and readout keep the true value. Name the axis that can take a few pixels without a misread: a
whole-number count, or the wider of two spans. Focus and readout: `use-chart-focus.md`.

`x.ticks` as a number is the most labels: on a band axis they sit at an even stride that keeps the
first and the last band (`ticks: 3` over five stages at 390 px); as a list it labels exactly those
keys. Overlapping labels still thin. `y.format` writes the y tick labels (`2,5`); a series' `format`
still writes its tooltip value. `x.format` writes the hover readout, the tooltip title and the x
ticks; `x.tickFormat` takes the ticks alone, so the axis reads `Nov 12` while the readout names
`Wed, Nov 12, 14:00`.

## Capping an outlier

`y.domain` as `[min, max]`, `{ floor, ceil, pad }` (the domain always reaches `floor` down and
`ceil` up) or `(extent) => extent`. The extent is what the plot draws: on stacked bars the stack totals',
so `([lo, hi]) => [lo, Math.min(hi, 120)]` caps a stack and leaves a chart under the cap alone. A domain narrower than the data, a tuple or a capping function
(`([lo, hi]) => [lo, Math.min(hi, 80)]`), draws each datum past it on the plot's edge with a caret in
its series color and the true value beside the caret (right of it, else left, dropped when neither
has room); the tooltip and the focus readout read it too. A stack of two or more
bar series with a page-set domain stops at the plot's edge under one caret per x, and the label beside
the caret is the true stack total in the value ink (no segment's color); a segment labelled with
`valuesAt: 'segment'` keeps its own true value inside the part that is drawn; a `normalized` stack
never clamps.

## A log y

`y: { scale: 'log' }` puts the left axis on decades, on `CartesianChart` and `Lines`, and per chart, so a
pane of a `ChartCard` takes its own. Ticks sit on 1, 2 and 5 times a power of ten (the densest set that
fits, else the decades, thinned) and go through `y.format`; the auto domain pads the data's extent
by 10 % at both ends, and a `{ floor, ceil, pad }` domain pads in decades. Zones, reference lines,
the cursor, the focus readout, the tooltip and `plot.y` all work in data values. A value of zero or
below has no place: a dev build throws an error naming the series and the value, a production build
skips the point; a left-axis rule at or below zero is not drawn, and a zone bound at or below zero
reaches the plot's edge, as `-Infinity` does. A `y.domain` (a tuple or a function's answer) with a
bound at or below zero is ignored with a dev warning. A bar, an `area: 'fade'` and a stack stand on zero, so
they do not take it: `Bars` does not type `scale`, and `CartesianChart` and `Lines` throw a named error in
a dev build and draw linear in production. A right-axis series and its rules stay linear. Plot `log10(v)` yourself
and ticks land on `63.1K`; the scale does it right.

## Dense data

A chart decides how much it draws before it decides how to paint it. Measured on the perf lane
(`BASALT_PERF=1`, `tests/quality/frames/chart-frames.test.ts`: headless Chrome, a 1200 x 360 chart, a
40-step pointer sweep; one frame is about 16 ms, so a hover of 16 to 20 ms is one frame):

| Marks  | Dots, SVG: mount / hover p50 | Dots, canvas | Bars, SVG   | Bars, canvas | Line (envelope) |
| ------ | ---------------------------- | ------------ | ----------- | ------------ | --------------- |
| 1,000  | 133 ms / 17 ms               | 147 / 17     | 114 / 17    | 165 / 16     | 64 / 17         |
| 5,000  | 454 / 28                     | 450 / 16     | 299 / 36    | 385 / 20     | 96 / 17         |
| 50,000 | 4,540 / 415                  | 5,614 / 56   | 3,234 / 536 | 3,970 / 283  | 199 / 16        |

- **A line reduces itself.** Past 4 points per pixel of the chart's width it draws each pixel column's
  first, last, lowest and highest point (and the focused one): the silhouette and every extreme stay, the
  path stops growing, and the tooltip ends in a note saying so (`charts.reduced`). Hover lands on a drawn point.
- **Dots, bars and custom-series marks move to a canvas past 2,000** (`renderer: 'auto'`, the default):
  SVG holds one frame at 1,000 and needs two at 5,000, while the canvas costs a little more to mount at
  1,000. `renderer: 'svg'` or `'canvas'` forces a path. Axes, labels, the focused mark, the cursor,
  linked focus, the keyboard and the tooltip are the same on both; the painter loads on first use, so
  the server and the first frame draw SVG.
- **Past about 20,000 dots, bin them** (a `Heatmap` of counts, or bins the page computes): the canvas
  removes the DOM, not the scene, so 50,000 dots still take seconds to mount and three frames to hover.
  Past 5,000 bars, aggregate the categories. The page owns that choice; the kit does not bin for it.
- **A canvas, WebGL or map renderer of the page's own** reads its colors from `useResolvedTokens()`
  (`basalt-ui`), which re-renders on a scheme or accent switch.

## Not yet applied

A bar series' `stack` key is in the type and not read: every bar of a chart stacks by the chart's `layout`.
