---
name: Schedule
use when: 'dated events with a start and an end are read by the day and the hour: deliveries, calls, shifts, bookings'
never when: 'the events are a feed in time order with no grid (use EventList), or spans on rows over one axis are compared (use IntervalTrack)'
instead: [EventList, IntervalTrack]
subpath: basalt-ui/cards
peers: []
slots: [schedule, schedule-all-day, schedule-day, schedule-day-head, schedule-error, schedule-gutter, schedule-head-row, schedule-header, schedule-month, schedule-month-day, schedule-more, schedule-now, schedule-offline, schedule-rail, schedule-range, schedule-slot, schedule-stale, schedule-time-grid, schedule-week-strip]
---

# Schedule

Events on a calendar: a week or a day by the hour, or a month of days, with the now line, a
header that moves through time and an optional rail with the mini month and the next events.
The view and the shown day are URL fields, so a shared link opens the same week. Instants are
placed in the zone and the week start of the app's format defaults (`BasaltProvider`
`timeZone` and `locale`). Each event is a record link when `href` is given, so the app's
`usePeek` opens it beside the schedule, the URL holds it and Escape returns focus to it.
Context menu: a right click, a long press or Shift+F10 on an event lists its `actions`, then Open
where `href` or `onOpen` gives it somewhere to go, and Open in new tab and Copy link where `href`
makes it a link. An event with none of these keeps the browser menu.

## Signature

```ts
Schedule<E extends ScheduleEvent>(props: ScheduleProps<E>): ReactElement
  label: string  // The schedule's accessible name
  events: readonly E[]  // `undefined` while the first load runs: the grid draws with no events
  phase?: Phase | QueryStateLike  // The load state, as on every frame: a `Phase` or a query result
  view: FieldOf<ScheduleView>  // `field.enum(['week', 'month', 'day'], 'week')`: the view lives in the URL
  date: FieldOf<string>  // `field.string('')`: the shown day as `YYYY-MM-DD`, empty for today
  href?: ((event: E) => LinkHref)  // The event's record page: each event is a link, so `usePeek` opens it and the URL holds it
  onOpen?: ((id: string) => void)  // Called with the event's id when it is activated (with `href` too, before the link runs)
  actions?: readonly Action<E>[]  // What an event offers: a right click, a long press and Shift+F10 on it list these, then Open where `href` or `onOpen` gives it somewhere to go, and Open in new tab and Copy link where `href` makes it a link
  onSlot?: ((start: number) => void)  // Called with the start of an empty hour the user clicks; creating the event is the app's
  hours?: readonly [number, number]  // The hours the time grid spans, `[from, to)`
  scrollTo?: number  // The hour at the top of the time grid when it first draws
  hourPx?: number | "fit"  // The height of one hour in the time grid, px (default 64); `'fit'` sizes the `hours` window to the grid's own height so it shows with no scrolling, never below 36 px an hour (below that the grid scrolls again)
  focus?: ListFocus<{ readonly id: string; }>  // The focus the events share with a list, a table or a chart beside them: `useChartFocus` from `basalt-ui/charts` over the same records, matched by `id`
  rail?: false | { month?: MiniMonthLike | undefined; upNext?: number | undefined; content?: ReactNode | undefined; }  // The rail beside the grid, from the wide container tier: `month` is the mini month (`Calendar` from `basalt-ui/ui/calendar`), `upNext` the count of next events (default 3, 0 for none)
  now?: number  // A fixed clock (a screenshot, a story)
```

`Action`, `MiniMonthLike`, `Phase`, `QueryStateLike`, `ScheduleEvent`, `ScheduleProps` import from `basalt-ui/cards`: `import type { Action, MiniMonthLike, Phase, QueryStateLike, ScheduleEvent, ScheduleProps } from 'basalt-ui/cards'`.

`LinkHref` import from `basalt-ui`: `import type { LinkHref } from 'basalt-ui'`.

## Example

```tsx
<Schedule
  label="Deliveries"
  events={query.data}
  phase={query}
  view={store.field.view}
  date={store.field.date}
  href={(e) => navTarget(linkOptions({ to: '/deliveries/$id', params: { id: e.id } }))}
  rail={{ month: Calendar }}
/>
```
