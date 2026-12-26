/**
 * Area: playground — route files in `apps/playground/src/routes/**`.
 */
import { join, sep } from 'node:path'

import { REPO_ROOT, walkFiles } from '../lib'
import type { RowDef } from '../lib'

export const rows: readonly RowDef[] = [
  {
    id: 'playground-routes',
    order: 100,
    label: 'playground route files (apps/playground/src/routes/**, less routes/cycle/, kit/, ref/)',
    ceiling: 15,
    // routes/cycle/ is cycle evidence (docs/v3/CYCLES.md), routes/kit/ the reference gallery and
    // routes/ref/ the reference pages: none is demo sprawl.
    measure: () =>
      walkFiles(join(REPO_ROOT, 'apps/playground/src/routes'), /\.tsx?$/).filter(
        (path) =>
          !['cycle', 'kit', 'ref'].some((dir) =>
            path.startsWith(join(REPO_ROOT, 'apps/playground/src/routes', dir) + sep),
          ),
      ).length,
  },
]
