---
name: ChartCard
use when: 'a metric needs a chart with a title, a headline figure, controls or a footer around it'
never when: 'the content is a table, a list or a board (use a data panel) or a lone figure (use a stat card)'
instead: [DataPanel, StatCard]
subpath: basalt-ui/charts
peers: []
slots: [card, chart-box, chart-card, chart-expand, chart-expand-dialog, chart-legend, chart-offline, chart-side, chart-side-figure, chart-target, inset]
---

# ChartCard

The frame every chart sits in: a header (icon, title, definition glyph, subtitle, controls, menu),
an inset holding the headline figure with its delta, period and verdict over the chart box, and an
optional footer of at most two facts. It owns the box and the phase: `chart` is a box slot called
only in `ready` and `stale`, in a clipping box the card sizes (its `height`, grown to a stretched
grid row), so a taller chart cannot move the card and a loading, empty or error card is as tall as
a ready one. With `phase="loading"` and no `chart` it is
a Suspense fallback that draws the same rows. A kind draws its own legend, in the server HTML; marks
a page draws through the seam take theirs from `legend`, a row between the figure and the box that
is drawn in every phase, so loading does not move the box.
Context menu: with a `menu`, a right click, a long press or Shift+F10 on the card lists it. Marks
have no menu of their own.
Type scale: three text sizes, 12 px (`text-xs`: the readout, the legend, the unit, a strip label, a footer
label), 13 px (`text-sm`: the figure label, a tab, a phase line) and 15 px (`text-md`: the title and a footer
value), and two figure sizes, 30 px (`text-display`: the figure; 18 px below `regular` for a long one) and 18 px
(`text-lg`: a strip stat). Ticks and labels in the plot are the chart's own scale. `shot detect` holds a frame
to three text sizes and two figure sizes (rubric Craft 2).

## Signature

```ts
ChartCard(props: ChartCardProps): ReactElement
  // either title + chart, title + panes or phase
  empty?: Empty | null
  phase?: Phase | QueryStateLike  // A `Phase` or the query itself
  figure?: FrameFigure
  legend?: readonly LegendEntry[]  // The legend row for marks the page draws through the seam, drawn in every phase
  legendAt?: "head" | "foot"  // Where the legend sits: under the figure (`head`, default) or in the footer (`foot`)
  footer?: FrameFooter  // Two facts, or a status line with one fact at its end
  controls?: HeadControls  // One or two controls; a third does not compile
  actions?: HeadActions  // One to three header buttons, toggles or a check menu; a fourth does not compile
  menu?: CardMenu
  tabs?: FrameTabs  // Counted tabs over the figure, bound to an enum handle (`frameTabs`)
  strip?: FrameStrip  // A stat strip under the plot, inside the inset
  expand?: boolean  // An expand button in the head: the same chart in a dialog at the window's height
  csv?: ChartCsv  // A `Download CSV` entry in the menu: the columns the plot draws, x first
  contextMenu?: boolean  // Whether a right click, a long press or Shift+F10 on the card opens its menu at the pointer
  height?: "auto" | "fill" | "tall" | "short"  // The chart box: `auto` (default) half the card width between 192 and 420 px; `tall` the same with a 288 px floor, for the chart that answers the page and needs its axis at 390; `short` 160 px; `fill` the card's remainder in a parent that sets the height
  bleed?: boolean  // Runs the plot to the card's edges on any size: the chart box leaves the inset's side padding, so it is as wide as the card, and the inset drops its gutter and rounded sides to stay one surface under it; default false
  flat?: boolean  // One surface: the figure and the chart sit on the card itself, under the title, with no inset behind them; default false
  layout?: "side" | "stack"  // Where the figure sits: over the chart (`stack`, default), or left of it (`side`) from the card's `regular` class up, a column of two parts to the chart's three, its readout on a line of its own; narrower the card stacks; default 'stack'
  href?: LinkHref  // The card is a link: one stretched target over the whole card, named by its title
  title?: string
  subtitle?: FrameFacts  // A context line under the title: a string, or facts joined by the separator dot
  icon?: IconComponent
  info?: string | readonly InfoEntry[]  // The definition behind the glyph: a string, or one paragraph per entry (a definition, its parts, its context); an entry may end with a link
  headingLevel?: 2 | 3 | 4  // The title is a heading of this level: `3` by default; a card under a section titled `h2` keeps `3`, one under an `h3` takes `4`
  badge?: FrameBadge  // The chip beside the title
  chart?: BoxSlot
  panes?: readonly ChartPane[]
  range?: ChartRange<string | number | Date>  [with panes]  // One marked stretch across the panes: a drag in any of them marks all
```

`CardMenu`, `Empty`, `FrameBadge`, `FrameFacts`, `FrameFigure`, `FrameFooter`, `FrameStrip`, `FrameTabs`, `HeadActions`, `HeadControls`, `InfoEntry`, `Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { CardMenu, Empty, FrameBadge, FrameFacts, FrameFigure, FrameFooter, FrameStrip, FrameTabs, HeadActions, HeadControls, InfoEntry, Phase, QueryStateLike } from 'basalt-ui/cards'`.

`ChartCardProps`, `ChartCsv`, `ChartPane`, `ChartRange`, `LegendEntry` import from `basalt-ui/charts`: `import type { ChartCardProps, ChartCsv, ChartPane, ChartRange, LegendEntry } from 'basalt-ui/charts'`.

`BoxSlot`, `IconComponent`, `LinkHref` import from `basalt-ui`: `import type { BoxSlot, IconComponent, LinkHref } from 'basalt-ui'`.

## Example

```tsx
<ChartCard
  title="Requests"
  subtitle="last 30 days"
  figure={{ value: 12840, delta: { value: '+8%', polarity: 'up-good' }, period: 'vs prior' }}
  phase={query}
  chart={(box) => <Lines height={box.height} label="Requests per day" data={rows} x={x} series={series} />}
/>
```
