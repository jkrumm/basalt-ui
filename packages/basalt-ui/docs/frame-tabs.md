---
name: frameTabs
use when: 'a card''s body is one list split by a status the reader switches between (All, Exhausted, At risk)'
never when: 'the tabs switch the page (`ViewTabs`), filter by several fields (the toolbar) or the options are tiles with a share (`frameTiles`)'
instead: [ViewTabs, frameTiles]
subpath: basalt-ui/cards
peers: []
slots: []
---

# frameTabs

Counted tabs for a frame's `tabs` region: the spec's options as line tabs, each with its count from
the spec's `facets` (`facetCounts` over the rows the other filters keep, so a count follows the
filtered rows). The spec's handle keeps the state (URL first, as every control) and its label names
the tab list; the handle is an enum, never a multi.

## Signature

```ts
frameTabs<T extends string>(spec: FilterSpec<T>): FrameTabs
  handle: ControlHandle<T>
  label: string
  scope: FilterScope
  options?: readonly FilterOption<T>[]
  clearable?: boolean
  placeholder?: string
  facets?: readonly { value: T; count: number; }[]  // Counts per option, from `facetCounts` over the rows the other filters keep
  as?: ControlForm<T>  // A built-in form of the value, or a declared kind; an unknown name does not compile
  unit?: "day" | "week" | "month"  // The step of a `date-stepper`
  now?: number  // A `date-stepper`'s clock in epoch ms, for a page on a fixed time
  timeZone?: string  // The IANA zone that decides a `date-stepper`'s today
  when?: (route: { pathname: string; }) => boolean  // False hides the control on that route: the pill, its row in the compact sheet and its place in the `Filters (n)` count
```

`FrameTabs` import from `basalt-ui/cards`: `import type { FrameTabs } from 'basalt-ui/cards'`.

`ControlForm`, `FilterOption`, `FilterScope`, `FilterSpec` import from `basalt-ui/controls`: `import type { ControlForm, FilterOption, FilterScope, FilterSpec } from 'basalt-ui/controls'`.

`ControlHandle` import from `basalt-ui`: `import type { ControlHandle } from 'basalt-ui'`.

## Example

```tsx
tabs={frameTabs(filter(slos.field.status, 'Status', { facets: facetCounts(rows, (row) => row.status) }))}
```
