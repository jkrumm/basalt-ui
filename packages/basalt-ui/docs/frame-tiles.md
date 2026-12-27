---
name: frameTiles
use when: 'a table''s rows split by a status or stage and the reader should see the split, its share and filter by it (Hot, Warm, Cold leads)'
never when: 'the options are only a switch with counts (`frameTabs`), the figures are not the options of one filter (`strip`) or the page needs a chart of the split'
instead: [frameTabs, StatGroup]
subpath: basalt-ui/cards
peers: []
slots: []
---

# frameTiles

Counted tiles for a frame's `tiles` region: one tile per option of the spec, each a toned badge
with its count, its share of the counted total (a number and a meter) and an optional note at the
top end. A tile is a toggle bound to the spec's handle: pressing it filters to that option, pressing
the pressed tile clears the handle. An enum handle presses one tile; a multi presses several and
toggles membership. Counts come from the spec's `facets` (`facetCounts` over the rows the other
filters keep), so tiles follow the filtered rows.

## Signature

```ts
frameTiles<V extends string>(spec: FilterSpec<V>, options?: TileOptions<V>): FrameTiles
  handle: ControlHandle<V>
  label: string
  scope: FilterScope
  options?: readonly FilterOption<V>[]
  clearable?: boolean
  placeholder?: string
  facets?: readonly { value: V; count: number; }[]  // Counts per option, from `facetCounts` over the rows the other filters keep
  as?: ControlForm<V>  // A built-in form of the value, or a declared kind; an unknown name does not compile
  unit?: "day" | "week" | "month"  // The step of a `date-stepper`
  now?: number  // A `date-stepper`'s clock in epoch ms, for a page on a fixed time
  timeZone?: string  // The IANA zone that decides a `date-stepper`'s today
  when?: (route: { pathname: string; }) => boolean  // False hides the control on that route: the pill, its row in the compact sheet and its place in the `Filters (n)` count
```

`FrameTiles` import from `basalt-ui/cards`: `import type { FrameTiles } from 'basalt-ui/cards'`.

`ControlForm`, `FilterOption`, `FilterScope`, `FilterSpec` import from `basalt-ui/controls`: `import type { ControlForm, FilterOption, FilterScope, FilterSpec } from 'basalt-ui/controls'`.

`ControlHandle` import from `basalt-ui`: `import type { ControlHandle } from 'basalt-ui'`.

## Example

```tsx
tiles={frameTiles(filter(leads.field.intent, 'Intent', { facets }), { tones: { high: 'good', low: 'neutral' }, notes: { high: '1 unassigned' } })}
```
