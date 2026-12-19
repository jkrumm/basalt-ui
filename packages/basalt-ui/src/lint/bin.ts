/**
 * Where a project's own tool binary lives, and which command lints and formats. A leaf module:
 * `basalt-ui lint` and `doctor`'s seeded check both resolve the linter through it, so the check runs
 * what the verb runs.
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

/** The first `node_modules/.bin/<name>` found from each declared root (and the install root) upward. */
export function findBin(
  project: { root: string; roots: readonly (readonly [string, unknown])[] },
  name: string,
): string | null {
  const starts = [...project.roots.map(([r]) => resolve(project.root, r)), project.root]
  for (const start of starts) {
    for (let at = start; ; at = dirname(at)) {
      const path = resolve(at, 'node_modules/.bin', name)
      if (existsSync(path)) return path
      if (at === project.root || dirname(at) === at) break
    }
  }
  return null
}

let readVersion: string | null | undefined

/** `bun --version` of the `bun` on PATH, read once per process; null without one. */
export function bunVersion(): string | null {
  if (readVersion === undefined) {
    const run = spawnSync('bun', ['--version'], { encoding: 'utf8' })
    readVersion = run.status === 0 ? run.stdout.trim() : null
  }
  return readVersion
}

/** Bun 1.5 ships `bun lint` and `bun fmt`; an older Bun runs the project's oxlint and oxfmt. */
export function bunLints(version: string | null = bunVersion()): boolean {
  const match = /^(\d+)\.(\d+)/.exec(version ?? '')
  if (match === null) return false
  const [major, minor] = [Number(match[1]), Number(match[2])]
  return major > 1 || (major === 1 && minor >= 5)
}

/** The tools `bun lint` and `bun fmt` replace: under Bun 1.5 `init` installs none and `doctor` pins none. */
export const BUN_REPLACES: readonly string[] = ['oxlint', 'oxfmt']

/** How to run the linter: `args` go in front of the oxlint-style flags and paths. */
export type LintCommand = { tool: 'bun' | 'oxlint'; bin: string; args: readonly string[] }

/** The formatter's arguments under Bun 1.5; `--no-script` runs the built-in, never a `fmt` script. */
export const BUN_FMT_ARGS = ['fmt', '--no-script'] as const

/** `bun lint` on Bun 1.5 or newer, else the project's own oxlint; null when neither resolves. */
export function lintCommand(
  project: { root: string; roots: readonly (readonly [string, unknown])[] },
  version: string | null = bunVersion(),
): LintCommand | null {
  if (bunLints(version)) return { tool: 'bun', bin: 'bun', args: ['lint', '--no-script'] }
  const bin = findBin(project, 'oxlint')
  return bin === null ? null : { tool: 'oxlint', bin, args: [] }
}

/**
 * `--ignore-path` replaces stylelint's own `.stylelintignore`, as `basalt-ui lint` passes oxlint none:
 * a file the app lists there is linted anyway and `doctor` reports the file. Nothing writes this path.
 */
export const STYLELINT_IGNORE_ARGS = ['--ignore-path', '.basalt/stylelintignore'] as const

/** The v3 lane's oxlint config in an `extends` list: the generated `.oxlintrc.basalt.json` or the shipped app preset. */
export const v3LaneEntry = (entries: unknown): string | undefined =>
  [entries]
    .flat()
    .find((e): e is string => /(?:\.oxlintrc\.basalt|oxlint-app)\.json$/.test(String(e)))
