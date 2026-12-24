/**
 * Which unit-suite process runs first. A run that failed leaves the files of its failed process behind; the next run
 * starts with the processes that hold any of them, so a fix is proven in one process (seconds) before the rest of
 * the suite (minutes) runs. The order is the only thing it changes: every file still runs in the same run.
 */

/**
 * The repo-wide sweeps: they judge the tree (records, pins, catalogues, budgets), so almost any change can turn them
 * red, and they are what a red unit run most often names. Each takes seconds. They run in one process of their own in
 * front of the suite, so that red is known in seconds, not after the minutes of the chunks before it.
 */
export const SWEEPS_FIRST: readonly string[] = [
  'apps/marketing/scripts/articles.test.ts',
  'apps/marketing/scripts/proof.test.ts',
  'apps/playground-astro/scripts/matrix.test.ts',
  'packages/basalt-ui/scripts/check-budgets/build-cache.test.ts',
  'packages/basalt-ui/scripts/check-budgets/tokens.test.ts',
  'packages/basalt-ui/scripts/check-contract-frozen.test.ts',
  'packages/basalt-ui/scripts/check-coverage.test.ts',
  'packages/basalt-ui/scripts/check-grace.test.ts',
  'packages/basalt-ui/scripts/mdx-island-cost.test.ts',
  'packages/basalt-ui/scripts/part-docs.test.ts',
  'packages/basalt-ui/src/charts/parts/chart-card.test.tsx',
  'packages/basalt-ui/src/core/messages/messages.coverage.test.ts',
  'packages/basalt-ui/src/core/messages/messages.literals.test.ts',
  'packages/basalt-ui/src/surfaces.type-guard.test.ts',
  'packages/basalt-ui/src/ui/input.guard.test.ts',
  'packages/basalt-ui/src/vite/installed-sheets.test.ts',
  'scripts/check-fast.test.ts',
  'scripts/unit-select.test.ts',
  'tests/surfaces-coverage.test.ts',
]

/**
 * The processes in the order they start: the sweeps' one in front of `groups`, then whatever holds a failed file of
 * the last run ahead of both (`failedFirst`).
 */
export function orderGroups(
  sweeps: string[],
  groups: string[][],
  failedFiles: ReadonlySet<string>,
): string[][] {
  return failedFirst(sweeps.length > 0 ? [sweeps, ...groups] : groups, failedFiles)
}

/** The groups holding a file of `failedFiles` first, each part in its own order. */
export function failedFirst(groups: string[][], failedFiles: ReadonlySet<string>): string[][] {
  if (failedFiles.size === 0) return groups
  const hit = (group: string[]): boolean => group.some((file) => failedFiles.has(file))
  return [...groups.filter(hit), ...groups.filter((group) => !hit(group))]
}

/**
 * The files the run's path arguments name: a file, or every file under a folder; no argument is every file. An argument
 * that names none throws, so a typo never turns into a green run of nothing.
 */
export function underPaths(files: readonly string[], paths: readonly string[]): string[] {
  if (paths.length === 0) return [...files]
  const roots = paths.map((path) => path.replace(/^\.\//, '').replace(/\/+$/, ''))
  const under = (file: string, root: string): boolean =>
    file === root || file.startsWith(`${root}/`)
  for (const root of roots) {
    if (!files.some((file) => under(file, root)))
      throw new Error(`unit-test.ts: no unit test file under ${root}`)
  }
  return files.filter((file) => roots.some((root) => under(file, root)))
}

/**
 * The names among `names` that hold the memory of the runs called `stem`: the whole run's file and each part's. The
 * parts of one run share a checkout on the mini, so each writes a file of its own.
 */
export function memoryFiles(names: readonly string[], stem: string): string[] {
  return names.filter(
    (name) => name.startsWith(stem) && /^(\.\d+of\d+)?\.json$/.test(name.slice(stem.length)),
  )
}

/** The stored file list: anything that is not an array of strings is no memory of a failure. */
export function parseFailedFiles(raw: string): Set<string> {
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return new Set()
    return new Set(value.filter((file): file is string => typeof file === 'string'))
  } catch {
    return new Set()
  }
}
