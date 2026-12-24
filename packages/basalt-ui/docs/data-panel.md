---
name: DataPanel
use when: 'a page needs the card frame around a table, a row list or a board, with a header, controls and a legend'
never when: 'the body is a chart (use a chart card) or a single figure (use a stat card or a stat cell)'
instead: [ChartCard, StatCard, StatCell]
subpath: basalt-ui/cards
peers: []
slots: [card-phase, chart-readout, data-panel, data-panel-chart, data-panel-pane, data-panel-rows, data-panel-toolbar]
---

# DataPanel

The frame for a body that is not a chart: the same header and phase handling as the other cards,
around a table, a list or a board. A `DataTable` body runs to the panel's side edges with `bodyInset="none"`. The body is one box slot at the height the required `bodySize`
declares, so a loading, empty or error panel is as tall as a ready one unless a table's message needs more room; in a grid row the panel
takes the row's height and the box grows past that floor, so the cards of a row end level and a
table shows the whole rows the taller box holds; a body shorter than the box (fewer rows than it
holds) takes the height of its rows, and in a stretched grid row it fills the box, its rows sharing the extra height,
so no band is left under its last row (a body that is no table keeps its own height and the extra sits below it). The body is called in `ready` and `stale`; in `empty` and `error` it is called too, so a table in it
keeps its column header row and draws the arm under it (a body that draws no table stays hidden
there and the panel draws its own arm). A `rows` count is table rows at the table's row height
(`--basalt-row-h`, the head row included), so the box is `rows` x that height: declare N data rows
as `rows: N + 1`, and the desktop box holds the head row and all N with no blank row; a table with
fewer rows than that takes the height of its rows once measured (the desktop box keeps the declared
height until then), so no blank row is left under the last, or the whole stretched box when a grid row grew the panel; a table
with more rows than the box shows whole rows, cut after the last that fits. A table with its own pager is
never cut: the box shows its whole page and ends under the pager, so `bodySize` does not bound it (a page
size of 50 is 50 rows tall, and a Load more table grows with each batch). A table with a footer row is not
cut either: the box shows every row and ends under the footer (a long `height="fill"` table keeps the
declared box and scrolls). Where the table folds to phone
cards the rows are taller than a table row (66 px, 74 px with a Details door), so the box is as tall as
the N data rows and a shorter list ends at its last row: every row is whole at 390 px. A loading
frame has no cards to measure: until a list has been measured it gives each data row one row (74 px, or `bodySize.cardHeight`),
then the height it had; the panel never runs the body in loading, so it cannot see that a table is `phone: 'columns'`: such a
table keeps its rows at 390 px, and its caller passes `bodySize.cardHeight` as that row (33 at the default density), or the
loading frame runs one 74 px row per row. A table body with `height="fill"`
takes the box's height and scrolls inside it, so a key step or a pin brings its joined row into view; a
hover only highlights it. The box clips with `overflow: clip`, never `hidden`, so a table head that sticks to the page keeps sticking.
Context menu: with a `menu`, a right click, a long press or Shift+F10 on the card lists it.
Type scale: three text sizes, 12 px (`text-xs`: a strip label, a tile note, the legend, a footer label), 13 px
(`text-sm`: the body, the table, a tab, a pane title) and 15 px (`text-md`: the title and a footer value), and one
figure size, 18 px (`text-lg`: a strip stat, a tile count). A pane's chart text is the chart's own scale. The
toolbar's and the pager's controls keep the control radius (8 px) on the 10 px inset: a control is held to the
radius scale, never stepped against the surface it sits on (rubric Craft 1). `shot detect` holds a frame to three
text sizes and two figure sizes (rubric Craft 2).
Chart over the body: `chart` puts a short chart (72 px by default) at the top of the body column, in the panel's phase and
outside the body box, so the panel is the chart's height plus the body's and a bare table body still sizes itself with no
`bodySize` arithmetic for the chart. `footerEnterDelay` makes the footer arrive on the rows' clock (ms after the data shows).
Floor and strip: the body box is never shorter than 96 px (`MIN_BODY`, the height the empty and error arms are laid out for), so a card
whose body is one line of names is no DataPanel: build it from `Card` (`flush`), `CardBand` and `Inset`. A
`strip` takes one row of cells from the `regular` container class up and two columns below it, so in a card
narrower than that (350 px) three stats wrap as two and one: give a narrow card an even count, or none.

## Signature

```ts
DataPanel(props: DataPanelProps): ReactElement
  title: string
  subtitle?: FrameFacts  // A context line under the title: a string, or facts joined by the separator dot
  icon?: IconComponent
  info?: string | readonly InfoEntry[]  // The definition behind the glyph: a string, or one paragraph per entry (a definition, its parts, its context); an entry may end with a link
  headingLevel?: 2 | 3 | 4  // The title is a heading of this level: `3` by default; a card under a section titled `h2` keeps `3`, one under an `h3` takes `4`
  badge?: FrameBadge  // The chip beside the title
  phase?: Phase | QueryStateLike
  empty?: Empty | null
  controls?: HeadControls  // One or two controls; a third does not compile
  actions?: HeadActions  // One to three header buttons, toggles or a check menu; a fourth does not compile
  toolbar?: ControlsSlot<"widget">  // The filters row inside the inset, under the tabs and the strip; uncapped
  tiles?: FrameTiles  // Counted tiles at the very top of the inset, each an option of an enum or multi filter (`frameTiles`)
  tabs?: FrameTabs  // Counted tabs under the tiles, bound to an enum handle (`frameTabs`)
  strip?: FrameStrip  // A stat strip inside the inset, under the tabs
  pane?: FramePane  // A chart pane beside the body from the wide class, under it below; it shares the panel's phase
  chart?: { label: string; height?: number | undefined; chart: BoxSlot; }  // A short chart over the body, in the panel's own phase: a box of `height` px (default 72) at the top of the body column, with no title of its own
  footer?: FrameFooter  // Two facts, or a status line with one fact at its end
  footerEnterDelay?: number  // When the footer arrives, in ms after the panel shows its data (the rows' `enterDelay` clock): absent, it is there at once
  legendAt?: "head" | "foot"  // Where the legend sits: under the head (`head`, default) or in the footer (`foot`)
  menu?: CardMenu
  contextMenu?: boolean  // Whether a right click, a long press or Shift+F10 on the card opens its menu at the pointer
  legend?: readonly LegendEntry[]
  bodySize: { rows: number; cardHeight?: number | undefined; } | { height: number; }  // Required: the loading card draws its final shape
  body: BoxSlot  // Tables, lists and boards
  bodyInset?: "none" | "default"  // `'none'` runs the body to the panel's side edges, for a body that is a `DataTable`: rows and hairlines meet the edges as the strip does, the edge cells' text lines up under the title, and the table counts the reclaimed width when it picks its columns; default 'default'
```

`CardMenu`, `DataPanelProps`, `Empty`, `FrameBadge`, `FrameFacts`, `FrameFooter`, `FramePane`, `FrameStrip`, `FrameTabs`, `FrameTiles`, `HeadActions`, `HeadControls`, `InfoEntry`, `LegendEntry`, `Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { CardMenu, DataPanelProps, Empty, FrameBadge, FrameFacts, FrameFooter, FramePane, FrameStrip, FrameTabs, FrameTiles, HeadActions, HeadControls, InfoEntry, LegendEntry, Phase, QueryStateLike } from 'basalt-ui/cards'`.

`ControlsSlot` import from `basalt-ui/controls`: `import type { ControlsSlot } from 'basalt-ui/controls'`.

`BoxSlot`, `IconComponent` import from `basalt-ui`: `import type { BoxSlot, IconComponent } from 'basalt-ui'`.

## Example

```tsx
<DataPanel
  title="Open pull requests"
  subtitle="by age"
  phase={query}
  empty={{ cause: 'Nothing open' }}
  bodySize={{ rows: 6 }}
  body={(box) => <PullTable rows={rows} height={box.height} />}
/>
```
