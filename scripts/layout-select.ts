#!/usr/bin/env bun
/**
 * Which layout tests a branch reaches: what a pull request's CI run runs (scripts/ci-plan.ts), and `make layout-fast` by hand.
 *
 * The layout suite is 127 files and ~2300 tests, each opening its own Chrome context: 17 minutes on a loaded
 * host, and about half of the host's test-slot minutes. Master's CI run runs all of it, sharded four ways by measured seconds
 * (scripts/ci-plan.ts); a pull request's CI run runs what this script picks, and `make merge-guard` refuses a head without that green
 * run. So the step only has to answer "did the files this branch touched break THEIR layout tests", and this script picks those:
 *
 *   - a changed `*.layout.test.ts` runs itself;
 *   - a changed helper in a folder named for a test (`control-fills/suite.ts`) runs the tests so named beside the SMOKE set;
 *   - a changed fixture runs the tests named for it (`fixture/ui-choice-fixture.tsx` -> `ui-choice`), and the
 *     tests named for any `src/` module the fixture imports directly;
 *   - a changed `src/` file runs the tests whose name carries the file's name or its folder's
 *     (`src/charts/Meter.tsx` -> `meter-*`, `charts-*`), and the tests that read it by path (the tier sheet
 *     `src/table/table.css` is read off disk, not imported, so the import walk cannot see it), or import a shared helper that does;
 *   - a changed `src/` component (not a shared folder) also runs the tests that import a fixture which imports it, or
 *     a scenario that mounts that fixture (`ui/sheet.tsx` -> `shell-frame-mount.tsx` -> `shell-frame.ts` -> `panels`),
 *     whatever their names. The walk stops at the v3 scenario registry, which imports every scenario. A component
 *     that only another `src/` module renders is not followed;
 *   - a changed helper of the Vitest tier (`tests/browser/axe.ts`) runs the layout files that import it, directly or
 *     through another helper, beside the SMOKE set;
 *   - a change the name cannot place (the theme, the tokens, the provider, the harness, a dependency bump) runs
 *     the SMOKE set, a few small files that fail on a broken page, a broken token layer or a broken harness;
 *   - a changed playground route, demo or auth file runs the sweeps that open every page (`PAGE_SWEEPS`);
 *   - a changed `apps/` source file runs the tests named for its stem, and those whose test, build script,
 *     fixture or sheet names it by path or `@recipe/<name>`;
 *   - a change no page can see (docs, scripts, unit tests, the CLI, the linter) runs nothing.
 *
 * The test files of the Vitest tier (`tests/browser`) are matched the same way but never listed: that tier runs whole in the
 * `browser` jobs beside the layout jobs (scripts/ci-plan.ts), so a change that reaches only them lists the SMOKE set, and so
 * does any change under `tests/browser`.
 *
 * The match is by NAME (or by the path a test reads), and a name is a heuristic: it can miss a test that guards a component indirectly. That
 * is the price of the speed, and the reason the nightly keeps the full suite: a test the pick missed fails there.
 * Every pick prints its reason on stderr.
 *
 * Usage: `bun scripts/layout-select.ts [--base <ref>]` prints the selected test files, one per line, on stdout
 * (nothing when no layout input changed). The changed set is the merge base with `<ref>` (default
 * `origin/master`) through the working tree, untracked files included.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const PKG = 'packages/basalt-ui'
const LAYOUT = `${PKG}/tests/layout`
/** The Vitest tier: ported layout files. Its run is whole, after the shards, so a change that reaches it needs any shard. */
const BROWSER = `${PKG}/tests/browser`
const SRC = `${PKG}/src`

/** Imports every v3 scenario, so an import walk through it would reach every shell test. */
const REGISTRY = `${LAYOUT}/fixture/v3/registry.ts`

/** Small, fast files that fail on a broken page, token layer or harness; run when a change cannot be placed. */
export const SMOKE: readonly string[] = [
  'shell-invariants',
  'base-border',
  'shot-hit-overlay',
  'kit-expr14-chip',
]

/** `src/` folders no page renders: the CLI, the linter and the guard registry. (`testing` is NOT one: the layout suite imports it.) */
const INVISIBLE_DIRS: ReadonlySet<string> = new Set(['cli', 'lint', 'guard'])

/** Folders and files whose change reaches every page: a name cannot place them, so they run the smoke set. */
const SHARED: ReadonlySet<string> = new Set([
  'theme',
  'tokens',
  'css',
  'core',
  'common',
  'format',
  'state',
  'router',
  'vite',
  'styles',
  'index',
  'surfaces',
  'register',
])

const PLAYGROUND = 'apps/playground/src'

/**
 * The layout tests that sweep playground pages they read off disk or off the nav, so no name places them: a new
 * or changed page reaches them with no `src/` file named for it.
 */
const SWEEPS = ['control-fills', 'control-fills-dark', 'cursor-sweep', 'spacing-guard'] as const
const PAGE_SWEEPS: readonly { prefix: string; tests: readonly string[] }[] = [
  // The sweeps open every playground page (`tests/layout/playground-dist.ts` `playgroundPages()`), so a
  // route, the demo data and the auth forms each reach all of them.
  { prefix: `${PLAYGROUND}/routes/`, tests: SWEEPS },
  { prefix: `${PLAYGROUND}/demo/`, tests: SWEEPS },
  { prefix: `${PLAYGROUND}/auth/`, tests: SWEEPS },
]

/** Config whose change reaches every page: a dependency bump, the compiler, the test config. */
const CONFIG: ReadonlySet<string> = new Set([
  'package.json',
  'bun.lock',
  'bunfig.toml',
  'tsconfig.base.json',
  'tsconfig.json',
  `${PKG}/package.json`,
  `${PKG}/tsconfig.json`,
])

export interface Selection {
  /** test files, repo-relative, sorted; empty when no layout input changed */
  files: string[]
  /** one line per decision, for the lead to read */
  reasons: string[]
}

/** `EventList` / `event_list` / `event-list.tsx` -> ['event', 'list']; a trailing plural `s` is dropped. */
export function words(name: string): string[] {
  return name
    .replace(/\.[a-z]+$/i, '')
    .replace(/([a-z\d])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .split(/[^a-z\d]+/)
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
}

/** Whether `key` appears in `testName` as a run of whole words (`event-list` in `event-list-w44`, not `ui-event`). */
export function carries(testName: string, key: string[]): boolean {
  const own = words(testName)
  if (key.length === 0) return false
  for (let at = 0; at + key.length <= own.length; at++) {
    if (key.every((w, i) => own[at + i] === w)) return true
  }
  return false
}

/** The name a test goes by: its path without folder or `.layout.test.ts`. */
function testName(file: string): string {
  return (file.split('/').pop() ?? file).replace(/\.(layout|browser)\.test\.tsx?$/, '')
}

/** `scripts/x.test.ts`-style unit tests, type guards and stories sit beside src files and render nothing. */
function isUnitTest(file: string): boolean {
  return /\.(test|spec)\.[cm]?[jt]sx?$/.test(file) || file.endsWith('.type-guard.ts')
}

/** Direct (non-barrel) `src/` imports of a fixture file, as repo-relative module paths without extension. */
export function fixtureImports(fixtureFile: string, source: string): string[] {
  const out: string[] = []
  const dir = fixtureFile.split('/').slice(0, -1).join('/')
  for (const m of source.matchAll(/from\s+['"](\.[^'"]*)['"]/g)) {
    const target = resolve('/', dir, m[1] as string).slice(1)
    if (!target.startsWith(`${SRC}/`)) continue
    if (target.endsWith('/index') || target === SRC) continue
    out.push(target)
  }
  return out
}

/** Whether a layout file's source imports `file` (repo-relative) by a relative path, matched on its base name. */
export function importsFile(text: string, file: string): boolean {
  const stem = (file.split('/').pop() ?? file).replace(/\.[a-z]+$/i, '')
  return new RegExp(`from\\s+['"](?:\\.\\.?/)+(?:[\\w.-]+/)*${escapeRegExp(stem)}['"]`).test(text)
}

/**
 * Whether the source of `source` imports the module `file` (both repo-relative): its relative specifiers are resolved, so
 * two helpers of one base name (`browser/shared`, `layout/shared`) stay apart.
 */
function importsModule(source: string, text: string, file: string): boolean {
  const dir = source.split('/').slice(0, -1).join('/')
  const bare = file.replace(/\.[tj]sx?$/, '')
  return [...text.matchAll(/(?:\bfrom\s+|\bimport\s*\(?\s*)['"](\.[^'"?]*)/g)].some((m) => {
    const target = resolve('/', dir, m[1] as string).slice(1)
    return target === file || target === bare
  })
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Whether a layout test's source reads the `src/` file `rel` (`table/table.css`) by path: its segments quoted after `'src'`
 * in a `join(...)`, as `join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css')`, or the slash form `src/css/cursor.css`.
 * Comments are stripped first, so a test that only names the file in a comment does not read it.
 */
export function readsSrc(rel: string, text: string): boolean {
  const code = text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\s\/\/[^\n]*/g, '')
  const quoted = ['src', ...rel.split('/')]
    .map((s) => `['"]${escapeRegExp(s)}['"]`)
    .join('\\s*,\\s*')
  return new RegExp(`${quoted}|(?<![\\w.-])src/${escapeRegExp(rel)}['"\`]`).test(code)
}

/**
 * Whether a layout source names the `apps/` file `file`: by its repo path, with or without the extension,
 * or, for a playground recipe, as `@recipe/<name>`. A folder (an `@source` of all recipes) names no file.
 */
export function namesApp(text: string, file: string): boolean {
  const ext = /\.[a-z]+$/i.exec(file)?.[0] ?? ''
  const path = file.slice(0, file.length - ext.length)
  const recipe = /^apps\/playground\/src\/recipes\/(.+)$/.exec(path)?.[1]
  const names = [path, ...(recipe === undefined ? [] : [`@recipe/${recipe}`])].map(escapeRegExp)
  const byPath = new RegExp(`(?:${names.join('|')})(?:${escapeRegExp(ext)})?(?![\\w/-]|\\.\\w)`)
  // a join of quoted segments, as `join(root, 'apps', 'playground', 'src', 'recipes', 'x-fixture.tsx')`
  const segments = path.split('/')
  const last = segments.pop() ?? ''
  const quote = (s: string) => `['"]${escapeRegExp(s)}['"]`
  const joined = new RegExp(
    [...segments.map(quote), `['"]${escapeRegExp(last)}(?:${escapeRegExp(ext)})?['"]`].join(
      '\\s*,\\s*',
    ),
  )
  return byPath.test(text) || joined.test(text)
}

/** Whether a source imports or names the layout file `file`: its base name behind a `/`, the extension optional. */
function namesSource(text: string, file: string): boolean {
  const base = file.split('/').pop() ?? file
  const stem = base.replace(/\.[tj]sx?$/, '')
  const ext = base.slice(stem.length)
  return new RegExp(`/${escapeRegExp(stem)}(?:${escapeRegExp(ext)})?['"\`]`).test(text)
}

export interface SelectInput {
  /** repo-relative paths changed on the branch (committed, staged, unstaged, untracked) */
  changed: readonly string[]
  /** every layout test file, repo-relative */
  tests: readonly string[]
  /** every browser-tier test file, repo-relative: matched by name like a layout file, never a shard's file */
  browserTests?: readonly string[]
  /** fixture file (repo-relative) -> its source text; only the `*-fixture.tsx` files are read */
  fixtureSources?: ReadonlyMap<string, string>
  /** every layout test file (repo-relative) -> its source text: a test that reads a `src/` file by path runs with it */
  testSources?: ReadonlyMap<string, string>
  /** the `.jsx`, `.js` and `.css` layout files (repo-relative) -> their text: they name `apps/` files too */
  sheetSources?: ReadonlyMap<string, string>
}

export function selectLayout({
  changed,
  tests: layoutTests,
  browserTests = [],
  fixtureSources,
  testSources,
  sheetSources,
}: SelectInput): Selection {
  const tests = [...layoutTests, ...browserTests]
  const picked = new Map<string, string>()
  let smoke = ''
  const pick = (file: string, why: string) => {
    if (!picked.has(file)) picked.set(file, why)
  }
  const byWords = (key: string[], why: string): number => {
    let n = 0
    for (const t of tests) {
      if (carries(testName(t), key)) {
        pick(t, why)
        n++
      }
    }
    return n
  }

  // src module (without extension) -> fixture stems that import it directly
  const importedBy = new Map<string, string[]>()
  for (const [file, source] of fixtureSources ?? []) {
    const stem = (file.split('/').pop() ?? '').replace(/-fixture\.tsx$/, '')
    for (const mod of fixtureImports(file, source)) {
      importedBy.set(mod, [...(importedBy.get(mod) ?? []), stem])
    }
  }

  const sources = new Map([...(testSources ?? []), ...(sheetSources ?? [])])
  // the tests that name `file`, directly or through the builds, fixtures and sheets between them
  const pickNaming = (file: string) => {
    const seen = new Set<string>()
    const queue = [...sources].filter(([, text]) => namesApp(text, file)).map(([source]) => source)
    for (const source of queue) {
      if (seen.has(source)) continue
      seen.add(source)
      const why = `${file} is named by ${source}`
      if (tests.includes(source)) {
        pick(source, why)
        continue
      }
      const base = (source.split('/').pop() ?? '').replace(/(-fixture|-build)?(\.d)?\.[a-z]+$/, '')
      byWords(words(base), why)
      for (const [user, text] of sources) if (namesSource(text, source)) queue.push(user)
    }
  }

  // the layout files that import `helper`, directly or through the helpers between them
  const pickImporting = (helper: string, why = `${helper} is imported by it`): number => {
    let n = 0
    const queue = [helper]
    const seen = new Set(queue)
    for (const target of queue) {
      for (const [source, text] of testSources ?? []) {
        if (seen.has(source) || !importsModule(source, text, target)) continue
        seen.add(source)
        if (layoutTests.includes(source)) {
          pick(source, why)
          n++
        } else if (source !== REGISTRY) queue.push(source)
      }
    }
    return n
  }

  // the tests behind each fixture or scenario that imports the component `file`, under whatever name
  const pickRendering = (file: string): number => {
    let n = 0
    for (const [source, text] of testSources ?? []) {
      if (layoutTests.includes(source) || !importsModule(source, text, file)) continue
      n += pickImporting(source, `${file} is rendered by ${source}`)
    }
    return n
  }

  for (const file of changed) {
    if (file.startsWith(`${BROWSER}/`)) {
      pickImporting(file)
      smoke ||= `browser tier changed: ${file}`
      continue
    }
    if (file.startsWith(`${LAYOUT}/`)) {
      if (file.endsWith('.layout.test.ts')) {
        if (tests.includes(file)) pick(file, `changed: ${file}`)
        continue
      }
      const base = file.split('/').pop() ?? ''
      const stem = base.replace(/(-fixture)?\.(tsx?|css|jsx?)$/, '')
      if (
        file.includes('/fixture/') &&
        stem !== base &&
        byWords(words(stem), `fixture ${base}`) > 0
      )
        continue
      // a test's own helpers sit in a folder of its name (`control-fills/suite.ts`): every test so named runs, beside the
      // smoke set, since a folder can hold a helper another test reads (`one-look/scheme-entry.ts`)
      const folder = file.slice(LAYOUT.length + 1).split('/')
      if (folder.length > 1) byWords(words(folder[0] as string), `helper ${folder.join('/')}`)
      smoke ||= `harness or shared fixture changed: ${file}`
      continue
    }
    if (CONFIG.has(file)) {
      smoke ||= `config changed: ${file}`
      continue
    }
    for (const sweep of PAGE_SWEEPS) {
      if (!file.startsWith(sweep.prefix) || isUnitTest(file)) continue
      for (const t of tests)
        if (sweep.tests.includes(testName(t))) pick(t, `${file} is a page it sweeps`)
    }
    if (file.startsWith('apps/') && /\.([tj]sx?|css|astro)$/.test(file) && !isUnitTest(file)) {
      byWords(words(file.split('/').pop() ?? ''), `${file} by name`)
      pickNaming(file)
    }
    if (!file.startsWith(`${SRC}/`)) continue
    if (isUnitTest(file)) continue
    const rest = file.slice(SRC.length + 1).split('/')
    const top = (rest[0] ?? '').replace(/\.[a-z]+$/, '')
    if (INVISIBLE_DIRS.has(top)) continue
    const stem = (rest.at(-1) ?? '').replace(/\.[a-z]+$/, '')
    const importers = importedBy.get(file.replace(/\.[a-z]+$/, '')) ?? []
    let n = 0
    for (const s of importers) n += byWords(words(s), `${file} is imported by fixture ${s}-fixture`)
    const readers = testSources ?? new Map<string, string>()
    let reads = 0
    for (const [reader, text] of readers) {
      if (!readsSrc(rest.join('/'), text)) continue
      // a layout test reads the file itself; a shared helper's readers are the tests that import it
      const users = tests.includes(reader)
        ? [reader]
        : tests.filter((t) => importsFile(readers.get(t) ?? '', reader))
      for (const test of users) {
        pick(test, `${file} is read by ${reader}`)
        reads++
      }
    }
    // a shared file reaches every page: a reader places its tests, but the smoke set still runs
    if (!SHARED.has(top)) n += reads
    if (!SHARED.has(top)) n += pickRendering(file)
    // the file's own name, then its folders below `src/` (`ui` and the shared folders are too broad to name a test)
    n += byWords(words(stem), `${file} by name`)
    for (const dir of rest.slice(0, -1)) {
      if (dir === 'ui' || SHARED.has(dir)) continue
      n += byWords(words(dir), `${file} by folder ${dir}`)
    }
    if (n === 0) smoke ||= `no layout test is named for ${file}`
  }

  const runSmoke = (why: string) => {
    for (const s of SMOKE) for (const t of layoutTests) if (testName(t) === s) pick(t, why)
  }
  if (smoke) runSmoke(`smoke: ${smoke}`)
  // the browser tier runs beside a shard, so a change only its files are named for still needs one
  const reached = [...picked.keys()].find((f) => browserTests.includes(f))
  if (reached && [...picked.keys()].every((f) => browserTests.includes(f)))
    runSmoke(`browser tier reached: ${reached}`)
  const files = [...picked.keys()].filter((f) => !browserTests.includes(f)).toSorted()
  return { files, reasons: files.map((f) => `${f}  <- ${picked.get(f)}`) }
}

// ── CLI ───────────────────────────────────────────────────────────────────────────────────────────

function git(args: string[]): string | null {
  const r = spawnSync('git', args, { encoding: 'utf8' })
  return r.status === 0 ? r.stdout.trim() : null
}

/** Every layout source file (tests, fixtures and helpers), repo-relative: a helper that reads a `src/` file is one of them. */
function listSources(dir: string, pattern = /\.tsx?$/): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') out.push(...listSources(path, pattern))
    } else if (pattern.test(entry.name)) out.push(path)
  }
  return out.toSorted()
}

function listTests(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') out.push(...listTests(path))
    } else if (/\.(layout|browser)\.test\.tsx?$/.test(entry.name)) out.push(path)
  }
  return out.toSorted()
}

if (import.meta.main) {
  const flag = process.argv.indexOf('--base')
  const base = flag > -1 ? (process.argv[flag + 1] ?? 'origin/master') : 'origin/master'
  const root = git(['rev-parse', '--show-toplevel'])
  if (!root) {
    console.error('layout-select: not a git checkout')
    process.exit(2)
  }
  process.chdir(root)
  const mergeBase = git(['merge-base', base, 'HEAD'])
  if (!mergeBase) {
    // No base to diff against: run everything rather than guess. The caller treats the list as authoritative.
    console.error(`layout-select: no merge base with ${base}; selecting every layout test`)
    console.log(listTests(LAYOUT).join('\n'))
    process.exit(0)
  }
  const changed = new Set<string>()
  for (const args of [
    ['diff', '--name-only', mergeBase],
    ['ls-files', '--others', '--exclude-standard'],
  ]) {
    for (const line of (git(args) ?? '').split('\n')) if (line) changed.add(line)
  }
  const tests = listTests(LAYOUT)
  const fixtureSources = new Map<string, string>()
  const fixtureDir = `${LAYOUT}/fixture`
  if (existsSync(fixtureDir)) {
    for (const f of readdirSync(fixtureDir)) {
      if (f.endsWith('-fixture.tsx'))
        fixtureSources.set(`${fixtureDir}/${f}`, readFileSync(`${fixtureDir}/${f}`, 'utf8'))
    }
  }
  const testSources = new Map(
    [...listSources(LAYOUT), ...listSources(BROWSER)].map(
      (t) => [t, readFileSync(t, 'utf8')] as const,
    ),
  )
  const sheetSources = new Map(
    [...listSources(LAYOUT, /\.(jsx?|css)$/), ...listSources(BROWSER, /\.(jsx?|css)$/)].map(
      (t) => [t, readFileSync(t, 'utf8')] as const,
    ),
  )
  const { files, reasons } = selectLayout({
    changed: [...changed],
    tests,
    browserTests: listTests(BROWSER),
    fixtureSources,
    testSources,
    sheetSources,
  })
  console.error(
    files.length === 0
      ? `layout-select: ${changed.size} changed files, none reaches a layout test; the nightly runs the full suite`
      : `layout-select: ${files.length} of ${tests.length} layout files; the nightly runs the full suite\n${reasons.map((r) => `  ${r}`).join('\n')}`,
  )
  if (files.length > 0) console.log(files.join('\n'))
}
