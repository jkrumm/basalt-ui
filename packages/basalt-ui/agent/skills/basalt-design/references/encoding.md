# Encoding

Which form carries which shape of data, and what the marks may say. This is the one form table: every other file points here, and `basalt-ui docs <Name>` prints the doc of a part it names. Chart bodies are in [charts](charts.md), the other parts in [parts](parts.md).

## Name the data first

Write six lines in the page plan before you pick a form:

1. **Row**: what one row is ("one deploy", "one service on one day").
2. **Measures**: each number with its unit, and whether it adds (a count adds across rows and time; a rate, a percentile and a balance do not).
3. **Dimensions**: what rows group or filter by, and how many values each has.
4. **Time step**: the grain of the time column and the window shown, or "no time".
5. **Reference**: what each figure is read against (the period before, a target, a limit, the usual value), or "none in the data".
6. **Relationship**: the row of the table below that the question asks for.

## The form table

| Relationship     | The question                       | Shipped form                                                                                                                                                                                              | It must show                                                                   |
| ---------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Magnitude        | How much; which is bigger          | One figure: `StatCard`. Three or more of equal weight: `StatGroup`. Categories: `Bars`                                                                                                                    | A zero baseline on bars, the base of each figure                               |
| Change over time | How does it move                   | `Lines`; counts per bucket `Bars`; in a cell or tile `Sparkline`; states over time `BandStrip`; one mark per run `MiniBars`; spans `IntervalTrack`                                                        | The bucket and the window; a boundary the question names as a ref line or zone |
| Ranking          | Which first                        | `BarList`; with several attributes a sorted `DataTable`                                                                                                                                                   | One order, which is also the mark order                                        |
| Part-to-whole    | What makes it up                   | A one-row stacked `BarList`; in a tile or cell a `Meter` with `parts`                                                                                                                                     | The whole beside the share. No donut                                           |
| Deviation        | How far from the reference         | One value against a limit or goal: `Meter` with zones or `target`. Against a past figure: the card's delta. Over time: a ref line, zone or `band` series on `Lines`. Signed steps to a total: `Waterfall` | The reference drawn and named                                                  |
| Distribution     | How are the values spread          | `Bars` over bins; two categories crossed `Heatmap`; every point, `CartesianChart` dots with `spread`                                                                                                      | The bins or both scales, and the outlier                                       |
| Correlation      | Do two measures move together      | `CartesianChart` dots, one per item; two series over time as two panes on one x                                                                                                                           | Both measures with units; a right axis only when one frame must hold both      |
| Spatial          | Where                              | No map ships ([gaps](gaps.md))                                                                                                                                                                            | A table by region                                                              |
| Flow             | What blocks what; what moves where | Records that wait: `ChainView`. Stages of configured steps: `FlowCanvas`. Steps with durations: `StepRail`. Quantities: `Waterfall` or a table ([gaps](gaps.md))                                          | The direction, and the stuck or largest step                                   |

A chart answers only when the reader compares or follows a shape: one value or fewer than four points is a figure. More than about seven classes to tell apart is a table.

When the answer is records and not a relationship:

| The records                                              | Form                                                                                                    |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Many with several columns                                | `DataTable`; which items passed or changed state is one mark per item with the table holding the detail |
| One kind, a name, a verdict and a figure, beside a chart | `RowList` with the chart's `focus`; never a mapped `div` with `divide-y` [lint:primitive-bypass]        |
| Events in order                                          | `EventList`                                                                                             |
| Dated events on a grid                                   | `Schedule`                                                                                              |
| Work moving between states                               | `Board`                                                                                                 |
| One record's detail                                      | `PageAside`, `SplitPage`; from a link or row, [which surface](concept.md#which-surface)                 |
| Mail beside a reader                                     | `MailList`, `MailThread`                                                                                |
| A record created in steps                                | `WizardDialog`                                                                                          |

A figure that no row draws climbs [the ladder](ladder.md).

## A series that dims

- A series that must dim on focus is [CartesianChart](node_modules/basalt-ui/docs/cartesian-chart.md) marks: [Lines](node_modules/basalt-ui/docs/lines.md) ignores marks and so cannot dim, while [Bars](node_modules/basalt-ui/docs/bars.md) dims through its own `opacity`.

## Color follows the entity

- An entity that earns a hue keeps it on every chart and card where it appears, whatever its rank; most entities earn none and stay neutral.
- Color is a budget: neutral by default, one accent on one series or mark class per view, one status hue. Two series in the accent is a failed budget, and so are seven family hues on one chart; fold the tail into "Other" and keep the rest neutral. One measure drawn at two grains counts as two classes ([chart-color](chart-color.md)).
- A status is a word or a dot with its tone, so a reader without color still has the verdict. [lint:status-fill-as-text]
- Text takes a text token; a series color is a fill. [lint:color-literal]

## Tooltips enhance

- Every value is reachable without hover: a direct label, a caption under the segments, or a table beside the chart.
- A tooltip shows the same content on keyboard focus as on pointer hover, one tooltip for all series at a point. [type:ChartTooltipConfig]
- Values lead and labels follow: "12.4 K sessions".

## A refetch keeps the frame

- A refetch holds the previous render and says it is old; a skeleton is for the first load, at the final footprint. [type:FrameState]
- A refetch that fails over saved data keeps the data and flags the failure; only an empty cache with a failure shows the error. See [states](states.md).

## Filters

- One left-aligned filter row above what it scopes, the date range first ([FilterSet](node_modules/basalt-ui/docs/filter-set.md)); a filter scopes everything below it. [type:ControlHandle]
- A filter that empties the view offers its own reset in the empty state ([EmptyState](node_modules/basalt-ui/docs/empty-state.md)).

## Numbers

- Compact from 1,000 (`12.9K`, `$4.2M`); ticks compact the same way. Every number carries its unit inline, and a rate or a total carries its period.
- Format through [useFormat](node_modules/basalt-ui/docs/use-format.md) or pass the number to the part, which formats it.

not guarded:

- Prefer one value axis per chart. A series with `axis: 'right'` reads a second scale (`y2`): use it only when the two must share a frame, otherwise draw a second pane or chart.
- Never encode a category in the rank of its color, and never cycle a palette.
- A marker restating the headline value adds nothing; mark the target or the limit.
