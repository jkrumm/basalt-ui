---
name: DataTable
use when: 'a page lists records that sort, filter, page, select or open in a detail'
never when: 'the rows are static with no behaviour (use `ui/table`) or a chart says it better'
instead: [Table, Lines]
subpath: basalt-ui/table
peers: []
slots: [table-root, table-rows-shown, table-scroller]
---

# DataTable

The data table: head, body and the phase arms of one `useDataTable` instance.
Context menu: rows, gallery cards and board cards list their record's actions and the standard
items; a header cell opens its column's menu; a view tab opens the view's menu or Open.
First load: a lazily imported DataTable still grows your app's first load, by about 8 kB gzip in a Vite
app whose first load already has a text field, and about 12 kB where it has a checkbox, a select and a
menu trigger. A bundler places a module whole, so what the table uses from a UI SDK or `ui/*` module
already there ships with it, and no chunk setting moves it. For static rows under a byte budget, use
`ui/table`.

## Signature

```ts
DataTable<T, I = unknown>(props: DataTableProps<T, I>): ReactElement
  // either height + virtual or neither
  table: DataTableInstance<T>
  detail?: DetailHost
  focus?: ListFocus<T> | FocusLink<T, I>  // A chart's focus (`useFocusScope(rows, …)` or `useChartFocus`), one of four forms
  height?: "auto" | Scrollport
  virtual?: TableVirtualLike
  drag?: DragLike  // The drag engine of the board layout: `drag` from `basalt-ui/ui/sortable-list`
```

`DataTableInstance`, `DataTableProps`, `Scrollport` import from `basalt-ui/table`: `import type { DataTableInstance, DataTableProps, Scrollport } from 'basalt-ui/table'`.

`DetailHost`, `DragLike` import from `basalt-ui`: `import type { DetailHost, DragLike } from 'basalt-ui'`.

## Example

```tsx
<DataTable table={t} height="fill" />
```
