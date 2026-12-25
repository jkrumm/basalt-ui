/**
 * Where a project keeps Playwright, one answer for `shot` and `doctor`: the directory itself (and what
 * it resolves above it), else a workspace package that declares it (an `e2e/` package under an
 * isolated linker, where an app resolves nothing it does not declare).
 */
import { resolve } from 'node:path'

import { collectWorkspacePackages, findRepoRoot } from './project'
import { hasDependency } from './source-text'

/** In the order tried: `@playwright/test` re-exports `chromium`, and an e2e package declares only it. */
const NAMES = ['playwright', '@playwright/test', 'playwright-core']

/** The packages of the nearest workspace at or above `cwd` (inside the git repo) that declare Playwright. */
function workspaceHomes(cwd: string): string[] {
  const top = findRepoRoot(cwd)
  for (let at = cwd; ; at = resolve(at, '..')) {
    const walk = collectWorkspacePackages(at)
    if (walk.hasWorkspacesField) {
      return walk.packages
        .map((pkg) => pkg.dir)
        .filter((dir) => NAMES.some((name) => hasDependency(dir, name)))
    }
    if (at === top || at === resolve(at, '..')) return []
  }
}

/** The first non-null `probe` over every home and package name, with the directory that answered. */
export function findPlaywright<T>(
  cwd: string,
  probe: (dir: string, name: string) => T | null,
): { found: T; dir: string } | null {
  const from = resolve(cwd)
  const search = (dir: string): { found: T; dir: string } | null => {
    for (const name of NAMES) {
      const found = probe(dir, name)
      if (found !== null) return { found, dir }
    }
    return null
  }
  const own = search(from)
  if (own !== null) return own
  for (const dir of workspaceHomes(from)) {
    const hit = search(dir)
    if (hit !== null) return hit
  }
  return null
}
