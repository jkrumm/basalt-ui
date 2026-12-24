/**
 * Lets `make check-fast` skip `check-build` when the last green one already built this tree: the stamp is a hash of the
 * content of what the build reads and of what it left (the package's dist and llms.txt), never of times or commits. A dist
 * that was deleted, edited or rebuilt from another tree builds again, and CI always builds.
 *
 *   bun scripts/build-stamp.ts --fresh    exit 0 and say so: nothing to build; exit 1: build
 *   bun scripts/build-stamp.ts --begin    first line of check-build-stamped: drop the stamp, note the inputs the build starts from
 *   bun scripts/build-stamp.ts --commit   last line of a green check-build-stamped: write the stamp
 *
 * The inputs were traced from the reads of every command of check-build, the gen-check target's included. A build step that
 * starts to read a path outside `INPUTS`, or one of `IGNORED`, has to move it here: until then its change skips.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const PACKAGE = 'packages/basalt-ui'

/** Git pathspecs of what the build reads. node_modules stands in the lockfile. */
export const INPUTS = [
  PACKAGE,
  // gen-recipes and gen-docs read the playground's sources, its tests included
  'apps/playground/src',
  'scripts/build-stamp.ts',
  'Makefile',
  'package.json',
  'bun.lock',
  'bunfig.toml',
  'tsconfig.json',
  'tsconfig.base.json',
  '.oxlintrc.json',
  '.oxfmtrc.json',
  '.oxfmtignore',
]

/** Paths of the package no build step opens: tests, changie fragments, the budget raises and prose no gate reads. */
export const IGNORED = [
  /^packages\/basalt-ui\/(tests?|\.changes)\//,
  /^packages\/basalt-ui\/(src|scripts)\/.*\.(test|type-test|type-guard)\.tsx?$/,
  /^packages\/basalt-ui\/scripts\/check-budgets\/raises\//,
  /^packages\/basalt-ui\/(AGENTS|CHANGELOG|MAINTAINING|README)\.md$/,
]

/** What the build leaves and a later step reads. */
export const OUTPUTS = [`${PACKAGE}/dist`, `${PACKAGE}/llms.txt`]

const STAMP = 'node_modules/.cache/check-build/stamp.json'
const PENDING = 'node_modules/.cache/check-build/pending'

function hashFiles(root: string, paths: readonly string[], seed: string): string {
  const hash = createHash('sha256').update(seed)
  for (const path of paths.toSorted()) {
    const content = readFileSync(join(root, path))
    hash.update(`\0${path}\0${content.length}\0`).update(content)
  }
  return hash.digest('hex')
}

/** The hash of the inputs as the working tree holds them: tracked and new files, never ignored ones. */
export function inputHash(root: string): string {
  const out = spawnSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...INPUTS],
    { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  )
  if (out.status !== 0) throw new Error(`git ls-files: ${out.stderr}`)
  const paths = [...new Set(out.stdout.split('\0'))].filter(
    (p) => p !== '' && !IGNORED.some((skip) => skip.test(p)) && existsSync(join(root, p)),
  )
  return hashFiles(root, paths, Bun.version)
}

/** The hash of the outputs, or undefined when one of them is missing. */
export function outputHash(root: string): string | undefined {
  if (OUTPUTS.some((path) => !existsSync(join(root, path)))) return undefined
  const paths = OUTPUTS.flatMap((path) => {
    if (!path.endsWith('/dist')) return [path]
    return readdirSync(join(root, path), { recursive: true, withFileTypes: true })
      .filter((entry) => !entry.isDirectory())
      .map((entry) => join(entry.parentPath, entry.name).slice(root.length + 1))
  })
  return hashFiles(root, paths, '')
}

export function begin(root: string): void {
  rmSync(join(root, STAMP), { force: true })
  mkdirSync(dirname(join(root, PENDING)), { recursive: true })
  writeFileSync(join(root, PENDING), inputHash(root))
}

/** The inputs are the ones the build started from: a file edited while it ran builds again. */
export function commit(root: string): void {
  const inputs = readFileSync(join(root, PENDING), 'utf8')
  const outputs = outputHash(root)
  if (outputs !== undefined) writeFileSync(join(root, STAMP), JSON.stringify({ inputs, outputs }))
  rmSync(join(root, PENDING), { force: true })
}

export function fresh(root: string, env: NodeJS.ProcessEnv = process.env): boolean {
  if (env['CI'] || !existsSync(join(root, STAMP))) return false
  const stamp = JSON.parse(readFileSync(join(root, STAMP), 'utf8')) as {
    inputs: string
    outputs: string
  }
  return stamp.inputs === inputHash(root) && stamp.outputs === outputHash(root)
}

if (import.meta.main) {
  const root = resolve(import.meta.dirname, '..')
  const [verb] = process.argv.slice(2)
  if (verb === '--begin') begin(root)
  else if (verb === '--commit') commit(root)
  else if (verb === '--fresh') {
    if (!fresh(root)) process.exit(1)
    console.log('check-build: skipped, its inputs and the built dist match the last green build')
  } else throw new Error('build-stamp: --fresh, --begin or --commit')
}
