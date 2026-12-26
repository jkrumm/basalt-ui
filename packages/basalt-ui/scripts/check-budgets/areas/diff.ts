/**
 * Area: diff — the `./diff` subpath. The byte row counts the static closure only: the renderer
 * (`@pierre/diffs`), shiki and the grammars are lazy chunks a consumer pays for when a diff is shown.
 */
import { readSurface } from '../lib'
import type { RowDef } from '../lib'
import { reExportAll } from '../ui-bundle'
import { staticClosure } from './content'

export const rows: readonly RowDef[] = [
  {
    id: 'diff-symbols',
    order: 455,
    label: 'public value symbols, ./diff (exact, export-surface shard)',
    ceiling: 1,
    measure: () => readSurface()['./diff']?.length ?? 0,
  },
  {
    id: 'diff-subpath',
    unit: 'bytes',
    order: 456,
    label: 'diff, whole barrel static closure (gzip B minus base0, src/diff, peers bundled)',
    ceiling: 9216,
    measure: () => staticClosure(reExportAll({ diff: 'diff/index' })),
  },
]
