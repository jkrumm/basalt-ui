---
name: TableToolbar
use when: 'a data table needs search, filters or saved views above it'
never when: 'the table is small and fixed (omit the toolbar), or the page owns the filters in a `FilterSet`'
instead: [FilterSet, DataTable]
subpath: basalt-ui/table
peers: []
slots: [table-display-reach, table-filter-add, table-filters-sheet, table-toolbar]
---

# TableToolbar

The toolbar of a table: the saved views as tabs with Edit view, then search, filters, chips and
display. A list page whose `PageBar` holds the views, search and filter (`useTableViews`) draws no toolbar.

## Signature

```ts
TableToolbar<T>({ table: instance, view, views, onExport, unsavedDot, }: { table: DataTableInstance<T>; view?: ViewParam; views?: boolean; onExport?: () => void; unsavedDot?: boolean; }): ReactElement
  table: DataTableInstance<T>
  view?: ViewParam  // Binds the applied view's id to the route's own search; the table keeps it in memory when omitted
  views?: boolean  // Draws the saved views; `false` where the page's `PageBar` holds them
  onExport?: () => void  // Draws Export in the views' menu and panel; the app writes the file
  unsavedDot?: boolean  // The dot on a saved view's tab while it has unsaved changes
```

`DataTableInstance`, `ViewParam` import from `basalt-ui/table`: `import type { DataTableInstance, ViewParam } from 'basalt-ui/table'`.

## Example

```tsx
<TableToolbar table={t} />
<DataTable table={t} />
```
