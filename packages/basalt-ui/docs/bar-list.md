---
name: BarList
use when: 'a card ranks a handful of named things by one number, or splits a total into its parts (a top-N list, a breakdown that replaces a donut), or ranks long names by a total stacked by kind (horizontal stacked bars)'
never when: 'the rows have several columns to compare (use a table) or the list is a stream of things that happened (use an event list)'
instead: [DataTable, EventList, RowList]
subpath: basalt-ui/cards
peers: []
slots: [bar-list, bar-list-detail, bar-list-fill, bar-list-label, bar-list-live, bar-list-row, bar-list-scroll-cue, bar-list-secondary, bar-list-segment, bar-list-skeleton-row, bar-list-target, bar-list-track, bar-list-value]
---

# BarList

A ranked list on one shared scale: label, a thin bar against the largest value, the value as
text and an optional muted second figure (`secondary`: a share, a status word, or the counts a
stacked row's segments carry, "11 gained, 9 dropped"). Each row is a link, a button or plain text. It holds
one body height at every phase (a row with `detailLines` makes it a floor that grows while every row
fits `bodyRows`), scrolls past `bodyRows`, and its loading skeleton draws the rows it
will become. A row with a `detail` makes each of the `bodyRows` 64 px instead of 40, read off the
rows passed: a loading, empty or error list given no rows stands at 40. A row with
`partDetails` stands at 64 too, and one with both a `detail` and sentences at 84, which then is
every row's step. Only a stacked list counts `partDetails`. Color belongs to a verdict, so a single bar is neutral; a row with `parts` stacks
them in the colors of `series`, and the name stays on its own line above the bar at every width.
Context menu: a right click, a long press or Shift+F10 on a row lists its `actions`, then Open for
a row with `href` or `onClick`, Open in new tab and Copy link for one with `href`, and Copy value.

## Signature

```ts
BarList<I = unknown>(props: BarListProps<I>): ReactElement
  title: string
  subtitle?: FrameFacts  // A context line under the title: a string, or facts joined by the separator dot
  icon?: IconComponent
  info?: string | readonly InfoEntry[]  // The definition behind the glyph: a string, or one paragraph per entry (a definition, its parts, its context); an entry may end with a link
  headingLevel?: 2 | 3 | 4  // The title is a heading of this level: `3` by default; a card under a section titled `h2` keeps `3`, one under an `h3` takes `4`
  badge?: FrameBadge  // The chip beside the title
  phase?: Phase | QueryStateLike
  empty?: Empty | null
  focus?: FocusLink<BarListItem, I>
  items: readonly BarListItem[]  // Rows in display order: sort them yourself, the list does not reorder
  actions?: readonly Action<BarListItem>[]  // What a row offers: a right click, a long press and Shift+F10 on it list these, then Open for a row with `href` or `onClick`, Open in new tab and Copy link for one with `href`, and Copy value
  max?: number  // The scale end every bar fills against
  bodyRows?: number  // The body holds this many rows of height at every phase; more rows scroll
  format?: (value: number) => string  // Formats each value
  series?: readonly LegendEntry[]  // The series a row's `parts` stack by: their order (first at the bar's start), their color and a legend row under the header
  legend?: false  // `false` draws no legend row for `series`: the page's one legend sits elsewhere (a `ChartCard legend` beside it keys the same colors), so the card does not repeat it
  mono?: boolean  // Draw every label in the mono face with tabular figures: ids, hashes, paths
```

`Action`, `BarListItem`, `BarListProps`, `Empty`, `FrameBadge`, `FrameFacts`, `InfoEntry`, `LegendEntry`, `Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Action, BarListItem, BarListProps, Empty, FrameBadge, FrameFacts, InfoEntry, LegendEntry, Phase, QueryStateLike } from 'basalt-ui/cards'`.

`IconComponent` import from `basalt-ui`: `import type { IconComponent } from 'basalt-ui'`.

## Example

```tsx
<BarList
  title="Top projects"
  subtitle="by tokens"
  items={[{ label: 'argo', value: 1840, href: navTarget(linkOptions({ to: '/services/argo' })) }, { label: 'rb', value: 920 }]}
  phase={query}
/>
```
