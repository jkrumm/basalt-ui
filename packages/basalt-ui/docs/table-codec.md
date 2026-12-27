---
name: tableCodec
use when: 'search, filters, sort and page of the table belong in the URL (a shared or saved view)'
never when: 'the table keeps its own memory (omit `state` on `useDataTable`)'
instead: [useDataTable]
subpath: basalt-ui/table
peers: []
slots: []
---

# tableCodec

The URL codec of a table: `field.composite(tableCodec(schema))` makes the whole table state one
route field. The schema comes from `c.codec(columns)`, read off the table's own column list, so the
field's handle is typed by those columns and `useDataTable` takes it only over a list that has them
all; a column beyond them has no sort and no column filter.

## Signature

```ts
tableCodec<K extends ColumnKeys>(schema: TableSchema<K>, options?: TableCodecOptions): TableCodec<K>
  kinds: Readonly<Record<string, CodecKind>>
  options: Readonly<Record<string, readonly string[]>>  // A status column's options: a decoded filter or rank keeps only these
  defaults: Partial<TableRequest>
  prefix: string
  __keys?: K  // Type only: the column keys the schema was read from
```

`CodecKind`, `TableCodec`, `TableCodecOptions`, `TableRequest`, `TableSchema` import from `basalt-ui/table`: `import type { CodecKind, TableCodec, TableCodecOptions, TableRequest, TableSchema } from 'basalt-ui/table'`.

## Example

```tsx
const c = col<Run>()
const columns = [c.entity('name', { filter: 'text' }), c.number('km', { unit: 'km' })]
const search = defineControls({
  key: 'runs',
  fields: { table: field.composite(tableCodec(c.codec(columns))) },
})
```
