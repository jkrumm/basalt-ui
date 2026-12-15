---
name: EventList
use when: 'a card lists activity, history or an audit trail in the order it happened'
never when: 'the rows are compared by columns (use a table) or ranked by one number (use a bar list)'
instead: [Schedule, IntervalTrack, DataTable]
subpath: basalt-ui/cards
peers: []
slots: [event-list, event-list-body, event-list-chip, event-list-connector, event-list-day, event-list-fold, event-list-header, event-list-line, event-list-more, event-list-pin, event-list-row, event-list-target, event-list-time]
---

# EventList

A feed of things that happened, headed by day or (`group="period"`) by This week, Earlier this month,
month and year: a leading glyph or the actor's face joined to the next entry by a connector, the
actor and a sentence on line one, the time, a body and chips on line two. An item with `href` or
`onClick` opens from anywhere on its row (an outside `http(s)` `href` opens in a new tab), and one
dated by a day (`at: '2026-07-18'`) draws no time.
A long body under a title folds to one line with an expander (`text="whole"` prints every title and
body in full instead); an entry with no `title` is its body, printed whole with its line breaks. A `status` is the entry's verdict beside its time. It reads in
order; a table compares rows. By default it holds one body height at every phase and scrolls past `bodyRows`. It
never windows: it shows `pageSize` rows and a "Show more" control, and warns once in development
above 200 rows. `bodyRows: 'fit'` drops the fixed body for a feed as tall as its entries. A row whose
`id` was not in the previous render enters with the shipped enter motion (none under reduced
motion), so a live feed shows what arrived; the first render with rows and a list replaced whole
enter nothing.
Context menu: a right click, a long press or Shift+F10 on an event lists its `actions`, then Open
for one with `href` or `onClick`, Open in new tab and Copy link for one with `href`; an event with
none of them keeps the browser's menu.

## Signature

```ts
EventList(props: EventListProps): ReactElement
  title: string
  subtitle?: FrameFacts  // A context line under the title: a string, or facts joined by the separator dot
  icon?: IconComponent
  info?: string | readonly InfoEntry[]  // The definition behind the glyph: a string, or one paragraph per entry (a definition, its parts, its context); an entry may end with a link
  headingLevel?: 2 | 3 | 4  // The title is a heading of this level: `3` by default; a card under a section titled `h2` keeps `3`, one under an `h3` takes `4`
  badge?: FrameBadge  // The chip beside the title
  phase?: Phase | QueryStateLike
  empty?: Empty | null
  items: readonly EventListItem[]  // Events in display order: the list never re-sorts
  actions?: readonly Action<EventListItem>[]  // What an event offers: a right click, a long press and Shift+F10 on it list these
  bodyRows?: number | "fit"  // A number holds that many rows of height at every phase; more rows scroll
  text?: "fold" | "whole"  // `fold` (default) keeps a title to one line and folds a long body behind an expander
  pageSize?: number  // Rows shown before, and added by each "Show more"
  group?: "day" | "period"  // How the feed is headed: `day` (default) is one header per day, Today and Yesterday first; `period` is This week, Earlier this month, then each month by name and each earlier year
  weekStartsOn?: 0 | 2 | 3 | 1 | 4 | 5 | 6  // The first day of the week for `group="period"`, 0 for Sunday
  now?: number | Date  // The instant "Today" is measured from
  focus?: ListFocus<{ readonly id: string; }>  // The focus the rows share with a `Schedule`, a table or a chart beside them: `useChartFocus` from `basalt-ui/charts` over the same records, matched by `id`
```

`Action`, `Empty`, `EventListItem`, `EventListProps`, `FrameBadge`, `FrameFacts`, `InfoEntry`, `Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Action, Empty, EventListItem, EventListProps, FrameBadge, FrameFacts, InfoEntry, Phase, QueryStateLike } from 'basalt-ui/cards'`.

`IconComponent` import from `basalt-ui`: `import type { IconComponent } from 'basalt-ui'`.

## Example

```tsx
<EventList
  title="Activity"
  items={[{ id: 'e1', at: Date.now(), actor: 'Ada', title: 'merged #482', chips: ['main'] }]}
  phase={query}
/>
<EventList title="How it came to be" text="whole" bodyRows="fit" items={signals} />
<EventList title="Journal" items={[{ id: 'j1', at: '2026-07-18', title: 'Bowline', href: 'https://example.com/j/1' }]} />
<EventList title="Notes" items={[{ id: 'n1', at: '2026-07-18', body: 'Dressed it twice. The second try held.', status: { tone: 'good', label: 'Held' } }]} />
```
