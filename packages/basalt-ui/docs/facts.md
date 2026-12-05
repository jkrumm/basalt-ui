---
name: Facts
use when: 'the properties of one record are listed as label and value, such as the body of an inspector in a `PageAside`'
never when: 'the values are numbers to compare at a glance (use `StatGroup`) or the rows are records of their own (use `DataTable`)'
instead: [PropertyList]
subpath: basalt-ui/page
peers: []
slots: [facts, facts-row]
---

# Facts

A labelled list of facts about one record: a `dl` of `{ label, value }` rows. The columns follow
the list's own width, never the viewport: two label-and-value columns from the `regular`
container tier, one below it, so the same list reads right in a 360 px aside and in a page column.
`layout="stacked"` puts each label above its value, in up to `columns` columns of the same list width.

## Signature

```ts
Facts({ rows, layout, columns }: FactsProps): ReactElement
  // either layout or neither
  rows: readonly FactRow[]  // One row per entry, in order; labels are unique within one list
  layout?: "beside" | "stacked"  // `beside` puts each label beside its value, `stacked` above it; default 'beside'
  columns?: 2 | 3 | 4  [with layout="stacked"]  // The most columns a stacked list takes; a narrower list takes fewer; default 3
```

`FactRow`, `FactsProps` import from `basalt-ui/page`: `import type { FactRow, FactsProps } from 'basalt-ui/page'`.

## Example

```tsx
<Facts
  rows={[
    { label: 'Version', value: deploy.version },
    { label: 'Duration', value: `${deploy.durationS} s` },
  ]}
/>
```
