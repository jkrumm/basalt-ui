#!/usr/bin/env bun
/**
 * Which unit tests a branch has to run locally ('make test-fast', the unit step of 'make check-fast').
 *
 * The unit suite is ~590 files; master's and a pull request's CI runs both run all of it ('scripts/unit-test.ts'), and this selection ('--changed') is the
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
 * selects the whole suite. A test that covers code the branch did not touch fails in master's next full CI run, not here: that is
 * the price of the speed and the reason master keeps the full suite.
 *
 * Usage: 'bun scripts/unit-select.ts [--base <ref>]' prints the always-on files one per line on stdout, or 'all',
 * and the reasons on stderr. 'scripts/unit-test.ts --changed' is the caller.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const PACKAGE = 'packages/basalt-ui/'
const SRC = PACKAGE + 'src/'

/** A change to any of these reaches every test: the whole suite runs. */
const EVERYTHING: readonly RegExp[] = [
  /(^|\/)package\.json$/,
  /^bun\.lock$/,
  /(^|\/)bunfig\.toml$/,
  /(^|\/)tsconfig[^/]*\.json$/,
  /^tests\/setup\//,
  /^scripts\/unit-(test|select|order|parallelism)\.ts$/,
]

/**
 * Always-on tests that are left to the graph: each costs 8 s or more alone (timings 2026-11-18, mini under load), and its
 * real-tree duty is run by a script gate of 'make check-fast' (gen-docs --check, check-agent-doc-drift, gen-oxlint --check)
 * or follows an import of the code it tests (the CLI, the migration tools, commitlint's config), or a path its text names.
 */
const SLOW: readonly RegExp[] = [
  /^tests\/oxlint-preset-smoke\.test\.ts$/,
  /^packages\/basalt-ui\/tests\/cli\//,
  /^packages\/basalt-ui\/scripts\/(gen-docs|gen-ui|check-agent-doc-drift|release-migrating)\.test\.ts$/,
  /^commitlint\.config\.test\.ts$/,
]

/**
 * Always-on tests that read the package's published surface and its documents, not the code a branch usually touches: each parses
 * the whole package with ts-morph or the TypeScript checker (1.2 to 1.75 GiB, 12 to 22 s alone on the mini, ~57 s of the ~100 s
 * the always-on set costs, and the processes that keep the step to one heavy file at a time). They are always on only when
 * a change can reach what they read (SURFACE_INPUTS, each one's own DOCUMENTS, or an `export` line of the package's `src/`; a `package.json` change
 * already selects the whole suite); otherwise they run when `--changed` or a file name selects them, like the SLOW ones. Their
 * duty is that the generated llms.txt, MIGRATING.md and agent docs agree with the package's export surface, which only an
 * export or a document change moves; the agent-doc half is also held by `check-agent-doc-drift` in `make check-fast`. A
 * regression this selection misses fails master's next full run, which is the price stated above.
 */
const SURFACE: readonly RegExp[] = [
  /^packages\/basalt-ui\/scripts\/(gen-llms|gen-llms-assert|migrating-imports)\.test\.ts$/,
  /^tests\/agent-doc-drift\.test\.ts$/,
]

/** A change to one of these can alter what every SURFACE test reads; Markdown under them counts through DOCUMENTS alone. */
const SURFACE_INPUTS: readonly RegExp[] = [
  /^llms\.txt$|\/llms\.txt$/,
  /^packages\/basalt-ui\/(scripts|agent|docs|migrations|configs|blocks)\//,
  /^packages\/basalt-ui\/src\/(surfaces\.ts|cli\/)/,
]

/**
 * The Markdown a SURFACE test reads itself: a change to it brings back that test alone. gen-llms and gen-llms-assert read
 * none; agent-doc-drift walks every Markdown file of the repo for citations of deleted docs.
 */
const DOCUMENTS: readonly (readonly [test: RegExp, document: RegExp])[] = [
  [/^tests\/agent-doc-drift\.test\.ts$/, /\.md$/],
  [
    /^packages\/basalt-ui\/scripts\/migrating-imports\.test\.ts$/,
    /^packages\/basalt-ui\/MIGRATING\.md$/,
  ],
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
 * Tests whose subject an import graph cannot reach: everything but 'apps/', the folders of 'src/', the SLOW ones and, when
 * nothing they read changed (`surface`: false), the SURFACE ones.
 */
export function isAlwaysOn(test: string, surface = true): boolean {
  if (test.startsWith('apps/') || SLOW.some((re) => re.test(test))) return false
  if (!surface && SURFACE.some((re) => re.test(test))) return false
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
  /** whether a changed `src/` file added, removed or edited an `export` line; unknown (the default) counts as yes */
  exportsChanged?: boolean
}

const isTest = (file: string): boolean => /\.(test|spec)\.[cm]?[jt]sx?$/.test(file)

export function selectUnit({
  changed,
  tests,
  read,
  exportsChanged = true,
}: SelectInput): UnitSelection {
  const trigger = changed.find((file) => EVERYTHING.some((re) => re.test(file)))
  if (trigger) return { mode: 'all', always: [], reasons: ['whole suite: ' + trigger + ' changed'] }

  const surface =
    exportsChanged ||
    changed.some((file) => !file.endsWith('.md') && SURFACE_INPUTS.some((re) => re.test(file)))
  const why = new Map<string, string>()
  for (const test of tests) if (isAlwaysOn(test, surface)) why.set(test, '')
  for (const [reader, document] of DOCUMENTS) {
    const file = changed.find((f) => document.test(f))
    if (!file) continue
    for (const test of tests) {
      if (reader.test(test) && !why.has(test)) why.set(test, 'reads ' + file)
    }
  }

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
  const packageChanged = changed.some((file) => file.startsWith(PACKAGE) && !isTest(file))
  if (packageChanged) {
    for (const test of tests) {
      if (test.startsWith(SRC) && !why.has(test) && SWEEPS.test(read(test)))
        why.set(test, 'lists a directory of the package')
    }
  }
  // any module of the package can grow a bundle a byte test measures, so a source change runs them all (a few seconds)
  if (changed.some((file) => file.startsWith(SRC) && !isTest(file))) {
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
        ' always-on files (outside apps/, the src/ folders and the slow ones' +
        (surface ? '' : ', the surface tests: no export or surface input changed') +
        ')',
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

/**
 * Whether the branch added, removed or edited an `export` line of the package's `src/` (a test file aside), deleted a source
 * file, or added a file that exports: the surface the SURFACE tests read. True when git cannot say.
 */
export function exportsChangedSince(mergeBase: string): boolean {
  const patch = git(['diff', '-U0', '--no-color', mergeBase, '--', SRC])
  const untracked = git(['ls-files', '--others', '--exclude-standard', '--', SRC])
  if (patch === null || untracked === null) return true
  let file = ''
  for (const line of patch.split('\n')) {
    const head = /^\+\+\+ (?:b\/(.+)|\/dev\/null)$/.exec(line)
    if (head) {
      if (!head[1]) return true
      file = head[1]
    } else if (!isTest(file) && /^[+-]\s*export\s/.test(line)) return true
  }
  return untracked
    .split('\n')
    .some((path) => path && !isTest(path) && /^\s*export\s/m.test(readFileSync(path, 'utf8')))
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
    .filter((f) => f && !f.includes('/tests/layout/') && !f.includes('/test/fixtures/'))
  const selection: UnitSelection = since
    ? selectUnit({
        changed: since.changed,
        tests,
        read: (t) => readFileSync(t, 'utf8'),
        exportsChanged: exportsChangedSince(since.mergeBase),
      })
    : { mode: 'all', always: [], reasons: ['no merge base with ' + base] }
  console.error(selection.reasons.map((r) => 'unit-select: ' + r).join('\n'))
  console.log(selection.mode === 'all' ? 'all' : selection.always.join('\n'))
}
