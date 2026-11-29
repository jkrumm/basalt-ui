/**
 * `c.codec`: the table's state schema as ids and kinds only, so it can sit at module scope while
 * the columns and their closures arrive at render (docs/v3/concepts/data-table.md section 4). The
 * URL grammar over it is `core/codec`; this module owns the descriptor and the dev check that the
 * descriptor and the rendered columns agree.
 */
import type { KindColumn, TableRequest } from '../contract'
import { KIND_DEFAULTS, specOf } from './kinds-spec'
import type { KindName, KindSpec } from './kinds-spec'

/**
 * An own cell in a codec, named by its filter so the URL operator still comes from the schema:
 * `cell` sorts only, `cell:text` and `cell:multi` match its text, `cell:range` is a number range and
 * `cell:days` a range of calendar days (a `Date` value with a picker).
 */
export type CellCodecKind = 'cell' | 'cell:text' | 'cell:multi' | 'cell:range' | 'cell:days'

/** Kinds a codec may name: every kind that has a value in state, an own cell by its filter. */
export type CodecKind = Exclude<KindName, 'actions' | 'cell'> | CellCodecKind

export type CodecOptions = { defaults?: Partial<TableRequest>; prefix?: string }

/** What `c.codec` returns: ids and kinds only. */
export type TableSchema<
  M extends Readonly<Record<string, CodecKind>> = Readonly<Record<string, CodecKind>>,
> = {
  readonly kinds: M
  readonly defaults: Partial<TableRequest>
  readonly prefix: string | undefined
}

const CELL_CODEC_KINDS: readonly CellCodecKind[] = [
  'cell',
  'cell:text',
  'cell:multi',
  'cell:range',
  'cell:days',
]

const CODEC_KINDS: readonly string[] = [
  ...(Object.keys(KIND_DEFAULTS) as KindName[]).filter((k) => k !== 'actions' && k !== 'cell'),
  ...CELL_CODEC_KINDS,
]

/** The codec kind a built column answers to: its kind, an own cell by its filter. */
export function codecKindOf<T>(spec: KindSpec<T>): string {
  if (spec.kind !== 'cell') return spec.kind
  if (spec.filter === 'contains') return 'cell:text'
  if (spec.filter === 'anyOf') return 'cell:multi'
  if (spec.filter === 'range') return spec.day === true ? 'cell:days' : 'cell:range'
  return 'cell'
}

export function codec<const M extends Readonly<Record<string, CodecKind>>>(
  kinds: M,
  o?: CodecOptions,
): TableSchema<M> {
  if (process.env.NODE_ENV !== 'production') {
    for (const [id, kind] of Object.entries(kinds)) {
      if (!CODEC_KINDS.includes(kind)) {
        throw new Error(
          `basalt-ui/table: c.codec id "${id}" has kind ${JSON.stringify(kind)}, not a value kind`,
        )
      }
    }
    for (const sort of o?.defaults?.sort ?? []) {
      if (!Object.hasOwn(kinds, sort.id)) {
        throw new Error(
          `basalt-ui/table: c.codec default sort names "${sort.id}", which the codec does not list`,
        )
      }
    }
  }
  return { kinds, defaults: o?.defaults ?? {}, prefix: o?.prefix }
}

/**
 * Dev check that a codec and the rendered columns agree: an id absent from `columns`, or listed
 * under another kind, throws. The parts call it when the columns change; production skips it.
 */
export function checkSchema<T>(schema: TableSchema, columns: readonly KindColumn<T>[]): void {
  if (process.env.NODE_ENV === 'production') return
  const byId = new Map(columns.map((column) => [column.id, codecKindOf(specOf(column))]))
  for (const [id, kind] of Object.entries(schema.kinds)) {
    const actual = byId.get(id)
    if (actual === undefined) {
      throw new Error(
        `basalt-ui/table: c.codec lists "${id}", but no column has that id (columns: ${[...byId.keys()].join(', ')})`,
      )
    }
    if (actual !== kind) {
      throw new Error(
        `basalt-ui/table: c.codec lists "${id}" as ${kind}, but the column is ${actual}`,
      )
    }
  }
}
