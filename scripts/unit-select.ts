#!/usr/bin/env bun
/**
 * Which unit tests a branch has to run locally ('make test-fast', the unit step of 'make check-fast').
 *
 * The build gate's files (scripts/build-gate.ts) are no unit tests and are never selected. The unit suite is ~590 files; the batch and nightly CI runs run all of it ('scripts/unit-test.ts'); a pull request's CI run takes
 * the tests nearest to its change, and this selection ('--changed') is the lead's own check. So the step only has to answer "did what this branch touched break the tests that
 * reach it", and it answers with two sets:
 *
 *   - the tests that import (directly or through any chain) a changed file, over scripts/import-graph.ts, which holds
 *     every runtime edge bun's own module graph has (compared 2026-12-23) and also follows 'basalt-ui/*' to its source;
 *   - the always-on set, for what an import graph cannot see: a test that READS files (docs, templates, the whole
 *     package parsed with ts-morph) or spawns a tool imports none of them. Every test outside 'apps/' and outside a
 *     'packages/basalt-ui/src/<folder>/' (the root 'tests/', 'scripts/', 'packages/basalt-ui/scripts' and
 *     'packages/basalt-ui/tests', 'tools/', the files directly in 'src/') is always on, so is every test of 'apps/' once the
 *     package changed (they import it by name, which resolves to dist, never to the changed src), so is a test of a
 *     'src/<folder>/' that lists a directory (it sweeps source files it never imports; OWN_LISTINGS below names the
 *     three that list only directories they wrote), so is every byte test ('bytes.test.ts', '*.bytes.test.ts') once
 *     a source file changed (it builds its probe itself), and so is any test whose
 *     text names a changed file by its file name ('styles.css', 'dim-floor.tsx') or the folder it sits in.
 *
 * The always-on set leaves out ONE kind of test: the slow ones (SLOW below, 8 s to 90 s each, ~240 s of the ~330 s the set
 * costs on the mini) whose duty is covered elsewhere in `make check-fast` (a script gate it runs) or reached by the graph
 * when the code they test changes (the CLI, the migration tools, this selection). They still run when --changed selects them or when their
 * text names a changed file or its last two folders ('fixtures/hook', 'src/cli'): the fixtures they read and the bins
 * they spawn are not imports.
 *
 * "Changed" is measured against the proof of the last green run when there is one (scripts/unit-proof.ts): the files
 * that differ from the tree it ran, a rebase's foreign changes among them. It counts only when it covers the selection
 * from the merge base, that is every test of that one is in the proof or in the selection from the proof; otherwise,
 * and without a proof, the selection starts at the merge base. A `.changes/` fragment, a budget raise and Markdown are no
 * change of the package.
 *
 * A change the graph cannot place (a dependency bump, the compiler config, the test preload, the unit scripts)
 * selects the whole suite. A `package.json` does so only through `INSTALL_FIELDS`; any other field selects like any
 * other file, and `exports` also like a source change of the package. A test that covers code the branch did not touch fails in the pull request's whole unit run, not here: that is
 * the price of the speed.
 *
 * `scripts/unit-test.ts --changed` is the caller; with `--pick` it prints the files the next run would take.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { createImportGraph } from './import-graph'
import { readProof, snapshot } from './unit-proof'
import type { UnitProof } from './unit-proof'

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
  // the other preload of bunfig.toml and what it imports: every test process runs them
  /^apps\/playground\/scripts\/lingui-(preload|bun)\.ts$/,
  /^scripts\/(unit-(test|select|order|parallelism|proof)|import-graph|build-gate)\.ts$/,
]

/** This selection's own test: every module it tests is in EVERYTHING, and the files its text names are examples. */
const OWN_TEST = /^scripts\/unit-select\.test\.ts$/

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
  OWN_TEST,
]

/** A test that lists a directory sweeps files its imports never name (every message key read once, no raw hex). */
const SWEEPS = /\breaddirSync\b|\bglobSync\b|\bnew (?:Bun\.)?Glob\b/

/**
 * Tests that list only directories they wrote themselves, so the listing says nothing about the package: the graph picks
 * them, and beside it a change to a path given here, which they read or copy without importing it. A new one is added by hand.
 */
const OWN_LISTINGS: ReadonlyMap<string, readonly RegExp[]> = new Map([
  [SRC + 'cli/shot/film.test.ts', [/^packages\/basalt-ui\/src\/cli\/shot\//]],
  [SRC + 'cli/shot/shot.test.ts', [/^packages\/basalt-ui\/src\/cli\/shot\//]],
  [
    SRC + 'cli/init/init.test.ts',
    [
      /^packages\/basalt-ui\/(agent|configs|tests\/fixtures\/stock|src\/css|src\/cli)\//,
      /^(packages\/basalt-ui|apps\/playground)\/package\.json$/,
    ],
  ],
])

/** A byte test bundles a probe with its own build: no import edge leads from the source it measures to the test. */
const BYTES = /[./]bytes\.test\.tsx?$/

/** A release note, a budget raise or prose changes nothing a test of the package runs. */
const NOT_THE_PACKAGE = /(^|\/)(\.changes|raises|site-budget-raises)\/|\.md$/

const FRAGMENT = /(^|\/)\.changes\//

/** File names shorter than this are too common to name a test's subject. */
const MIN_NAME = 6

export interface UnitSelection {
  /** 'all': run the whole suite. 'changed': the always-on files, beside what the import graph reaches. */
  mode: 'all' | 'changed'
  /** the files the rules pick in 'changed' mode, repo-relative, sorted */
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
  /** file names more than one file of the repo has: they match by their last two path segments */
  repeated?: ReadonlySet<string>
}

const isTest = (file: string): boolean => /\.(test|spec)\.[cm]?[jt]sx?$/.test(file)

const whole = (why: string): UnitSelection => ({
  mode: 'all',
  always: [],
  reasons: ['whole suite: ' + why],
})

export function selectUnit({
  changed,
  tests,
  read,
  fields,
  repeated = new Set(),
}: SelectInput): UnitSelection {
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
    if (isTest(file) || FRAGMENT.test(file)) continue
    const parts = file.split('/')
    const base = parts.at(-1) ?? file
    const name = repeated.has(base) ? parts.slice(-2).join('/') : base
    if (base.length >= MIN_NAME && !base.startsWith('index.') && !names.has(name))
      names.set(name, file)
    const folder = parts.slice(-3, -1).join('/')
    if (folder.includes('/') && !names.has(folder)) names.set(folder, file)
  }
  if (names.size > 0) {
    for (const test of tests) {
      if (why.has(test) || OWN_TEST.test(test)) continue
      const text = read(test)
      for (const [name, file] of names) {
        if (!text.includes(name)) continue
        why.set(test, 'names ' + file)
        break
      }
    }
  }
  for (const [test, reads] of OWN_LISTINGS) {
    if (why.has(test) || !tests.includes(test)) continue
    const file = changed.find((path) => !isTest(path) && reads.some((re) => re.test(path)))
    if (file) why.set(test, 'reads ' + file)
  }
  // a src folder test that lists a directory reads source no graph edge or file name leads to
  const code = changed.filter((file) => !isTest(file) && !NOT_THE_PACKAGE.test(file))
  const packageChanged = surface || code.some((file) => file.startsWith(PACKAGE))
  if (packageChanged) {
    for (const test of tests) {
      if (!test.startsWith(SRC) || why.has(test) || OWN_LISTINGS.has(test)) continue
      if (SWEEPS.test(read(test))) why.set(test, 'lists a directory of the package')
    }
  }
  // any module of the package can grow a bundle a byte test measures, so a source change runs them all (a few seconds)
  if (surface || code.some((file) => file.startsWith(SRC))) {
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

/** The tests whose module graph holds a changed file; with a file gone, also those with an import that resolves to none. */
export function graphReached(
  root: string,
  tests: readonly string[],
  changed: readonly string[],
): string[] {
  const graph = createImportGraph(root)
  const reached = tests.map((test) => ({ test, files: graph.reach([test]) }))
  const gone = changed.some((file) => !existsSync(join(root, file)))
  const broken = new Set(gone ? graph.unresolved().map((edge) => edge.split(' -> ')[0] ?? '') : [])
  const hit = new Set(changed)
  return reached
    .filter(({ files }) => [...files].some((file) => hit.has(file) || broken.has(file)))
    .map(({ test }) => test)
}

/** The tests one diff selects: the rules of `selectUnit` and the import graph. */
export interface UnitDiff {
  /** 'all': `tests` is the whole suite */
  mode: 'all' | 'changed'
  tests: string[]
  reasons: string[]
}

/**
 * The run's selection: from the proof's tree when the proof covers what the merge base selects, else from the merge
 * base. `proved` is what a green run of it proves: the whole merge base selection.
 */
export function choose(
  base: UnitDiff,
  since: UnitDiff | null,
  proof: readonly string[],
): { run: UnitDiff; proved: string[]; incremental: boolean } {
  const proved = base.tests
  if (since?.mode === 'changed') {
    const covered = new Set([...proof, ...since.tests])
    if (proved.every((test) => covered.has(test))) return { run: since, proved, incremental: true }
  }
  return { run: base, proved, incremental: false }
}

/** A run as decided before it: the test files it takes. */
export interface UnitPick {
  tests: readonly string[]
}

const PICKED = '--picked'

/** The arguments that carry a pick to `scripts/unit-test.ts`; none for the whole suite. */
export function pickArgs(pick: UnitPick | null): string[] {
  return pick ? [PICKED, ...pick.tests] : []
}

/** The pick `pickArgs` wrote, read back: every word after `--picked` up to the next flag. */
export function parsePick(argv: readonly string[]): UnitPick | null {
  const flag = argv.indexOf(PICKED)
  if (flag === -1) return null
  const rest = argv.slice(flag + 1)
  const next = rest.findIndex((word) => word.startsWith('--'))
  return { tests: next === -1 ? rest : rest.slice(0, next) }
}

/**
 * The run's path arguments (`scripts/unit-order.ts` `underPaths`): the words that are neither a flag, nor the ref of
 * `--base`, nor part of a carried pick, whose files would otherwise narrow the run to those.
 */
export function pathArgs(argv: readonly string[]): string[] {
  const own = pickArgs(parsePick(argv))
  const rest = own.length > 0 ? argv.toSpliced(argv.indexOf(PICKED), own.length) : argv
  return rest.filter((arg, i) => !arg.startsWith('--') && rest[i - 1] !== '--base')
}

// ── the working tree ──────────────────────────────────────────────────────────────────────────────

/**
 * Every unit test file of `root`, the build gate's included, sorted: bun's own rule (no node_modules, no dot
 * directories) minus the bunfig's `pathIgnorePatterns`.
 */
export function listUnitTests(root: string): string[] {
  const bunfig = Bun.TOML.parse(readFileSync(join(root, 'bunfig.toml'), 'utf8')) as {
    test?: { pathIgnorePatterns?: string[] }
  }
  const ignored = (bunfig.test?.pathIgnorePatterns ?? []).map((pattern) => new Bun.Glob(pattern))
  const glob = new Bun.Glob('**/*{.test,_test,.spec,_spec}.{js,jsx,ts,tsx,mjs,cjs,mts,cts}')
  return [...glob.scanSync(root)]
    .filter((file) => !file.split('/').includes('node_modules'))
    .filter((file) => !ignored.some((pattern) => pattern.match(file)))
    .toSorted()
}

function git(root: string, args: string[]): string | null {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 })
  return r.status === 0 ? r.stdout.trim() : null
}

const lines = (out: string | null): string[] => (out ?? '').split('\n').filter(Boolean)

/** `SelectInput.fields` for a working tree: the file at `ref` against the file on disk. */
const fieldsSince =
  (root: string, ref: string) =>
  (file: string): string[] | null =>
    manifestFields(
      git(root, ['show', `${ref}:${file}`]),
      existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : null,
    )

/** The merge base with 'base' and the paths changed since it, working tree and untracked files included. */
function changedSince(root: string, base: string): { mergeBase: string; changed: string[] } | null {
  const mergeBase = git(root, ['merge-base', base, 'HEAD'])
  if (!mergeBase) return null
  const changed = new Set<string>([
    // --no-renames: the old path of a move is a change too
    ...lines(git(root, ['diff', '--name-only', '--no-renames', mergeBase])),
    ...lines(git(root, ['ls-files', '--others', '--exclude-standard'])),
  ])
  return { mergeBase, changed: [...changed] }
}

function repeatedNames(root: string): Set<string> {
  const seen = new Set<string>()
  const repeated = new Set<string>()
  const files = git(root, ['ls-files', '--cached', '--others', '--exclude-standard'])
  for (const file of lines(files)) {
    const name = file.slice(file.lastIndexOf('/') + 1)
    if (seen.has(name)) repeated.add(name)
    seen.add(name)
  }
  return repeated
}

export interface Picked {
  /** null: the whole suite */
  pick: UnitPick | null
  /** what to record when the run ends green; null when the working tree could not be snapshotted */
  pending: UnitProof | null
  reasons: string[]
}

/** The pick for the working tree at `root`, over `tests`, with what the last green run proved. */
export function pickUnit(root: string, base: string, tests: readonly string[]): Picked {
  const tree = snapshot(root)
  const record = (proved: readonly string[]) => (tree ? { tree, tests: proved } : null)
  const since = changedSince(root, base)
  if (!since) {
    const reasons = [`no merge base with ${base}: the whole suite`]
    return { pick: null, pending: record(tests), reasons }
  }

  const repeated = repeatedNames(root)
  const diff = (changed: string[], ref: string): UnitDiff => {
    const selection = selectUnit({
      changed,
      tests,
      read: (test) => readFileSync(join(root, test), 'utf8'),
      fields: fieldsSince(root, ref),
      repeated,
    })
    const { mode, reasons } = selection
    if (mode === 'all') return { mode, tests: [...tests], reasons }
    const all = new Set([...selection.always, ...graphReached(root, tests, changed)])
    return { mode, tests: [...all].toSorted(), reasons }
  }

  const proof = tree ? readProof(root) : null
  const moved = proof
    ? git(root, ['diff', '--name-only', '--no-renames', proof.tree, tree as string])
    : null
  const { run, proved, incremental } = choose(
    diff(since.changed, since.mergeBase),
    proof && moved !== null ? diff(lines(moved), proof.tree) : null,
    proof?.tests ?? [],
  )
  const from = incremental
    ? `the last green run (tree ${proof?.tree.slice(0, 9)})`
    : `the merge base ${since.mergeBase.slice(0, 9)}`
  return {
    pick: run.mode === 'all' ? null : { tests: run.tests },
    pending: record(proved),
    reasons: [...run.reasons, `selected from ${from}`],
  }
}
