/**
 * Area: docs — spec prose (docs/*.md, non-archive).
 */
import { join } from 'node:path'

import { REPO_ROOT, totalLines } from '../lib'
import type { RowDef } from '../lib'

export const rows: readonly RowDef[] = [
  {
    id: 'spec-prose',
    order: 90,
    label: 'spec prose (docs/*.md, non-archive)',
    ceiling: 2432,
    measure: () => {
      const dir = join(REPO_ROOT, 'docs')
      const glob = new Bun.Glob('*.md')
      const specs = [...glob.scanSync({ cwd: dir, onlyFiles: true })].map((rel) => join(dir, rel))
      return totalLines(specs)
    },
  },
]
