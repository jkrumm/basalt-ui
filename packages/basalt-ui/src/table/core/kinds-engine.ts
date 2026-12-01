/**
 * The engine column of a kind: accessor, sort and filter wiring on the module-scope feature set,
 * no cell (the parts render `spec.render`). `useDataTable` maps each kind column through it, keyed
 * on id and kind; per-render closures stay on the spec, read through a latest-ref by the parts.
 */
import { createColumnHelper } from '@tanstack/react-table'
import type { ColumnDef, RowData } from '@tanstack/react-table'
import type { SortFnName, TableEngineFeatures } from './features'
import { isAbsent } from './kinds-cells'
import type { KindSpec, SortRule } from './kinds-spec'
import type { Format } from '../../core/format'

export type EngineColumn<T extends RowData> = ColumnDef<TableEngineFeatures, T, unknown>

/** A kind's text sort: the engine's own `alphanumeric` compares code units, so `ä` lands after `z`. */
const compareText = (a: unknown, b: unknown, format: Format): number =>
  format.compare(String(a), String(b))

/** The comparator a rule needs from us, or `undefined` where the engine's registered function stands. */
function comparatorOf(sort: NonNullable<SortRule>) {
  if ('compare' in sort) return sort.compare
  return sort.fn === 'alphanumeric' ? compareText : undefined
}

export function engineColumn<T extends RowData>(
  spec: KindSpec<T>,
  format: Format,
): EngineColumn<T> {
  const helper = createColumnHelper<TableEngineFeatures, T>()
  const sort = spec.sort
  const absent = spec.absent ?? isAbsent
  const compare = sort === null ? undefined : comparatorOf(sort)
  const sortFn =
    sort === null
      ? {}
      : compare !== undefined
        ? {
            sortFn: (
              a: { getValue(id: string): unknown },
              b: { getValue(id: string): unknown },
              id: string,
            ) => compare(a.getValue(id), b.getValue(id), format),
          }
        : { sortFn: (sort as { fn: SortFnName }).fn }
  // Absent is `undefined` for the engine, so `sortUndefined: 'last'` applies to `null` too.
  const read = (row: T): unknown => {
    const value = spec.value(row)
    return absent(value) ? undefined : value
  }
  return helper.accessor(read, {
    id: spec.id,
    header: spec.header,
    enableSorting: sort !== null,
    sortUndefined: 'last',
    ...sortFn,
    enableColumnFilter: spec.filter !== null,
    ...(spec.filter === 'contains' ? { filterFn: 'includesString' as const } : {}),
    // Search reads every column with a search text (all but `spark` and `actions`), through the
    // table's `globalFilterFn`, which matches what the cell shows as well as the stored value.
    enableGlobalFilter: spec.search !== undefined,
    enableHiding: spec.pin === null,
    meta: { kind: spec.kind },
  }) as EngineColumn<T>
}
