---
name: RowList
use when: 'the rows are things of one kind, each with a name, an optional second line, a verdict and a figure, shown beside a chart that draws the same items (ids with ages, windows with hours, resources with a hop)'
never when: 'the rows have several columns to compare (use a table), rank by one number with a bar (use a bar list) or are a stream of things that happened (use an event list)'
instead: [DataTable, BarList, EventList]
subpath: basalt-ui/cards
peers: []
slots: []
---

# RowList

A list of rows beside a chart: a label with a muted word and a second line, a verdict dot and
word, and a figure at the end. Quiet by default: rows are separated by spacing, the hovered or
focused row takes a surface, and `separator="hairline"` opts in to a rule in the grid token. Each
row is a link, a button or plain text. Pass the chart's `useChartFocus` as `focus` and a row and
its mark are one item. Beside a detail, `active` marks the open row. It holds one body height at
every phase (a row with `labelLines` or `detailLines` makes it a floor that grows while every row fits `bodyRows`),
scrolls past `bodyRows` and its loading skeleton draws the rows it will become. `bodyRows: 'fit'`
drops the fixed body: rows wrap whole, the list is as tall as its rows and the page scrolls.
Context menu: a right click, a long press or Shift+F10 on a row lists its `actions` and `menu`
entries (submenus and ticked choices), then Open for
a row with `href` or `onClick`, Open in new tab and Copy link for one with `href`, and Copy value
for one with a `value`.

## Signature

```ts
RowList(props: FlatRowListProps): ReactElement
  // either items or groups
  phase?: Phase | QueryStateLike
  empty?: Empty | null
  size: RowSize  // Draws the flat list: no card, rows of this height, 48 px for a 32 px row with a second line in a narrow box
  title?: string  // The list's name and its visible heading
  label?: string  // The list's name for a screen reader where it has no `title`, under a heading that exists
  headingLevel?: 2 | 3 | 4  // The heading level of `title`: `3` by default
  active?: string | null  // As on the card list: the row open beside the list, by its `key` (its label where it has none)
  actions?: readonly Action<RowListItem>[]  // What a row offers, listed by its "..." button (shown on hover and focus, always on touch), a right click, a long press and Shift+F10
  menu?: ((item: RowListItem) => readonly (MenuEntry | CheckedAction)[])  // As on the card list: entries only a menu can draw, built for each row
  bodyRows?: number  // How many rows the loading state draws, at the height of the loaded ones
  mono?: boolean  // Draw every name in the mono face with tabular figures
  subtitle?: never
  icon?: never
  info?: never
  badge?: never
  lines?: never
  separator?: never
  inlineActions?: never
  enterDelay?: never
  focus?: never
  items?: readonly RowListItem[]
  groups?: readonly RowListGroup[]  // The rows in runs, each under its head, in place of `items`
```

`Action`, `Empty`, `FlatRowListProps`, `Phase`, `QueryStateLike`, `RowListGroup`, `RowListItem`, `RowSize` import from `basalt-ui/cards`: `import type { Action, Empty, FlatRowListProps, Phase, QueryStateLike, RowListGroup, RowListItem, RowSize } from 'basalt-ui/cards'`.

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
<RowList title="Inbox" items={threads} lines={2} bodyRows="fit" />
```

## Example

```tsx
// A flat list of changes in two groups, under the page's own heading.
<RowList
  size={32}
  actions={changeActions}
  groups={[
    {
      label: 'Building',
      items: building.map((change) => ({
        label: change.name,
        chart: () => (
          <Meter bare value={change.min} max={60} target={change.usual} sentence={change.pace} />
        ),
      })),
    },
    { label: 'Set aside', fold: 'closed', items: aside },
  ]}
/>
```

## Example

```tsx
// A question answered in its row, and a change that opens beside the list on a plain click.
<RowList
  size={48}
  label="Waiting for you"
  items={[
    {
      label: question.text,
      lead: '1',
      below: <Answers question={question} />,
      data: { 'data-testid': 'question' },
    },
    {
      label: change.name,
      href: navTarget(linkOptions({ to: '/changes/$id', params: { id: change.id } })),
      onClick: (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return
        event.preventDefault()
        openPanel(change.id)
      },
      actNote: 'behind 1 landing',
      act: { label: 'Undo', onClick: undo, disabled: busy },
    },
  ]}
/>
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
