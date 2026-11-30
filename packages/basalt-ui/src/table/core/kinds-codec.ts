/**
 * `c.codec`: the table's state schema read off its column list, so the URL holds only what the
 * columns hold and no second list can drift from them (docs/v3/concepts/data-table.md section 4).
 * The URL grammar over it is `core/codec`; this module owns the descriptor.
 */
import type { ColumnKeys, KindColumn, TableRequest } from '../contract'
import { specOf } from './kinds-spec'
import type { KindName, KindSpec } from './kinds-spec'

/**
 * An own cell in a codec, named by its filter so the URL operator still comes from the schema:
 * `cell` sorts only, `cell:text` and `cell:multi` match its text, `cell:range` is a number range and
 * `cell:days` a range of calendar days (a `Date` value with a picker).
 */
export type CellCodecKind = 'cell' | 'cell:text' | 'cell:multi' | 'cell:range' | 'cell:days'

/** Kinds a codec holds: every kind that has a value in state, an own cell by its filter. */
export type CodecKind = Exclude<KindName, 'actions' | 'cell'> | CellCodecKind

/** URL grammar v1 has defaults for the sort and the page size only. */
export type CodecOptions<K extends ColumnKeys = ColumnKeys> = {
  defaults?: Pick<Partial<TableRequest<K>>, 'sort' | 'pageSize'>
  prefix?: string
}

/** What `c.codec` returns: each column's codec kind, and a status column's options. */
export type TableSchema<K extends ColumnKeys = ColumnKeys> = {
  readonly kinds: Readonly<Record<string, CodecKind>>
  /** A status column's options: a decoded filter or rank keeps only these. */
  readonly options: Readonly<Record<string, readonly string[]>>
  readonly defaults: Partial<TableRequest>
  readonly prefix: string | undefined
  /** Type only: the column keys the schema was read from. */
  readonly __keys?: K
}

/** The codec kind a built column answers to: its kind, an own cell by its filter. */
export function codecKindOf<T>(spec: KindSpec<T>): CodecKind | null {
  if (spec.kind === 'actions') return null
  if (spec.kind !== 'cell') return spec.kind
  if (spec.filter === 'contains') return 'cell:text'
  if (spec.filter === 'anyOf') return 'cell:multi'
  if (spec.filter === 'range') return spec.day === true ? 'cell:days' : 'cell:range'
  return 'cell'
}

export function codec<K extends ColumnKeys, T>(
  columns: readonly KindColumn<T, string, string>[],
  o?: CodecOptions<K>,
): TableSchema<K> {
  const kinds: Record<string, CodecKind> = {}
  const options: Record<string, readonly string[]> = {}
  for (const column of columns) {
    const spec = specOf(column)
    const kind = codecKindOf(spec)
    if (kind === null) continue
    kinds[spec.id] = kind
    if (spec.kind === 'status' && spec.options !== undefined) options[spec.id] = spec.options
  }
  return {
    kinds,
    options,
    defaults: (o?.defaults ?? {}) as Partial<TableRequest>,
    prefix: o?.prefix,
  }
}
