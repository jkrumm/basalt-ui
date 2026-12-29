---
name: RowList
use when: 'the rows are things of one kind, each with a name, an optional second line, a verdict and a figure, shown beside a chart that draws the same items (ids with ages, windows with hours, resources with a hop)'
never when: 'the rows have several columns to compare (use a table), rank by one number with a bar (use a bar list) or are a stream of things that happened (use an event list)'
instead: [DataTable, BarList, EventList]
subpath: basalt-ui/cards
peers: []
slots: [row-list, row-list-actions, row-list-chart, row-list-detail, row-list-label, row-list-main, row-list-meta, row-list-row, row-list-scroll-cue, row-list-target, row-list-value, row-list-value-detail]
---

# RowList

A list of rows beside a chart: a label with a muted word and a second line, a verdict dot and
word, and a figure at the end. Quiet by default: rows are separated by spacing, the hovered or
focused row takes a surface, and `separator="hairline"` opts in to a rule in the grid token. Each
row is a link, a button or plain text. Pass the chart's `useChartFocus` as `focus` and a row and
its mark are one item. Beside a detail, `active` marks the open row. It holds one body height at
every phase (a row with `labelLines` or `detailLines` makes it a floor that grows while every row fits `bodyRows`),
scrolls past `bodyRows` and its loading skeleton draws the rows it will become.
Context menu: a right click, a long press or Shift+F10 on a row lists its `actions` and `menu`
entries (submenus and ticked choices), then Open for
a row with `href` or `onClick`, Open in new tab and Copy link for one with `href`, and Copy value
for one with a `value`.

## Signature

```ts
RowList<I = unknown>(props: RowListProps<I>): ReactElement
  title: string
  subtitle?: FrameFacts  // A context line under the title: a string, or facts joined by the separator dot
  icon?: IconComponent
  info?: string | readonly InfoEntry[]  // The definition behind the glyph: a string, or one paragraph per entry (a definition, its parts, its context); an entry may end with a link
  headingLevel?: 2 | 3 | 4  // The title is a heading of this level: `3` by default; a card under a section titled `h2` keeps `3`, one under an `h3` takes `4`
  badge?: FrameBadge  // The chip beside the title
  phase?: Phase | QueryStateLike
  empty?: Empty | null
  items: readonly RowListItem[]  // Rows in display order: the list never re-sorts
  active?: string | null  // The row open in a detail beside the list, named by its `key` (its label where it has none): it takes `aria-current` and a surface under the whole row, inline action buttons included
  bodyRows?: number  // The body holds this many rows of height at every phase; more rows scroll
  actions?: readonly Action<RowListItem>[]  // What a row offers: a right click, a long press and Shift+F10 on it list these, then Open for a row with `href` or `onClick`, Open in new tab and Copy link for one with `href`, and Copy value for one with a `value`
  menu?: ((item: RowListItem) => readonly (MenuEntry | CheckedAction)[])  // The entries only a menu can draw, built for each row and listed after its `actions`: a `SubmenuAction` opens a nested list, and `checked` on an entry or a submenu item draws the current choice with a tick
  inlineActions?: 2 | 3 | 1  // How many of the `actions` that carry an `icon` also draw as icon buttons at the row's end, in order, so a reader on a touch screen reaches them without a long press: 1, 2 or 3
  enterDelay?: EnterDelay<RowListItem>  // When each row arrives, in ms after the list mounts: a row fades in and rises 4 px at the delay you return, so a list can build in step with something else on the page
  lines?: 2 | 1  // Lines per row, 1 or 2 (a row with a `detail` or `valueDetail` is two)
  mono?: boolean  // Draw every label in the mono face with tabular figures: ids, hashes, paths
  separator?: "none" | "hairline"  // What sits between rows
  focus?: IdLink<I>  // A chart's focus over the same records (`useFocusScope` or `useChartFocus`), mapped by id: `id(item)` names a row's `key ?? label`, so a sort keeps the link
```

`Action`, `Empty`, `FrameBadge`, `FrameFacts`, `InfoEntry`, `Phase`, `QueryStateLike`, `RowListProps` import from `basalt-ui/cards`: `import type { Action, Empty, FrameBadge, FrameFacts, InfoEntry, Phase, QueryStateLike, RowListProps } from 'basalt-ui/cards'`.

`IconComponent` import from `basalt-ui`: `import type { IconComponent } from 'basalt-ui'`.

## Example

```tsx
<RowList
  title="Open Issues"
  items={[
    {
      label: 'issue_2283',
      meta: 'building',
      detail: 'Lists: a bare border',
      value: '3.1 d',
      valueDetail: '2.4× typical',
    },
  ]}
  lines={2}
  mono
  focus={focus}
  phase={query}
/>
```

## Example

```tsx
<RowList title="Needs" items={[{ label: question, labelLines: 'all' }]} />
```

## Example

```tsx
// An app row: a face, the name and its uptime strip.
<RowList
  title="Apps"
  items={apps.map((app) => ({
    label: app.name,
    href: app.url,
    mark: { src: app.icon },
    chart: (box) => (
      <MiniBars
        form="capsules"
        points={app.days}
        height={box.height}
        sentence={`Up ${app.upDays} of 30 days`}
      />
    ),
    value: app.uptime,
  }))}
/>
```
