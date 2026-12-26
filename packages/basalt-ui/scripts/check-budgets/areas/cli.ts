/**
 * Area: cli — non-test lines of the `basalt-ui` CLI (`src/cli/**`).
 */
import { join } from 'node:path'

import { PKG_ROOT, totalLines, walkFiles } from '../lib'
import type { RowDef } from '../lib'

export const rows: readonly RowDef[] = [
  {
    id: 'cli-lines',
    order: 110,
    label: 'CLI non-test lines (src/cli/**)',
    ceiling: 23760,
    measure: () =>
      totalLines(
        walkFiles(join(PKG_ROOT, 'src/cli'), /\.tsx?$/).filter((p) => !/\.test\.tsx?$/.test(p)),
      ),
  },
]
