/**
 * Area: agent — the shipped agent layer: rule lines in `agent/rules/*.md`.
 */
import { join } from 'node:path'

import { PKG_ROOT, totalLines, walkFiles } from '../lib'
import type { RowDef } from '../lib'

export const rows: readonly RowDef[] = [
  {
    id: 'rule-lines',
    order: 50,
    label: 'shipped rule lines (agent/rules/*.md)',
    ceiling: 295,
    measure: () => totalLines(walkFiles(join(PKG_ROOT, 'agent/rules'), /\.md$/)),
  },
]
