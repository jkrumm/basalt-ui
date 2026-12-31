/**
 * ./table — `DataTable`: a data table over @tanstack/react-table v9, drawn with `ui/*` primitives.
 * The kind column factory (`col`), a `useDataTable` hook that owns the request, selection and view
 * state, and the parts `DataTable` composes (toolbar, body, pager, bulk bar). No TanStack hook,
 * feature or row-model symbol leaves this subpath.
 *
 * It runs on @tanstack/react-table ~9.3.1 and Base UI (the `col` kinds render `ui/*` primitives),
 * both dependencies of the package.
 */

// The kind column factory (docs/v3/concepts/data-table.md section 5).
export { col } from './core/kinds'
export type { CellOptions, ColumnHeader } from './core/kinds'
// The parts an own cell (`c.cell`) draws with.
export { CellMeta, CellStack } from './core/cell-parts'
export type { CellMetaItem, CellMetaProps, CellStackProps } from './core/cell-parts'
export { DataTable } from './parts/data-table'
export { useDataTable } from './use-data-table'

// The parts `DataTable` composes: a bespoke layout takes the ones it wants (rung 3).
export { TableToolbar } from './parts/toolbar'
export { useTableViews } from './parts/views'
export type { TableViewsOptions, TableViewsResult, ViewParam } from './parts/views'
export { DataTableBody } from './parts/body'
export { TablePager } from './parts/pager'
export { BulkBar } from './parts/bulk-bar'
export type { BulkBarProps } from './parts/bulk-bar'
export type { Action } from '../core/action'
// What a cell's `tint`, a header's `tone` and a status column's `tone` return.
export type { Tone } from '../core/ports'

// The URL bridge: `field.composite(tableCodec(c.codec(columns)))` carries a table as one field.
export { tableCodec } from './core/codec'
export type { TableCodec, TableCodecOptions } from './core/codec'
export type { CodecKind, CodecOptions, TableSchema } from './core/kinds'

// The contract types (docs/v3/concepts/data-table.md section 4).
export type {
  BulkTarget,
  ColumnIdOf,
  ColumnKeysOf,
  DataTableInstance,
  DataTableProps,
  DateRangeLike,
  Facets,
  FilterModel,
  KindColumn,
  Mode,
  PageFilter,
  PageFilters,
  RowState,
  RowTone,
  Scrollport,
  Selection,
  StateHandle,
  TableDisplay,
  TableEscape,
  TableGroupHead,
  TableRequest,
  TableState,
  Totals,
  UseDataTable,
  View,
  ViewStore,
  Aggregate,
  CardSlot,
  Priority,
  RowHeight,
  BuiltinLayout,
  TableLayoutSpec,
  TableLayoutView,
} from './contract'
