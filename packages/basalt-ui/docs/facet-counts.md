---
name: facetCounts
use when: 'a counted tab or tile (`frameTabs`, `frameTiles`) or a filter''s option list shows how many rows each option keeps'
never when: 'the count comes from the server (pass its `facets` as they are)'
instead: [frameTabs, frameTiles]
subpath: basalt-ui/controls
peers: []
slots: []
---

# facetCounts

The rows per value: one `{ value, count }` per value seen, in the order first seen. `value` reads one
value, several (a row in many tags counts once for each) or none (`undefined`, a row without one). A
value the rows never name is absent; a spec with `facets` reads an absent option as 0.

## Signature

```ts
facetCounts<Row, V extends string>(rows: readonly Row[], value: (row: Row) => V | readonly V[] | undefined): { value: V; count: number; }[]
```

## Example

```tsx
const facets = facetCounts(rowsWithout('status'), (row) => row.status)
tabs={frameTabs(filter(store.field.status, 'Status', { facets }))}
```
