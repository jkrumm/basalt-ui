/**
 * Area: docs — spec prose (docs/*.md, non-archive).
 */
import { join } from 'node:path'

import { REPO_ROOT, totalLines } from '../lib'
import type { RowDef } from '../lib'

export const rows: readonly RowDef[] = [
  // 2480 -> 3166 (W1, V2-SPEC landed beside the live 1.x specs) -> 2663 (W4 archived CHARTS-SPEC) -> 2650 (W5 folded the kind law into the code) -> 2432 (W11 archived the argo learnings, closed STATUS).
  // Each wave that archives a 1.x spec lowers it by that spec's lines; a wave that must grow the
  // spec raises it deliberately, in the commit that spends the lines.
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
