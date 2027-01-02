---
name: StatCell
use when: 'a status bar or KPI row shows one figure with its subtitle, meter, trend and a few rows'
never when: 'the figure stands alone as a card (use a stat card) or the rows are the content (use a list)'
instead: [StatCard, RowList]
subpath: basalt-ui/cards
peers: []
slots: [stat-base, stat-caption, stat-cell, stat-chart, stat-empty, stat-figure, stat-foot, stat-meter, stat-row, stat-row-key, stat-row-meter, stat-row-trend, stat-swatch, stat-target]
---

# StatCell

One cell of a `StatGroup`, or a lone cell on its own tracks: a caption (icon, title, subtitle,
definition glyph), the figure with its verdict (wrapped beside it, or dropped under it where little room is left,
so the figure is never cut for it), the delta pill on the line under it beside the base
it names ("vs prior 7 days", from `delta.label`), then the meter, chart, rows and foot line it
declares. A row with `points` draws them as a micro trend between its label and its value, and a
cell with such a row takes a whole line of a group two tracks wide (a phone). A row's value too long for
the room beside its label is cut with an ellipsis, never the label for it. A row with `meter` draws
a bare `Meter` between its label and its value, one width in every row of the cell, so several rows
read on one scale; such a cell also takes a whole line of a group two tracks wide. A row with `part` draws
the key of that `Meter` part before its label, so the rows are the legend of a parts meter in the cell.
Inside a group its tracks are shared with its neighbours; a track a cell does
not declare is left empty, and one nobody declares collapses. A cell with a `sub` and no `delta`,
`meter`, `chart` or `rows` draws it on the delta line, so no empty line sits above it. It owns its height at every phase
(only a status past two lines beside its figure, or dropped under it, makes the ready cell taller) and its loading skeleton draws the
declared shape; `chart` is called only in `ready` and `stale`,
in a 28 px box. In a `tiles` group the title, subtitle and foot line wrap instead of being cut, and
the group's shared tracks grow with the longest. A tile's labels wrap between words first: a word is
hyphenated only when it does not fit on a line by itself.
Context menu: a cell with `href` or `onClick` lists Open and Copy value, and one with `href` Open
in new tab and Copy link as well.

## Signature

```ts
StatCell(props: StatCellProps): ReactElement
  // either href, onClick or neither
  href?: LinkHref
  onClick?: () => void
  phase?: Phase | QueryStateLike
  empty?: Empty | null
  title: string
  icon?: IconComponent  // A glyph before the title, drawn in the caption's muted ink
  swatch?: { light: string; dark: string; }  // The series color of the mark this figure reads, drawn as a dot before the title
  subtitle?: string
  info?: string
  value?: string | number | null
  unit?: string
  series?: GroupRef  // The series the figure reads, a `groupTokens` ref: the figure alone takes its hue, at text contrast
  delta?: Delta
  status?: (Verdict & { labelHidden?: boolean | undefined; })  // The figure's verdict, a dot and its word beside it
  sub?: string
  subMono?: boolean  // The sub line is a time or an id: drawn in the mono face with tabular numerals
  srText?: string
  meter?: (MeterSpec & { readout?: false | undefined; })  // `readout: false` drops the meter's readout line: the figure already says the value, or the cell does not need it
  chart?: BoxSlot  // Called in a 28 px box
  rows?: readonly StatRow[]
```

`Delta`, `Empty`, `Phase`, `QueryStateLike`, `StatCellProps`, `StatRow`, `Verdict` import from `basalt-ui/cards`: `import type { Delta, Empty, Phase, QueryStateLike, StatCellProps, StatRow, Verdict } from 'basalt-ui/cards'`.

`BoxSlot`, `IconComponent`, `LinkHref` import from `basalt-ui`: `import type { BoxSlot, IconComponent, LinkHref } from 'basalt-ui'`.

## Example

```tsx
<StatCell
  title="Recovery"
  subtitle="7 day"
  value={82}
  unit="%"
  status={{ tone: 'good', label: 'Optimal' }}
  meter={{ sentence: 'Recovery 82 of 100', value: 82, max: 100 }}
  rows={[{ label: 'HRV', value: '64 ms', points: hrv }, { label: 'Resting', value: '48 bpm' }]}
  phase={query}
/>
```

## Example

```tsx
// A machine: a name and three meters on one scale.
<StatCell
  title="mini"
  value="Up"
  rows={[
    { label: 'CPU', value: '34 %', meter: { sentence: 'CPU 34 %', value: 34, max: 100 } },
    { label: 'Memory', value: '71 %', meter: { sentence: 'Memory 71 %', value: 71, max: 100 } },
    {
      label: 'Disk',
      value: '92 %',
      meter: { sentence: 'Disk 92 %, nearly full', value: 92, max: 100, tone: 'bad' },
    },
  ]}
/>
```
