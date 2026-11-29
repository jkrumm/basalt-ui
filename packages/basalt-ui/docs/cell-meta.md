---
name: CellMeta
use when: 'the `render` of a `c.cell` draws a few short facts of one value on one line, an icon allowed'
never when: 'the facts are a list of chips (use `c.tags`) or people (use `c.people`)'
subpath: basalt-ui/table
peers: ['@base-ui/react', '@tanstack/react-table']
slots: [table-cell-meta, table-cell-meta-item]
---

# CellMeta

Items on one line joined by the separator dot: `Acme · DE · Prospecting`.

## Signature

```ts
CellMeta({ items }: CellMetaProps): ReactNode
  items: readonly CellMetaItem[]  // The items in reading order; an empty string is skipped, so an absent part leaves no stray dot
```

`CellMetaItem`, `CellMetaProps` import from `basalt-ui/table`: `import type { CellMetaItem, CellMetaProps } from 'basalt-ui/table'`.

## Example

```tsx
c.cell('account', { value: (r) => r.account, text: (a) => a.name, render: (a) => <CellMeta items={[a.name, { icon: Flag, label: a.country }]} /> })
```
