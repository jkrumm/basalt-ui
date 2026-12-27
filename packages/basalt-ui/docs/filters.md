---
name: filters
use when: 'you give a composite (`PageBar`, `Section`, a card) its controls'
never when: 'the control needs an input the kinds do not draw and is alone in its slot: use `filters.custom` (beside other specs, `defineControlKind`); a static site''s card holds only segmented views and switches: `toggleSlot` carries no other input'
instead: [FilterSet, filter, toggleSlot]
subpath: basalt-ui/controls
peers: []
slots: [filter-reset]
---

# filters

Typed data a composite takes its controls through. Specs render with `ControlView` in the
presentation of the home around them; in a pill home (`page-bar`, `section-header`) they draw as
`FilterSet`, so the measured fold and the phone's `Filters (n)` sheet apply (three or more in the
page bar: one `Filter` trigger, its popover counting `match`; one enum there stays its input and
folds behind `Filters (n)` on a narrow page); a `row` home with
several specs adds `Reset all`. No specs, nothing drawn. The slot keeps its specs' scope in its type: a card (`StatCard`, `ChartCard`,
`DataPanel`) takes widget specs only, so a global or page spec in a card slot is a type error (a page field a card and a
table beside it both read: `widgets.md`).

## Signature

```ts
filters<Scope extends FilterScope, const S extends readonly FilterSpec<any, Scope>[]>(specs: S & readonly FilterSpec<any, Scope>[], options?: FilterSlotOptions): ControlsSlot<Scope> & { readonly count: S["length"]; readonly handles: readonly { readonly key: string; }[]; }
```

`ControlsSlot`, `FilterScope`, `FilterSpec` import from `basalt-ui/controls`: `import type { ControlsSlot, FilterScope, FilterSpec } from 'basalt-ui/controls'`.

## Example

```tsx
<PageBar controls={filters([filter(overview.field.q, 'Search')])} />
```
