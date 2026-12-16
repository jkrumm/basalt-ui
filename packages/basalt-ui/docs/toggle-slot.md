---
name: toggleSlot
use when: 'a card on a static site holds only segmented views and switches, where the island''s JavaScript counts'
never when: 'any other input is in the slot, or the row has to fold on a phone: use `filterSlot`'
instead: [filterSlot]
subpath: basalt-ui/controls
peers: []
slots: [control-view, filter-reset, override-badge, override-note, override-reset]
---

# toggleSlot

The controls of segmented views and switches: an enum spec `as: 'segmented'` or a boolean spec,
drawn as `filterSlot` draws them, label, override cue and reset included. No other input, popup or
sheet enters the bundle. It does not fold: in a page bar with more than a line holds, use `filterSlot`. Any other
spec does not compile (a multi, number or range) or throws (another `as`, a typed string).

## Signature

```ts
toggleSlot<Scope extends FilterScope, const S extends readonly FilterSpec<any, Scope>[]>(specs: S & Toggleable<S> & readonly FilterSpec<any, Scope>[]): ControlsSlot<Scope> & { readonly count: S["length"]; readonly handles: readonly { readonly key: string; }[]; }
```

`ControlsSlot`, `FilterScope`, `FilterSpec` import from `basalt-ui/controls`: `import type { ControlsSlot, FilterScope, FilterSpec } from 'basalt-ui/controls'`.

## Example

```tsx
const metric = useLocalControl('votes', { key: 'metric', kind: 'enum', options: METRICS })
<ChartCard title="History" controls={toggleSlot([spec(metric, 'Metric', { as: 'segmented' })])} chart={…} />
```
