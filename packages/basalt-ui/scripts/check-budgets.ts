/**
 * The numeric ceilings, enforced as one gate: public symbols, published subpaths, shipped rule
 * lines, spec prose, playground routes, the CLI's line count, the v3 provider's first-paint bytes.
 *
 * This file is the entry only. Rows live one file per area in `check-budgets/areas/` (a new lane
 * adds its own file; `check-budgets/index.ts` finds it by scanning the directory). Ceilings only go
 * down: a row's ceiling is its literal plus the `by` of its raise files (`check-budgets/raises/<row id>/<name>.json`,
 * one file per raise, so concurrent raises never share a line).
 * A byte row fails only more than 128 bytes over its ceiling (`~` marks a row inside that headroom); a
 * count is held exactly, and `check-budgets/ratchet.ts` compares each
 * with `origin/master` and refuses a rise that no new raise file covers, or whose file names no reason, or names argo with no plan row.
 *
 * Every number prints beside its ceiling, in row order, before any exit. The default exits 1 on any
 * breach and is the gate: root `pre` runs it as `bun run check-budgets`. `--report` prints the same
 * table and exits 0 unconditionally. `--write` creates the raise file of every row over its limit (a
 * byte row: the growth plus 128), with a `reason` the author fills.
 *
 * `--fold` moves every raise file into the literal it raised and deletes it (`check-budgets/fold.ts`): no
 * ceiling moves, and it measures nothing. Run before a release.
 *
 * Usage: bun packages/basalt-ui/scripts/check-budgets.ts [--report] [--write] [--fold]
 *
 * Importable without running: `runBudgets` is the tested seam
 * (`check-budgets/*.test.ts`); the CLI half runs only under `import.meta.main`.
 */
import { join } from 'node:path'

import { logRun } from './check-budgets/build-cache'
import { runBudgets } from './check-budgets/index'

export { runBudgets }
export type { RunBudgetsOptions } from './check-budgets/index'

if (import.meta.main && process.argv.includes('--fold')) {
  const { areaFiles } = await import('./check-budgets/index')
  const { runFold } = await import('./check-budgets/fold')
  process.exit(await runFold({ files: areaFiles(join(import.meta.dir, 'check-budgets/areas')) }))
} else if (import.meta.main) {
  const code = await runBudgets({
    reportOnly: process.argv.includes('--report'),
    write: process.argv.includes('--write'),
  })
  logRun()
  process.exit(code)
}
