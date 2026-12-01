# The ladder

What to do when no part seems to fit. Take the steps in order and stop at the first that draws the thing. No step lowers a guard: every lint id runs on code in a seam or a hand-built frame, among them `primitive-bypass` (a raw control, an inline position, a mark drawn out of `div`s), `color-literal`, `tw-off-law`, `raw-scroll`, `viewport-keyed`, `status-fill-as-text` and `motion-literal`.

"Budget" below means what caps a step. A seam has no ceiling: each use is one line of `.basalt/record.txt` that review reads. `basalt-ui lint --stats` writes the file; commit it.

## 1. A shipped part

Find it first: `basalt-ui parts --json` lists every part with when to use it, when not, what to take instead and its import; `basalt-ui docs <Name>` prints one part's doc. A shape over data starts at the [form table](encoding.md).

A part fits only when it shows every fact the thing carries, with its tone, sign and unit. One that draws the value and drops one of those (a change that loses its good or bad tone, a second figure demoted to a muted line, a mark with no place beside its figure) does not fit: take step 2 and keep the fact.

- Guard: every lint id and the part's types.
- Counted: nothing.
- Budget: the type caps (a card head holds three actions and two controls, a footer two facts or one status line).

## 2. A typed seam

The part stays and your code draws one slot of it.

| The need                                                             | The seam                                                                                                                                                                                                         | Record line                     |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| A table value no column kind draws                                   | the cell seam, `c.cell`: `value`, `text`, `render`                                                                                                                                                               | `cell`                          |
| A mark on a chart the series kinds lack (a trend, stems, a forecast) | a `mark: 'custom'` series with `draw`, or [CartesianChart](node_modules/basalt-ui/docs/cartesian-chart.md) `marks`                                                                                               | `custom-series`, `custom-marks` |
| A control the built-in forms lack, used twice or once                | `defineControlKind`, or `filterSlot.custom` once                                                                                                                                                                 | `control-kind`, `filter-slot`   |
| A form control of your own                                           | `createAppForm({ controls })`                                                                                                                                                                                    | `form-control`                  |
| Your own content in a shipped frame                                  | the [DataPanel](node_modules/basalt-ui/docs/data-panel.md) body or pane, the [ChartCard](node_modules/basalt-ui/docs/chart-card.md) chart or panes, a [StatCard](node_modules/basalt-ui/docs/stat-card.md) chart | `frame-body`, `frame-region`    |
| A URL value basalt has no codec for                                  | `field.composite(codec)`                                                                                                                                                                                         | `custom-field`                  |
| An entry the shell lacks, or a tree row's own glyph                  | `{ kind: 'custom', render }`, [Tree](node_modules/basalt-ui/docs/tree.md) `icon`, `badge`, `trailing`                                                                                                            | `shell-custom`, `tree-row`      |

Inside a seam, a bar, a ring, a tick strip or a line is a mark part: [Meter](node_modules/basalt-ui/docs/meter.md) (`basalt-ui/ui/meter`), [Sparkline](node_modules/basalt-ui/docs/sparkline.md), [MiniBars](node_modules/basalt-ui/docs/mini-bars.md). Each takes a required `sentence`, its accessible name, so a mark without one does not compile; `c.spark` does too. The mark parts are shipped parts, so they count nothing. The recipes [dashboard-cells](node_modules/basalt-ui/docs/recipes/dashboard-cells.md), [seam-bar](node_modules/basalt-ui/docs/recipes/seam-bar.md) and [seam-track](node_modules/basalt-ui/docs/recipes/seam-track.md) compile.

- Guard: every lint id, inside the seam too.
- Counted: one record line per use.
- Budget: no ceiling. Use a seam only where no shipped part fits.

## 3. A frame built from the card parts

No shipped frame has the layout: build one from the exported parts, [Card](node_modules/basalt-ui/docs/card.md) with `Inset`, `CardBand` and `CardPhase` (`basalt-ui/ui/card`), then [CardTabs](node_modules/basalt-ui/docs/card-tabs.md), [CardStrip](node_modules/basalt-ui/docs/card-strip.md), [CardFigure](node_modules/basalt-ui/docs/card-figure.md) and [CardFooter](node_modules/basalt-ui/docs/card-footer.md) (`basalt-ui/cards`). The recipe [card-regions](node_modules/basalt-ui/docs/recipes/card-regions.md) shows both a shipped frame's regions and a hand-built one.

- Guard: every lint id. `CardPhase` gives the frame its loading, empty, error and stale states; a hand-built frame without it is a defect.
- Counted: one `hand-frame` record line per `CardBand`.
- Budget: the caps the band and footer types hold, the same as on a shipped card.

## 4. A report that names what you built instead

Only where none of the three draws it. Build the closest honest thing (a table of the same records, a list, a figure with its base) and tell the person what could not be drawn, what stands in its place and why. A [known gap](gaps.md) already names its fallback. Never draw a look-alike out of raw boxes.

- Guard: what you built in its place passes every lint id.
- Counted: its seams, if any, as above.
- Budget: none.

A defect in basalt-ui (a documented export that is missing, a rule that refuses a legitimate shape) also gets an issue drafted for the package's tracker (`bugs.url` in `node_modules/basalt-ui/package.json`) with the smallest reproduction; the person decides whether to file it. Never patch it locally: no edit under `node_modules`, no local copy of a part, no waiver standing in for the fix.

## Defects on the ladder

- A seam where a shipped kind fits: a `c.cell` that draws a share is a `c.meter`, a custom series that draws plain bars is a `bar` series.
- An own cell without its words and order: `text` is required by the type, and `sort: false` on a value a reader compares is the same defect.
- A mark without its sentence: it does not compile; a sentence that names the chart type and no finding is the defect that does.
- A [Card](node_modules/basalt-ui/docs/card.md) inside a [Card](node_modules/basalt-ui/docs/card.md). The second surface is [Inset](node_modules/basalt-ui/docs/card.md).
