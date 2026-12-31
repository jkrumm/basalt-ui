#!/usr/bin/env bun
/**
 * The last step of `make release` (docs/release.md § Bump Issues): which 3.x apps the release `from..to` is relevant
 * to, and one factory Issue per app it must reach at once (the rest waits for the weekly bump). An app is relevant when
 * the release
 *   - changes a source file an export the app imports reaches,
 *   - changes the shipped agent layer (rules, skills, hook: every app is relevant),
 *   - carries a `migrations/` entry that touches the app (the rows `basalt-ui migrate` would print),
 *   - fixes an Issue the app names in an `upstream:<id>` waiver, or
 *   - fixes an Issue the app itself filed, newer than its pin (its bump Issue asks to use each or say why not).
 * An app is a repo under the source root with a package.json on basalt-ui 3.x, read from its default branch on origin
 * (never the working tree); this repo and the `basalt-trial-*` ones are none, and a 2.x package is a port, not a bump.
 * Filed at once: only when a migration entry of this release's own range matches the app (not one since its pin: every
 * later release would file again). Every other relevant app prints as `weekly` with its reason and gets nothing filed
 * or amended: the factory's drift job files one bump per app and week. An app that needs a fix today bumps itself.
 * A repo has at most one open bump Issue: a later release that matches too amends it. The facts cover the app's pinned
 * version to the release, so a release the app skipped is not lost.
 *
 * Usage: `bun scripts/bump-issues.ts --from v3.2.0 --to v3.3.0 [--dry-run] [--version <x.y.z>] [--root <dir>]`.
 * `--version` names the release when `--to` is not its tag (the preview of `make release-dry`). Exit 1 when a repo
 * could not be judged or filed; a rerun is safe (the filing key and the open Issue).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, join, relative } from 'node:path'
import { parseArgs } from 'node:util'
import ts from 'typescript'

import {
  fixedMarkers,
  markersOf,
  releasedFixes,
} from '../packages/basalt-ui/src/cli/doctor/release-marks'
import { takeCensus } from '../packages/basalt-ui/src/cli/migrate/census'
import type { Census } from '../packages/basalt-ui/src/cli/migrate/census'
import { buildReport } from '../packages/basalt-ui/src/cli/migrate/index'
import { PROFILES, newerThan } from '../packages/basalt-ui/src/cli/migrate/rows'
import type { Profile } from '../packages/basalt-ui/src/cli/migrate/rows'
import { createImportGraph } from './import-graph'
import type { ImportGraph } from './import-graph'

const PKG = 'packages/basalt-ui'
/** One title for every release: `amend` cannot retitle, and the open Issue is found by it. */
export const TITLE = 'Bump basalt-ui to the latest 3.x release'

/**
 * The signal title of one release. Intake's fingerprint keeps a release version (software-factory intake/rules.ts,
 * `fingerprintOf`), so `basalt-ui 3.4.0` and `basalt-ui 3.5.0` are two signals without the version spelled out.
 */
export function signalTitle(version: string): string {
  return `basalt-ui ${version}`
}
const SKIPPED_REPOS = /^(?:basalt-ui|basalt-trial-.*)$/
const VENDORED = /(?:^|\/)(?:node_modules|vendor|dist|\.claude|\.agents)\//
/** What can import basalt-ui or hold a waiver. The census reads ts, tsx, astro and css; the rest is read here. */
const OTHER_SOURCE =
  /\.(?:[cm]js|jsx?|mts|cts|mdx|html|vue|svelte)$|(?:^|\/)\.oxlintrc[\w.-]*$|(?:^|\/)(?:tsconfig[\w.-]*\.json|\.stylelintrc[\w.-]*|lefthook\.ya?ml)$/
const WAIVER_SOURCE = /\.(?:[cm]?[jt]sx?|css|scss|astro|mdx|html|vue|svelte)$|(?:^|\/)DESIGN\.md$/
const QUOTED = /['"](basalt-ui(?:\/[\w@.*/-]+)?)['"]/g
const TEST_FILE = /\.(?:test|spec|cases|type-test|type-guard)\.[cm]?[jt]sx?$/
const SHOWN = 8
/** `factory signal file` takes at most this many characters. */
export const SIGNAL_LIMIT = 20_000

/** A dynamic, side-effect or `export *` use: it takes the whole module, whatever else is imported by name. */
const WHOLE_USE =
  /(?:\bimport\s*\(?|\bexport\s*\*(?:\s*as\s+[\w$]+)?\s*from)\s*['"](basalt-ui(?:\/[^'"]*)?)['"]/g

/** What the factory is asked. `file` and `amend` throw `Forbidden` under a lead's token, which files signals only. */
export interface Factory {
  openIssues(repo: string): { id: string; title: string }[]
  /** Who filed an Issue: its filer (an agent or a plan row, else null) and the plan it stands in. */
  issue(id: number): IssueOrigin
  file(repo: string, title: string, key: string, facts: Facts): string
  amend(id: string, facts: Facts, reason: string): void
  /** What intake answered the signal with. */
  signal(repo: string, title: string, text: string): SignalAnswer
}

export type IssueOrigin = {
  title: string
  filer: { source?: string; plan?: string } | null
  plan: string | null
}

export class Forbidden extends Error {}

/** Intake dropped the signal, a repeat of an Issue closed within the window: the app gets no Issue from this release. */
export class Dropped extends Error {}

/** `factory signal file`'s answer (intake's `SignalAck`): the fields this step reads. */
export type SignalAnswer = {
  outcome: string
  detail: string
  issue: string | null
  reason: string | null
}

export type Facts = Record<'why' | 'what' | 'change' | 'acceptance' | 'decided' | 'not', string>

export type Verdict = {
  repo: string
  pin: string
  /** The matched items of this release; none means not relevant. */
  matched: string[]
  /** Why the weekly bump carries it: no migration entry of this range matches, so nothing is filed. */
  weekly?: string
  /** The line's reason when nothing matched. */
  reason: string
  facts?: Facts
  /** The same facts as one signal text within `SIGNAL_LIMIT`. */
  signal?: string
}

/** One matched thing, as written out and as it stands when the signal text has no room. */
type Item = { full: string; brief: string }

/** How much a text says: all of it, migration items without their files, or counts for them and the waivers. */
type Detail = 'full' | 'ids' | 'counts'

function git(cwd: string, ...args: string[]): string {
  const run = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (run.status !== 0) throw new Error(`git ${args.join(' ')} in ${cwd}: ${run.stderr.trim()}`)
  return run.stdout
}

/** The files of `ref` (only `paths`, when given) written under `into`: no working tree, no node_modules. */
function snapshot(repo: string, ref: string, into: string, paths: readonly string[] = []): void {
  mkdirSync(into, { recursive: true })
  const tar = join(into, '.snapshot.tar')
  git(repo, 'archive', '--format=tar', '-o', tar, ref, ...paths)
  const run = spawnSync('tar', ['-xf', tar, '-C', into], { encoding: 'utf8' })
  rmSync(tar)
  if (run.status !== 0) throw new Error(`tar ${ref} of ${repo}: ${run.stderr.trim()}`)
}

const versionAt = (repo: string, ref: string): string =>
  (JSON.parse(git(repo, 'show', `${ref}:${PKG}/package.json`)) as { version: string }).version

/** What one release range holds, read once per `from`. */
type Release = {
  version: string
  from: string
  /** Changed files under the package, repo-relative, tests left out. */
  changed: Set<string>
  agent: string[]
  /** Issue id -> the release that fixed it, up to this one. */
  fixes: Map<number, string>
}

type Shipped = { dir: string; pkgRoot: string; graph: ImportGraph }

function readRelease(
  repo: string,
  shipped: Shipped,
  range: { fromRef: string; from: string; to: string; version: string },
): Release {
  const changed = git(
    repo,
    'diff',
    '--name-only',
    '--no-renames',
    range.fromRef,
    range.to,
    '--',
    PKG,
  )
    .split('\n')
    .filter((f) => f !== '' && !TEST_FILE.test(f))
  const changelog = join(shipped.pkgRoot, 'CHANGELOG.md')
  const fixes = releasedFixes(existsSync(changelog) ? readFileSync(changelog, 'utf8') : '')
  // A preview: the release's own notes are still fragments.
  const unreleased = join(shipped.pkgRoot, '.changes', 'unreleased')
  for (const name of existsSync(unreleased) ? readdirSync(unreleased) : []) {
    const ids = /Issues:\s*["']?([^"'\n]+)/.exec(readFileSync(join(unreleased, name), 'utf8'))?.[1]
    for (const id of (ids?.match(/\d+/g) ?? []).map(Number)) {
      if (!fixes.has(id)) fixes.set(id, range.version)
    }
  }
  return {
    version: range.version,
    from: range.from,
    changed: new Set(changed),
    agent: changed.filter((f) => f.startsWith(`${PKG}/agent/`)),
    fixes,
  }
}

/** The file that declares `name`, following the re-exports of a barrel; null when this file cannot say. */
function declaring(
  shipped: Shipped,
  file: string,
  name: string,
  seen = new Set<string>(),
): string | null {
  const key = `${file}#${name}`
  if (seen.has(key)) return null
  seen.add(key)
  const text = readFileSync(join(shipped.dir, file), 'utf8')
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.ESNext)
  const into = (specifier: string, symbol: string): string | null => {
    const target = shipped.graph.resolve(file, specifier)
    return target === null ? null : declaring(shipped, target, symbol, seen)
  }
  const stars: string[] = []
  const imported = new Map<string, { from: string; symbol: string }>()
  let local: string | undefined
  for (const node of source.statements) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const bindings = node.importClause?.namedBindings
      if (bindings !== undefined && ts.isNamedImports(bindings)) {
        for (const e of bindings.elements) {
          imported.set(e.name.text, {
            from: node.moduleSpecifier.text,
            symbol: (e.propertyName ?? e.name).text,
          })
        }
      }
    } else if (ts.isExportDeclaration(node)) {
      const from =
        node.moduleSpecifier !== undefined && ts.isStringLiteral(node.moduleSpecifier)
          ? node.moduleSpecifier.text
          : undefined
      if (node.exportClause === undefined) {
        if (from !== undefined) stars.push(from)
      } else if (ts.isNamedExports(node.exportClause)) {
        for (const e of node.exportClause.elements) {
          if (e.name.text !== name) continue
          const original = (e.propertyName ?? e.name).text
          if (from !== undefined) return into(from, original)
          local = original
        }
      }
    } else if (ts.canHaveModifiers(node)) {
      if (!ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue
      const names = ts.isVariableStatement(node)
        ? node.declarationList.declarations.map((d) => d.name.getText(source))
        : [(node as ts.DeclarationStatement).name?.getText(source)]
      if (names.includes(name)) return file
    }
  }
  if (local !== undefined) {
    const origin = imported.get(local)
    return origin === undefined ? file : into(origin.from, origin.symbol)
  }
  for (const specifier of stars) {
    const found = into(specifier, name)
    if (found !== null) return found
  }
  return null
}

/** A 3.x app as origin has it: its snapshot, the lowest version it pins and what it reads from basalt-ui. */
type App = {
  repo: string
  dir: string
  pin: string
  /** `package.json` paths that pin 3.x. */
  manifests: string[]
  census: Census
  /** Module specifier -> the names imported from it; an empty set is the whole module. */
  imports: Map<string, Set<string>>
  waivers: ReturnType<typeof markersOf>
  installs: Install[]
  hasInstallManifest: boolean
}

/** A directory of the app (repo-relative) `migrate` runs in, and the profile it takes there. */
type Install = { dir: string; profile: Profile }

/**
 * Where `migrate` runs: each install's directory, or the 3.x packages under it when it pins none itself (only those hold
 * the local bin) or holds a package of another major (the scan would take its code in). With no install manifest, the
 * app profile holds the widest row set.
 */
function installsOf(
  declared: readonly Install[],
  pinned: readonly string[],
  others: readonly string[],
): Install[] {
  const installs: readonly Install[] =
    declared.length > 0 ? declared : [{ dir: '.', profile: 'app' }]
  return installs.flatMap(({ dir, profile }) => {
    const below = (at: string): boolean => at !== dir && (dir === '.' || at.startsWith(`${dir}/`))
    // A package with an install of its own is run by that one.
    const under = pinned.filter((p) => below(p) && !declared.some((i) => i.dir === p))
    const here = pinned.includes(dir) && !others.some(below)
    return (here || under.length === 0 ? [dir] : under).map((at) => ({ dir: at, profile }))
  })
}

/** The default branch on origin, else HEAD (a repo with no remote). */
function defaultRef(repo: string): { ref: string; stale: boolean } {
  const origin = spawnSync('git', ['remote', 'get-url', 'origin'], { cwd: repo }).status === 0
  if (!origin) return { ref: 'HEAD', stale: false }
  const stale = spawnSync('git', ['fetch', '--quiet', 'origin'], { cwd: repo }).status !== 0
  for (const ref of ['origin/HEAD', 'origin/master', 'origin/main']) {
    if (spawnSync('git', ['rev-parse', '--verify', '--quiet', ref], { cwd: repo }).status === 0) {
      return { ref, stale }
    }
  }
  return { ref: 'HEAD', stale }
}

const DEPENDENCIES = ['dependencies', 'devDependencies', 'peerDependencies'] as const

/** The version a spec pins on the 3.x line (`3.2.0`, `^3`, `~3.1`, `3.x`), else null. */
export function pinned3(spec: string): string | null {
  const m = /^(?:\^|~|>=|=)?\s*3(?:\.(\d+|x|\*))?(?:\.(\d+|x|\*))?$/.exec(spec.trim())
  if (m === null) return null
  const part = (text: string | undefined): number => Number(text) || 0
  return `3.${part(m[1])}.${part(m[2])}`
}

/** A spec that names another major (`2.29.0`, `^1`); `*`, `workspace:` and `catalog:` name none and stay in the app. */
const otherMajor = (spec: string): boolean => /^(?:\^|~|>=|=)?\s*[012](?:\.|$)/.test(spec.trim())

/** The app in `repo`, or null when no package.json of its default branch is on basalt-ui 3.x. */
export function readApp(repo: string, work: string): (App & { stale: boolean }) | null {
  const { ref, stale } = defaultRef(repo)
  // A repo with no commit yet is no app.
  if (spawnSync('git', ['rev-parse', '--verify', '--quiet', ref], { cwd: repo }).status !== 0) {
    return null
  }
  const tracked = git(repo, 'ls-tree', '-r', '--name-only', ref)
    .split('\n')
    .filter((f) => f !== '' && !VENDORED.test(f))
  const manifests: string[] = []
  const pins: string[] = []
  const others: string[] = []
  for (const file of tracked.filter((f) => basename(f) === 'package.json')) {
    let parsed: Partial<Record<(typeof DEPENDENCIES)[number], Record<string, string>>>
    try {
      parsed = JSON.parse(git(repo, 'show', `${ref}:${file}`))
    } catch {
      continue
    }
    const specs = DEPENDENCIES.flatMap((field) => parsed[field]?.['basalt-ui'] ?? [])
    if (specs.length === 0) continue
    const on3 = specs.map(pinned3).filter((v) => v !== null)
    if (on3.length > 0) {
      manifests.push(file)
      pins.push(...on3)
    } else if (specs.every(otherMajor)) others.push(dirname(file))
  }
  if (manifests.length === 0) return null

  const dir = join(work, 'apps', basename(repo))
  snapshot(repo, ref, dir)
  // A package of another major inside the repo is no part of this app.
  const kept = new Set(manifests.map((f) => dirname(f)))
  for (const other of others) {
    const holds = [...kept].some((k) => k === other || k.startsWith(`${other}/`))
    if (other !== '.' && !holds) rmSync(join(dir, other), { recursive: true, force: true })
  }
  const census = takeCensus(dir)
  const files = tracked.filter((f) => existsSync(join(dir, f)))
  const imports = new Map<string, Set<string>>()
  const names = (module: string): Set<string> => {
    const known = imports.get(module) ?? new Set<string>()
    imports.set(module, known)
    return known
  }
  const whole = new Set<string>()
  for (const [key] of census.symbols) {
    const [module = '', symbol = ''] = key.split('#')
    if (!/^basalt-ui(?:\/|$)/.test(module)) continue
    if (symbol === '*') whole.add(module)
    else names(module).add(symbol)
  }
  for (const module of census.modules.keys()) {
    if (/^basalt-ui(?:\/|$)/.test(module)) names(module)
  }
  for (const text of census.text.values()) {
    for (const m of text.matchAll(WHOLE_USE)) whole.add(m[1] as string)
  }
  for (const file of files.filter((f) => OTHER_SOURCE.test(f))) {
    for (const m of readFileSync(join(dir, file), 'utf8').matchAll(QUOTED)) {
      const module = m[1] as string
      names(module)
      whole.add(module)
    }
  }
  for (const module of whole) imports.set(module, new Set())

  const installManifests = files.filter(
    (f) => f === '.basalt/manifest.json' || f.endsWith('/.basalt/manifest.json'),
  )
  // A 2.x manifest names no profile.
  const declared = installManifests.flatMap((f) => {
    const parsed = JSON.parse(readFileSync(join(dir, f), 'utf8')) as { profile?: string }
    const profile = PROFILES.find((p) => p === parsed.profile)
    return profile === undefined ? [] : [{ dir: dirname(dirname(f)), profile }]
  })
  return {
    repo: basename(repo),
    dir,
    pin: pins.toSorted((a, b) => (newerThan(a, b) ? 1 : -1))[0] as string,
    manifests,
    census,
    imports,
    waivers: files
      .filter((f) => WAIVER_SOURCE.test(f))
      .flatMap((f) => markersOf(f, readFileSync(join(dir, f), 'utf8'))),
    installs: installsOf(
      declared,
      manifests.map((f) => dirname(f)),
      others,
    ),
    hasInstallManifest: installManifests.length > 0,
    stale,
  }
}

function list(items: readonly string[]): string {
  const more = items.length > SHOWN ? `, +${items.length - SHOWN} more` : ''
  return `${items.slice(0, SHOWN).join(', ')}${more}`
}

/** The imports whose module graph holds a changed file, then those files: one item, or none. */
function changedImports(app: App, shipped: Shipped, release: Release): Item[] {
  const hits = new Map<string, { names: Set<string>; files: Set<string> }>()
  for (const [module, imported] of app.imports) {
    // A preset is a leaf file, matched by its path: a deleted one counts, a mistyped one matches nothing.
    const preset = /^basalt-ui\/(configs\/.*?)\.*$/.exec(module)?.[1]
    if (preset !== undefined) {
      if (release.changed.has(`${PKG}/${preset}`)) {
        hits.set(module, { names: new Set(), files: new Set([preset]) })
      }
      continue
    }
    const entry = shipped.graph.resolve('app.ts', module)
    if (entry === null) continue
    for (const name of imported.size === 0 ? [''] : imported) {
      const start = name === '' ? entry : (declaring(shipped, entry, name) ?? entry)
      // `basalt()` adds the table sheet to a module that imports the table.
      const entries = module === 'basalt-ui/table' ? [start, `${PKG}/src/table/table.css`] : [start]
      const reached = [...shipped.graph.reach(entries)].filter((f) => release.changed.has(f))
      if (reached.length === 0) continue
      const hit = hits.get(module) ?? { names: new Set(), files: new Set() }
      hits.set(module, hit)
      if (name !== '') hit.names.add(name)
      for (const file of reached) hit.files.add(relative(PKG, file))
    }
  }
  if (hits.size === 0) return []
  const modules = [...hits.keys()].toSorted().map((module) => {
    const names = [...(hits.get(module)?.names ?? [])].toSorted()
    return names.length > 0 ? `${module} (${list(names)})` : module
  })
  const files = [...new Set([...hits.values()].flatMap((hit) => [...hit.files]))].toSorted()
  return [
    {
      full: `changed exports it imports: ${modules.join(', ')}; changed files behind them: ${list(files)}`,
      brief: `changed exports it imports in ${modules.length} modules, with ${files.length} changed files behind them`,
    },
  ]
}

/** The migration entries newer than the range's start that this app matches, as `basalt-ui migrate` reads them. */
function migrationItems(app: App, shipped: Shipped, release: Release): Item[] {
  if (app.census.files.length === 0) return []
  const found = new Map<string, Item>()
  const add = (brief: string, where: string): void => {
    found.set(`${brief}${where}`, { full: `${brief}${where}`, brief })
  }
  const fresh = (since: string | undefined): boolean =>
    since !== undefined && newerThan(since, release.from)
  for (const profile of new Set(app.installs.map((i) => i.profile))) {
    const report = buildReport({ from: release.from, profile }, app.dir, shipped.pkgRoot)
    for (const row of report.rows) {
      if (fresh(row.since)) add(`migration row ${row.id}`, `: ${row.from} at ${row.at[0]}`)
    }
    for (const t of report.tokens.renamed)
      add(`migration token ${t.from} -> ${t.to}`, ` at ${t.at[0]}`)
    for (const t of report.tokens.valueShifts)
      add(`migration token value ${t.token}`, ` at ${t.at[0]}`)
    for (const s of report.storage) add(`migration storage key ${s.key}`, ` at ${s.at[0]}`)
    for (const a of report.attrs) {
      if (fresh(a.since)) add(`migration selector ${a.from}]`, ` at ${a.at[0]}`)
    }
  }
  return [...found.values()]
}

type Ask = { id: number; title: string }

/**
 * The Issues the app itself filed, fixed after its pin. A session filer is not read: it names a folder, not an app.
 */
function ownAsks(app: App, release: Release, read: Factory['issue']): Ask[] {
  return [...release.fixes]
    .filter(([, fixed]) => newerThan(fixed, app.pin))
    .toSorted(([a], [b]) => a - b)
    .flatMap(([id]) => {
      const { title, filer, plan } = read(id)
      const own =
        filer?.source === `agent:${app.repo}` ||
        filer?.plan?.startsWith(`${app.repo}:`) === true ||
        plan?.startsWith(`${app.repo}/`) === true
      return own ? [{ id, title }] : []
    })
}

function match(app: App, shipped: Shipped, release: Release, asks: readonly Ask[]) {
  const imports = changedImports(app, shipped, release)
  const agent =
    release.agent.length > 0
      ? [
          `agent layer changed${app.hasInstallManifest ? ' (needs sync)' : ''}: ${list(release.agent.map((f) => relative(PKG, f)))}`,
        ]
      : []
  const migrations = migrationItems(app, shipped, release)
  // Fixed inside this range, so the release is news to the waiver.
  const { past, current } = fixedMarkers(app.waivers, release.fixes, release.version)
  const inRange = new Set(
    app.waivers
      .filter((w) => {
        const fixed = release.fixes.get(w.id)
        return fixed !== undefined && newerThan(fixed, release.from)
      })
      .map((w) => `(upstream:${w.id})`),
  )
  const waivers = [...past, ...current].filter((line) =>
    [...inRange].some((mark) => line.endsWith(mark)),
  )
  const fixed =
    asks.length > 0 ? [`fixes its own asks: ${list(asks.map(({ id }) => `issue_${id}`))}`] : []
  const waiverIds = new Set(waivers.map((line) => /upstream:(\d+)/.exec(line)?.[1]))
  return {
    atOnce: migrations.length > 0,
    weeklyReason: [
      ...asks.map(({ id }) => `own ask issue_${id}`),
      ...[...waiverIds].map((id) => `waiver ${id}`),
      ...(imports.length > 0 ? ['imports'] : []),
      ...(agent.length > 0 ? ['agent layer'] : []),
    ].join(', '),
    all: [
      ...imports.map((i) => i.full),
      ...agent,
      ...migrations.map((i) => i.full),
      ...waivers,
      ...fixed,
    ],
    imports,
    agent,
    fixed,
    inRange: waivers,
    asks,
    migrations,
    waivers: [...past, ...current],
  }
}

function factsFor(
  app: App,
  since: string,
  version: string,
  found: ReturnType<typeof match>,
  detail: Detail,
): Facts {
  const rows =
    found.migrations.length === 0
      ? 'none matched this app'
      : detail === 'full'
        ? found.migrations.map((i) => i.full).join('; ')
        : detail === 'ids'
          ? `${[...new Set(found.migrations.map((i) => i.brief))].join('; ')} (the command lists each with its file)`
          : `${found.migrations.length} items match this app; the command lists every one with its file`
  const cited = [...new Set(found.waivers.map((line) => /upstream:\d+/.exec(line)?.[0]))]
  const waivers =
    found.waivers.length === 0
      ? 'none cited'
      : detail === 'counts'
        ? `${found.waivers.length} places citing ${cited.join(', ')}`
        : found.waivers.join('; ')
  const reasons =
    detail === 'full'
      ? found.all
      : [
          ...found.imports.map((i) => i.brief),
          ...found.agent,
          ...(found.migrations.length > 0
            ? [`${found.migrations.length} migration items (see change)`]
            : []),
          ...(found.inRange.length > 0
            ? [`${found.inRange.length} waivers this release fixes (see change)`]
            : []),
          ...found.fixed,
        ]
  const ids = found.asks.map(({ id }) => `issue_${id}`).join(', ')
  const asked = found.asks.map(({ id, title }) => `issue_${id} ${title}`).join('; ')
  // From the repo root, as written: `--from` and `--profile` are required.
  const migrate = (flags: string): string =>
    app.installs
      .map(({ dir, profile }) => {
        const cd = dir === '.' ? '' : `cd ${dir} && `
        return `\`${cd}node_modules/.bin/basalt-ui migrate --from ${since} --profile ${profile}${flags}\``
      })
      .join(' and ')
  const steps = [
    `Pin basalt-ui ${version} in ${app.manifests.join(', ')} and update the lock with bun install, then bun install --frozen-lockfile: the installed package, not only the manifest, is ${version}.`,
    ...(app.hasInstallManifest
      ? ['basalt-ui sync in each install, then basalt-ui doctor until green.']
      : []),
    `Migrations (${migrate('')}): ${rows}.`,
    `Drop the waivers this release fixed: ${waivers}.`,
    ...(found.asks.length > 0
      ? [`This app's own asks, now fixed: use each, or give a one-line reason: ${asked}.`]
      : []),
    'make check, then deploy.',
  ]
  return {
    why: `basalt-ui ${version} is on npm and is relevant to this app (it pins ${app.pin}): ${reasons.join('; ')}.`,
    what: app.manifests.join(', '),
    change: steps.map((step, index) => `${index + 1}. ${step}`).join('\n'),
    acceptance: `node_modules/basalt-ui/package.json reads ${version} in every install; ${app.hasInstallManifest ? 'basalt-ui doctor passes; ' : ''}each of these exits 0 from the repo root: ${migrate(' --check')}; make check passes; ${found.asks.length > 0 ? `each of ${ids} is used in the app or has a one-line reason; ` : ''}the app is deployed and verified.`,
    decided: 'Bump to exactly this version; a later release amends this Issue: the release step.',
    not: 'A 2.x to 3.x port of another package in the repo: its own Issue.',
  }
}

export type Options = {
  /** The basalt-ui repo. */
  repo: string
  /** The folder holding the app repos. */
  root: string
  from: string
  to: string
  version?: string
}

const factsText = (facts: Facts): string =>
  Object.entries(facts)
    .map(([key, value]) => `${key}: ${value}`)
    .join('\n')

/** The facts as one signal text, said as fully as `SIGNAL_LIMIT` allows; own asks and migrate commands stay whole. */
function signalText(facts: (detail: Detail) => Facts): string {
  const text = (detail: Detail): string => factsText(facts(detail))
  const fits = (['full', 'ids'] as const).map(text).find((t) => t.length <= SIGNAL_LIMIT)
  return fits ?? text('counts')
}

/** The verdict of every 3.x app under `root` for the release `from..to`. */
export function judge(
  options: Options,
  factory: Pick<Factory, 'issue'>,
): {
  verdicts: Verdict[]
  failed: string[]
  version: string
} {
  const work = mkdtempSync(join(tmpdir(), 'bump-issues-'))
  try {
    const dir = join(work, 'basalt')
    snapshot(options.repo, options.to, dir, [PKG])
    const shipped: Shipped = { dir, pkgRoot: join(dir, PKG), graph: createImportGraph(dir) }
    const version = options.version ?? versionAt(options.repo, options.to)
    const from = versionAt(options.repo, options.from)
    const releases = new Map<string, Release>()
    const release = (start: string, fromRef: string): Release => {
      const known =
        releases.get(start) ??
        readRelease(options.repo, shipped, { fromRef, from: start, to: options.to, version })
      releases.set(start, known)
      return known
    }
    const origins = new Map<number, IssueOrigin>()
    const read = (id: number): IssueOrigin => {
      const known = origins.get(id) ?? factory.issue(id)
      origins.set(id, known)
      return known
    }
    const verdicts: Verdict[] = []
    const failed: string[] = []
    for (const entry of readdirSync(options.root, { withFileTypes: true })) {
      const repo = join(options.root, entry.name)
      // `.git` as a directory: a repo, not a linked worktree of one.
      if (!entry.isDirectory() || SKIPPED_REPOS.test(entry.name)) continue
      if (!existsSync(join(repo, '.git', 'HEAD'))) continue
      try {
        const app = readApp(repo, work)
        if (app === null) continue
        if (app.stale) failed.push(`${app.repo}: git fetch failed, judged on a stale origin`)
        const current = release(from, options.from)
        const asks = ownAsks(app, current, read)
        const now = match(app, shipped, current, asks)
        const verdict: Verdict = {
          repo: app.repo,
          pin: app.pin,
          matched: now.all,
          reason: '',
        }
        if (now.all.length === 0) {
          const src = [...current.changed].filter((f) => f.startsWith(`${PKG}/src/`))
          const names = src.length > 0 ? list(src.map((f) => relative(`${PKG}/src`, f))) : 'none'
          verdict.reason = `no changed source (${names}) is reached by its ${app.imports.size} imported basalt-ui modules; no agent change, no migration entry it matches, no waiver this release fixes, no own ask fixed since its pin`
        } else {
          // An app behind the range gets everything since its pin, not only this release.
          const tag = `v${app.pin}`
          const behind =
            newerThan(from, app.pin) &&
            spawnSync('git', ['rev-parse', '--verify', '--quiet', tag], { cwd: options.repo })
              .status === 0
          const found = behind ? match(app, shipped, release(app.pin, tag), asks) : now
          if (!now.atOnce) verdict.weekly = now.weeklyReason
          const facts = (detail: Detail): Facts =>
            factsFor(app, behind ? app.pin : from, version, found, detail)
          verdict.facts = facts('full')
          verdict.signal = signalText(facts)
        }
        verdicts.push(verdict)
      } catch (error) {
        failed.push(`${entry.name}: not judged: ${(error as Error).message}`)
      }
    }
    return { verdicts: verdicts.toSorted((a, b) => a.repo.localeCompare(b.repo)), failed, version }
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

/**
 * One open bump Issue per repo: amend it, else file. A factory lead's token (`FACTORY_SESSION`, read as the factory CLI
 * reads it) may file no Issue, so it files one signal per app. Returns what happened.
 */
export function fileBump(
  factory: Factory,
  repo: string,
  version: string,
  { facts, signal }: { facts: Facts; signal: string },
): string {
  if (process.env.FACTORY_SESSION) return signalled(factory, repo, version, signal)
  try {
    const open = factory.openIssues(repo).find((i) => i.title === TITLE)
    if (open !== undefined) {
      factory.amend(open.id, facts, `basalt-ui ${version} released`)
      return `amended ${open.id}`
    }
    return `filed ${factory.file(repo, TITLE, `basalt-bump-${repo}-${version}`, facts)}`
  } catch (error) {
    if (!(error instanceof Forbidden)) throw error
    return signalled(factory, repo, version, signal)
  }
}

/** Intake files the signal, or merges it into an open Issue, and the answer says which. */
function signalled(factory: Factory, repo: string, version: string, text: string): string {
  return answered(factory.signal(repo, signalTitle(version), text))
}

/** What intake did with a signal: filed, or merged into an open Issue. Any other answer is not filed: an error. */
export function answered(answer: SignalAnswer): string {
  if (answer.outcome === 'filed') return `signal filed as ${answer.issue ?? 'an Issue'}`
  if (answer.outcome === 'amended') {
    return `signal merged into open ${answer.issue ?? 'an Issue'} (${answer.detail})`
  }
  const why = answer.reason ?? answer.detail
  if (answer.outcome === 'dropped') throw new Dropped(`intake dropped the signal: ${why}`)
  throw new Error(`intake answered the signal ${answer.outcome}: ${why}`)
}

function factoryCli(args: string[], input?: string): unknown {
  const run = spawnSync('factory', [...args, '--format', 'json'], { encoding: 'utf8', input })
  if (run.status !== 0) {
    const out = `${run.stdout ?? ''}${run.stderr ?? ''}`.trim() || String(run.error)
    const message = `factory ${args.slice(0, 2).join(' ')}: ${out}`
    throw out.includes('"forbidden"') ? new Forbidden(message) : new Error(message)
  }
  return JSON.parse(run.stdout)
}

export const cli: Factory = {
  openIssues: (repo) => {
    const answer = factoryCli([
      'issue',
      'list',
      '--repo',
      repo,
      '--state',
      'open',
      '--limit',
      '500',
    ])
    return (answer as { issues: { ref: string; filedTitle: string }[] }).issues.map((i) => ({
      id: i.ref,
      title: i.filedTitle,
    }))
  },
  file: (repo, title, key, facts) => {
    const args = ['issue', 'new', '--repo', repo, '--title', title, '--key', key, '--facts', '-']
    return (factoryCli(args, JSON.stringify(facts)) as { id: string }).id
  },
  issue: (id) => factoryCli(['issue', 'show', String(id)]) as IssueOrigin,
  amend: (id, facts, reason) => {
    factoryCli(['issue', 'amend', id, '--facts', '-', '--reason', reason], JSON.stringify(facts))
  },
  signal: (repo, title, text) => {
    const args = ['signal', 'file', '--from', 'agent:basalt-ui', '--repo', repo, '--title', title]
    return factoryCli([...args, '--text', text]) as SignalAnswer
  },
}

/** Prints one line per app and files for the relevant ones; false when a repo was not judged or not filed. */
export function run(
  options: Options & { dryRun: boolean },
  factory: Factory = cli,
  print: (line: string) => void = console.log,
): boolean {
  const { verdicts, failed, version } = judge(options, factory)
  print(
    `bump Issues for basalt-ui ${version} (${options.from}..${options.to})${options.dryRun ? ', dry run: nothing is filed' : ''}`,
  )
  let filed = 0
  let weekly = 0
  for (const v of verdicts) {
    if (v.facts === undefined || v.signal === undefined) {
      print(`${v.repo} (pins ${v.pin}): not relevant: ${v.reason}`)
      continue
    }
    if (v.weekly !== undefined) {
      weekly += 1
      print(`${v.repo} (pins ${v.pin}): weekly: ${v.weekly}`)
      continue
    }
    print(`${v.repo} (pins ${v.pin}): relevant: ${v.matched.join('; ')}`)
    if (options.dryRun) {
      print(JSON.stringify(v.facts, null, 2))
      print(`signal text: ${v.signal.length} of ${SIGNAL_LIMIT} characters`)
      if (v.signal !== factsText(v.facts)) print(v.signal)
      filed += 1
      continue
    }
    try {
      print(`  ${fileBump(factory, v.repo, version, { facts: v.facts, signal: v.signal })}`)
      filed += 1
    } catch (error) {
      const rerun =
        error instanceof Dropped
          ? `; rerun: bun scripts/bump-issues.ts --from ${options.from} --to ${options.to}`
          : ''
      failed.push(`${v.repo}: not filed: ${(error as Error).message}${rerun}`)
    }
  }
  if (verdicts.length === 0) print('no 3.x app found')
  for (const line of failed) print(`FAIL ${line}`)
  print(`${filed} filed (migration), ${weekly} left to the weekly bump`)
  return failed.length === 0
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      from: { type: 'string' },
      to: { type: 'string' },
      version: { type: 'string' },
      root: { type: 'string' },
      'dry-run': { type: 'boolean' },
    },
    strict: true,
  })
  if (values.from === undefined || values.to === undefined) {
    console.error(
      'usage: bun scripts/bump-issues.ts --from <tag> --to <tag> [--dry-run] [--version <x.y.z>] [--root <dir>]',
    )
    process.exit(2)
  }
  const ok = run({
    repo: join(import.meta.dirname, '..'),
    root: values.root ?? join(homedir(), 'SourceRoot'),
    from: values.from,
    to: values.to,
    ...(values.version === undefined ? {} : { version: values.version }),
    dryRun: values['dry-run'] === true,
  })
  process.exit(ok ? 0 : 1)
}
