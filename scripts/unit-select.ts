#!/usr/bin/env bun
/**
 * Which unit tests a branch has to run locally ('make test-fast', the unit step of 'make check-fast').
 *
 * The build gate's files (scripts/build-gate.ts) are no unit tests and are never selected. The unit suite is ~590 files; master's and a pull request's CI runs both run all of it ('scripts/unit-test.ts'), and this selection ('--changed') is the
 * lead's own check, and 'make merge-guard' refuses a head without that green run. So the step only has to answer "did what this branch touched break the tests that
 * reach it", and it answers with two sets:
 *
 *   - the files 'bun test --changed=<merge base>' picks: bun's own module graph, the tests that import (directly or
 *     through any chain) a file the branch changed. That is the field-standard tool and needs no name heuristic;
 *   - the always-on set, for what an import graph cannot see: a test that READS files (docs, templates, the whole
 *     package parsed with ts-morph) or spawns a tool imports none of them. Every test outside 'apps/' and outside a
 *     'packages/basalt-ui/src/<folder>/' (the root 'tests/', 'scripts/', 'packages/basalt-ui/scripts' and
 *     'packages/basalt-ui/tests', 'tools/', the files directly in 'src/') is always on, so is every test of 'apps/' once the
 *     package changed (they import it by name, which resolves to dist, never to the changed src), so is a test of a
 *     'src/<folder>/' that lists a directory (it sweeps source files it never imports), so is every byte test ('bytes.test.ts', '*.bytes.test.ts') once
 *     a source file changed (it builds its probe itself), and so is any test whose
 *     text names a changed file by its file name ('styles.css', 'dim-floor.tsx') or the folder it sits in.
 *
 * The always-on set leaves out ONE kind of test: the slow ones (SLOW below, 8 s to 90 s each, ~240 s of the ~330 s the set
 * costs on the mini) whose duty is covered elsewhere in `make check-fast` (a script gate it runs) or reached by the graph
 * when the code they test changes (the CLI, the migration tools). They still run when --changed selects them or when their
 * text names a changed file or its last two folders ('fixtures/hook', 'src/cli'): the fixtures they read and the bins
 * they spawn are not imports.
 *
 * A change the graph cannot place (a dependency bump, the compiler config, the test preload, the unit scripts)
 * selects the whole suite. A `package.json` does so only through `INSTALL_FIELDS`; any other field selects like any
 * other file, and `exports` also like a source change of the package. A test that covers code the branch did not touch fails in the pull request's whole unit run, not here: that is
 * the price of the speed.
 *
 * Usage: 'bun scripts/unit-select.ts [--base <ref>]' prints the always-on files one per line on stdout, or 'all',
 * and the reasons on stderr. 'scripts/unit-test.ts --changed' is the caller.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

import { BUILD_GATE_MIB } from './build-gate'

/** A `package.json` edit reaches every test only through one of these: they decide what is installed, and with which bun. */
const INSTALL_FIELDS = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'overrides',
  'packageManager',
]

const PACKAGE_JSON = /(^|\/)package\.json$/

/** The top-level fields that differ between two texts of a `package.json`; null when one is missing or no JSON object. */
export function manifestFields(before: string | null, after: string | null): string[] | null {
  const parse = (text: string | null): Record<string, unknown> | null => {
    if (text === null) return null
    try {
      const value: unknown = JSON.parse(text)
      return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
    } catch {
      return null
    }
  }
  const a = parse(before)
  const b = parse(after)
  if (!a || !b) return null
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
    (key) => JSON.stringify(a[key]) !== JSON.stringify(b[key]),
  )
}

const PACKAGE = 'packages/basalt-ui/'
const SRC = PACKAGE + 'src/'

/** A change to any of these reaches every test: the whole suite runs. */
const EVERYTHING: readonly RegExp[] = [
  /^bun\.lock$/,
  /(^|\/)bunfig\.toml$/,
  /(^|\/)tsconfig[^/]*\.json$/,
  /^tests\/setup\//,
  /^scripts\/(unit-(test|select|order|parallelism)|build-gate)\.ts$/,
]

/**
 * Always-on tests that are left to the graph: each costs 8 s or more alone (timings 2026-11-18, mini under load), and its
 * real-tree duty is run by a script gate of 'make check-fast' (gen-oxlint --check)
 * or follows an import of the code it tests (the CLI, the migration tools, the release scripts, commitlint's config), or a path its text names.
 */
const SLOW: readonly RegExp[] = [
  /^tests\/oxlint-preset-smoke\.test\.ts$/,
  /^packages\/basalt-ui\/tests\/cli\//,
  /^packages\/basalt-ui\/scripts\/release-migrating\.test\.ts$/,
  /^commitlint\.config\.test\.ts$/,
  /^scripts\/(release|bump-issues)\.test\.ts$/,
]

/** A test that lists a directory sweeps files its imports never name (every message key read once, no raw hex). */
const SWEEPS = /\breaddirSync\b|\bglobSync\b|\bnew (?:Bun\.)?Glob\b/

/** A byte test bundles a probe with its own build: no import edge leads from the source it measures to the test. */
const BYTES = /[./]bytes\.test\.tsx?$/

/** File names shorter than this are too common to name a test's subject. */
const MIN_NAME = 6

export interface UnitSelection {
  /** 'all': run the whole suite. 'changed': the always-on files run whole, the rest through 'bun test --changed'. */
  mode: 'all' | 'changed'
  /** test files that run whole in 'changed' mode, repo-relative, sorted */
  always: string[]
  /** one line per decision, for the lead to read */
  reasons: string[]
}

/**
 * Tests whose subject an import graph cannot reach: everything but 'apps/', the folders of 'src/' and the SLOW ones.
 */
export function isAlwaysOn(test: string): boolean {
  if (test.startsWith('apps/') || SLOW.some((re) => re.test(test))) return false
  if (test.startsWith(SRC)) return !test.slice(SRC.length).includes('/')
  return true
}

export interface SelectInput {
  /** repo-relative paths changed on the branch (committed, staged, unstaged, untracked) */
  changed: readonly string[]
  /** every unit test file, repo-relative */
  tests: readonly string[]
  /** reads a test's text; called only for tests outside the always-on set, and only when a changed file needs it */
  read: (test: string) => string
  /** `manifestFields` of a changed `package.json` against the merge base */
  fields: (file: string) => string[] | null
}

const isTest = (file: string): boolean => /\.(test|spec)\.[cm]?[jt]sx?$/.test(file)

const whole = (why: string): UnitSelection => ({
  mode: 'all',
  always: [],
  reasons: ['whole suite: ' + why],
})

export function selectUnit({ changed, tests, read, fields }: SelectInput): UnitSelection {
  const trigger = changed.find((file) => EVERYTHING.some((re) => re.test(file)))
  if (trigger) return whole(trigger + ' changed')
  // an `exports` edit moves what an import by package name resolves to, which no graph edge shows
  let surface = false
  for (const file of changed) {
    if (!PACKAGE_JSON.test(file)) continue
    const differ = fields(file)
    if (!differ) return whole(file + ' is new, gone or unreadable')
    const install = differ.find((field) => INSTALL_FIELDS.includes(field))
    if (install) return whole(file + ' changed its ' + install)
    surface ||= differ.includes('exports')
  }

  const why = new Map<string, string>()
  for (const test of tests) if (isAlwaysOn(test)) why.set(test, '')

  // what a test's text can name: a changed file's name ('styles.css') or its folder ('test/fixtures/hook'): the last
  // two folders, never one folder alone ('src' would name every test)
  const names = new Map<string, string>()
  for (const file of changed) {
    if (isTest(file)) continue
    const parts = file.split('/')
    const name = parts.at(-1) ?? file
    if (name.length >= MIN_NAME && !name.startsWith('index.') && !names.has(name))
      names.set(name, file)
    const folder = parts.slice(-3, -1).join('/')
    if (folder.includes('/') && !names.has(folder)) names.set(folder, file)
  }
  if (names.size > 0) {
    for (const test of tests) {
      if (why.has(test)) continue
      const text = read(test)
      for (const [name, file] of names) {
        if (!text.includes(name)) continue
        why.set(test, 'names ' + file)
        break
      }
    }
  }
  // a src folder test that lists a directory reads source no graph edge or file name leads to
  const packageChanged =
    surface || changed.some((file) => file.startsWith(PACKAGE) && !isTest(file))
  if (packageChanged) {
    for (const test of tests) {
      if (test.startsWith(SRC) && !why.has(test) && SWEEPS.test(read(test)))
        why.set(test, 'lists a directory of the package')
    }
  }
  // any module of the package can grow a bundle a byte test measures, so a source change runs them all (a few seconds)
  if (surface || changed.some((file) => file.startsWith(SRC) && !isTest(file))) {
    for (const test of tests) {
      if (BYTES.test(test) && !why.has(test)) why.set(test, 'measures a bundle of the package')
    }
  }
  // 'apps/' tests import the package by name ('basalt-ui/charts'), which resolves to the gitignored dist, not to the src
  // files a branch changed: the graph never reaches them, so a package change runs them all (13 small files)
  if (packageChanged) {
    for (const test of tests) {
      if (test.startsWith('apps/') && !why.has(test))
        why.set(test, 'imports the package through dist')
    }
  }
  const files = [...why.keys()].toSorted()
  const named = files.filter((f) => why.get(f))
  return {
    mode: 'changed',
    always: files,
    reasons: [
      files.length -
        named.length +
        ' always-on files (outside apps/, the src/ folders and the slow ones)',
      ...named.map((f) => f + '  <- ' + why.get(f)),
    ],
  }
}

/** A `--changed` run as decided before it: the merge base and the files that run whole. */
export interface UnitPick {
  mergeBase: string
  always: readonly string[]
}

const SINCE = '--since'

/** The arguments that carry a pick to `scripts/unit-test.ts`; none for the whole suite. */
export function pickArgs(pick: UnitPick | null): string[] {
  return pick ? [SINCE, pick.mergeBase, ...pick.always] : []
}

/** The pick `pickArgs` wrote, read back: `--since <sha>` and every following word up to the next flag. */
export function parsePick(argv: readonly string[]): UnitPick | null {
  const flag = argv.indexOf(SINCE)
  if (flag === -1) return null
  const [mergeBase, ...rest] = argv.slice(flag + 1)
  if (!mergeBase || mergeBase.startsWith('--')) throw new Error(`${SINCE} needs a commit`)
  const next = rest.findIndex((word) => word.startsWith('--'))
  return { mergeBase, always: next === -1 ? rest : rest.slice(0, next) }
}

/**
 * The run's path arguments (`scripts/unit-order.ts` `underPaths`): the words that are neither a flag, nor the ref of
 * `--base`, nor part of a carried pick, whose commit and files would otherwise narrow the run to those files.
 */
export function pathArgs(argv: readonly string[]): string[] {
  const own = pickArgs(parsePick(argv))
  const rest = own.length > 0 ? argv.toSpliced(argv.indexOf(SINCE), own.length) : argv
  return rest.filter((arg, i) => !arg.startsWith('--') && rest[i - 1] !== '--base')
}

// ── CLI ───────────────────────────────────────────────────────────────────────────────────────────

function git(args: string[]): string | null {
  const r = spawnSync('git', args, { encoding: 'utf8' })
  return r.status === 0 ? r.stdout.trim() : null
}

/** `SelectInput.fields` for a working tree: the file at `mergeBase` against the file on disk. */
export const fieldsSince =
  (mergeBase: string) =>
  (file: string): string[] | null =>
    manifestFields(
      git(['show', `${mergeBase}:${file}`]),
      existsSync(file) ? readFileSync(file, 'utf8') : null,
    )

/** The merge base with 'base' and the paths changed since it, working tree and untracked files included. */
export function changedSince(base: string): { mergeBase: string; changed: string[] } | null {
  const mergeBase = git(['merge-base', base, 'HEAD'])
  if (!mergeBase) return null
  const changed = new Set<string>()
  for (const args of [
    ['diff', '--name-only', mergeBase],
    ['ls-files', '--others', '--exclude-standard'],
  ]) {
    for (const line of (git(args) ?? '').split('\n')) if (line) changed.add(line)
  }
  return { mergeBase, changed: [...changed] }
}

if (import.meta.main) {
  const flag = process.argv.indexOf('--base')
  const base = flag > -1 ? (process.argv[flag + 1] ?? 'origin/master') : 'origin/master'
  const root = git(['rev-parse', '--show-toplevel'])
  if (!root) {
    console.error('unit-select: not a git checkout')
    process.exit(2)
  }
  process.chdir(root)
  const since = changedSince(base)
  const tests = (git(['ls-files', '*.test.*', '*.spec.*']) ?? '')
    .split('\n')
    .filter(
      (f) =>
        f &&
        !(f in BUILD_GATE_MIB) &&
        !f.includes('/tests/layout/') &&
        !f.includes('/test/fixtures/'),
    )
  const selection: UnitSelection = since
    ? selectUnit({
        changed: since.changed,
        tests,
        read: (t) => readFileSync(t, 'utf8'),
        fields: fieldsSince(since.mergeBase),
      })
    : { mode: 'all', always: [], reasons: ['no merge base with ' + base] }
  console.error(selection.reasons.map((r) => 'unit-select: ' + r).join('\n'))
  console.log(selection.mode === 'all' ? 'all' : selection.always.join('\n'))
}
