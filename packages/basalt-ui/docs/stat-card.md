---
name: StatCard
use when: 'a page shows one headline figure with its change, verdict and trend as a card'
never when: 'the content is a list of rows (use a row list) or a chart with a legend (use a chart card)'
instead: [RowList, ChartCard, DataPanel]
subpath: basalt-ui/cards
peers: []
slots: [stat-card, stat-chart, stat-figure, stat-stale, stat-sub, stat-target, stat-x-labels]
---

# StatCard

The signature stat card: one shell holding a header and a footer of at most two facts, and an
inset one surface step down inside a 4 px gutter with the figure, its delta pill and verdict, a
sub line and a chart box, all on one left edge (`--basalt-card-edge`). A one-line sub sits beside the
figure on one baseline from `@regular`, follows the delta pill on a second line below it and is hidden
under `@narrow`; `subLines` above 1 draws it as a block under the figure. The inset is at least as tall as the rows
the card declares, the same at every phase unless the figure row wraps, and its loading skeleton draws those rows; `chart`
is called only in `ready` and `stale`, in a fixed box. A stale card says so at the end of the
figure row; with an age or a cause (`{ tag: 'stale', dataAt, message }`, or a failed refetch of a query) the
head says it at the end of the title row instead.
Context menu: a right click or a long press on a card with a `menu` or a target lists the `menu`,
then Open for a card with `href` or `onClick`, Open in new tab and Copy link for one with `href`,
and Copy value for the figure it shows.
Type scale: three text sizes, 12 px (`text-xs`: the axis labels, a stale note, a footer label), 13 px
(`text-sm`: the sub line and the unit) and 15 px (`text-md`: the title and a footer value), and one figure size,
30 px (`text-display`; 18 px below `regular` for a long figure or a word). A spark plot's own label (a threshold name) is the chart's.
`shot detect` holds a frame to three text sizes and two figure sizes (rubric Craft 2).

## Signature

```ts
StatCard(props: StatCardProps): ReactElement
  // either href, onClick or neither
  href?: LinkHref
  onClick?: () => void
  title: string
  subtitle?: FrameFacts  // A context line under the title: a string, or facts joined by the separator dot
  icon?: IconComponent
  info?: string | readonly InfoEntry[]  // The definition behind the glyph: a string, or one paragraph per entry (a definition, its parts, its context); an entry may end with a link
  headingLevel?: 2 | 3 | 4  // The title is a heading of this level: `3` by default; a card under a section titled `h2` keeps `3`, one under an `h3` takes `4`
  badge?: FrameBadge  // The chip beside the title
  phase?: Phase | QueryStateLike
  empty?: Empty | null
  value: string | number | null  // `null` renders a muted dash: absent, never zero
  unit?: string
  series?: GroupRef  // The series the figure reads, a `groupTokens` ref: the figure alone takes its hue, at text contrast, so it matches its mark in a chart
  delta?: Delta  // A change against a period; `value` prints as given, so pass `'+12%'`, never the fraction 0.12
  status?: Verdict  // The verdict home: dot plus word
  sub?: string  // The context line of the figure: what it counts or means, or a short part list (`Core 12 · Edge 4`)
  subLines?: 2 | 3 | 1  // Lines the sub may wrap to, 1 to 3 (default 1)
  subMono?: boolean  // The sub line is a time or an id: drawn in the mono face with tabular numerals
  chart?: BoxSlot  // Called only in `ready` and `stale`, in a fixed clipping box of `height` (72 px by default: a 72 px plot, or plot 56 + label row 16 with `axisLabels`)
  height?: number  // The plot's height in px, the height the slot is called with
  axisLabels?: readonly [string, string, string]  // The three labels under the chart (start, middle, end), drawn in a 16 px row under the plot, so the slot draws the plot alone
  legend?: readonly LegendEntry[]  // The key of the chart's parts (a meter's segments, a tracker's tones), drawn in the footer before its facts, in every phase
  footer?: FrameFooter  // Two facts, or a status line with one fact at its end
  controls?: HeadControls  // One or two controls; a third does not compile
  actions?: HeadActions  // One to three header buttons, toggles or a check menu; a fourth does not compile
  menu?: CardMenu  // Actions only, data never a node
  contextMenu?: boolean  // Whether a right click, a long press or Shift+F10 on the card opens its menu at the pointer
```

`CardMenu`, `Delta`, `Empty`, `FrameBadge`, `FrameFacts`, `FrameFooter`, `HeadActions`, `HeadControls`, `InfoEntry`, `LegendEntry`, `Phase`, `QueryStateLike`, `StatCardProps`, `Verdict` import from `basalt-ui/cards`: `import type { CardMenu, Delta, Empty, FrameBadge, FrameFacts, FrameFooter, HeadActions, HeadControls, InfoEntry, LegendEntry, Phase, QueryStateLike, StatCardProps, Verdict } from 'basalt-ui/cards'`.

`BoxSlot`, `IconComponent`, `LinkHref` import from `basalt-ui`: `import type { BoxSlot, IconComponent, LinkHref } from 'basalt-ui'`.

## Example

```tsx
<StatCard
  icon={GitMerge}
  title="Shipped"
  subtitle="vs last week"
  info="Merged pull requests."
  value={388}
  delta={{ value: '+12%', polarity: 'up-good' }}
  phase={query}
  chart={(box) => <Sparkline points={perDay} height={box.height} sentence="Shipped per day" />}
  axisLabels={["Mon", "Thu", "Sun"]}
  footer={[{ label: 'Open', value: 12 }, { label: 'Merged', value: 4 }]}
/>
```
