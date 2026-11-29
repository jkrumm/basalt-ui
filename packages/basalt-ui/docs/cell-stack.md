---
name: CellStack
use when: 'the `render` of a `c.cell` draws a value with a second line: a figure over its change or its share, a name over a meta line'
never when: 'the value is a `c.number` or `c.money` figure (use their `sub` option), or a record name with a sub line (use `c.entity`)'
subpath: basalt-ui/table
peers: ['@base-ui/react', '@tanstack/react-table']
slots: [table-cell-stack-text]
---

# CellStack

A value over a muted second line. A virtual table holds one row height, so there the second line
follows the first on one line, as `c.entity`'s `sub` does.

## Signature

```ts
CellStack({ text, sub, mono, subMono }: CellStackProps): ReactNode
  text: string  // The first line: the value as the reader scans the column
  sub?: string | readonly CellMetaItem[]  // The muted second line under it: words (`85% of budget`, `+4.2% vs last week`), or the items of a meta line (`DE · Prospecting`, an icon allowed)
  mono?: boolean  // The first line is a time or an id: the mono face with tabular numerals
  subMono?: boolean  // The second line is a time or an id: the mono face with tabular numerals
```

`CellMetaItem`, `CellStackProps` import from `basalt-ui/table`: `import type { CellMetaItem, CellStackProps } from 'basalt-ui/table'`.

## Example

```tsx
c.cell('spend', { value: (r) => r.spend, text: usd, render: (v, r) => <CellStack text={usd(v)} sub={`${pct(v / r.budget)} of budget`} /> })
```
