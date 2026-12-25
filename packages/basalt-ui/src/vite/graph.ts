/**
 * What an app reaches through `basalt-ui`: its own imports (a scan of the Vite root and of the workspace libraries it depends on, every run) and
 * the import graph of the INSTALLED package (which primitive imports which sibling, which composite
 * imports which primitive), read from the package files each run so it cannot go stale. The peer
 * and subpath allotment is the generated `ALLOTMENT`; this module adds only what the files say.
 */
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import { ALLOTMENT } from './allotment'
import { sheetsOf } from './installed-sheets'

/** `basalt-ui`, `basalt-ui/cards`, `basalt-ui/ui/button`, quoted after `from`, `import` or `import(`. */
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(basalt-ui(?:\/[\w./*-]+)?)\1/g
/** A relative or published sibling import inside a primitive. */
const SIBLING =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(?:\.\/|basalt-ui\/ui\/)([a-z0-9-]+)(?:\.js)?\1/g
/** A composite's primitive import: the published specifier, or a relative path into `ui/`. */
const PRIMITIVE_SPEC = /(['"])(?:basalt-ui\/ui\/|(?:\.\.\/)+ui\/)([a-z0-9-]+)(?:\.js)?\1/g

const SOURCE_FILE = /\.(?:[cm]?[jt]sx?)$/
/** Directories holding installed or built output, never source an app or its libraries import from. */
export const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.basalt',
  'dist',
  'dist-ssr',
  'build',
  'coverage',
])

/**
 * The installed `basalt-ui` an app builds against: the nearest `node_modules/basalt-ui` at or above
 * `from`, real path; this package itself when none is found (a workspace building from source).
 */
export function installedPackage(from: string): string {
  let dir = resolve(from)
  for (;;) {
    const candidate = join(dir, 'node_modules', 'basalt-ui')
    if (existsSync(join(candidate, 'package.json'))) return realpathSync(candidate)
    const up = dirname(dir)
    if (up === dir) break
    dir = up
  }
  return resolve(dirname(fileURLToPath(import.meta.url)), '../..')
}

/** Whether `peer` is installed where `from` resolves bare specifiers (a `node_modules` walk). */
export function hasPackage(from: string, peer: string): boolean {
  let dir = resolve(from)
  for (;;) {
    if (existsSync(join(dir, 'node_modules', peer, 'package.json'))) return true
    const up = dirname(dir)
    if (up === dir) return false
    dir = up
  }
}

/**
 * basalt-ui's `resolve.dedupe` entry: a workspace package's import resolves to the copy the app
 * installs, so an isolated linker's second peer set never bundles basalt-ui twice. Empty where
 * `root` resolves none, as Vite would then fail the import that resolves from the package.
 */
export function dedupeBasalt(root: string): string[] {
  return hasPackage(root, 'basalt-ui') ? ['basalt-ui'] : []
}

/** An installed package ships its code under `dist`, so only its own dependencies are left out. */
const SKIP_INSTALLED = new Set(['node_modules', '.git'])

function walk(dir: string, out: string[], skip: ReadonlySet<string>): string[] {
  let entries: string[]
  try {
    entries = readdirSync(dir)
  } catch {
    return out
  }
  for (const name of entries.toSorted()) {
    if (skip.has(name)) continue
    const abs = join(dir, name)
    const stat = statSync(abs, { throwIfNoEntry: false })
    if (stat === undefined) continue
    if (stat.isDirectory()) walk(abs, out, skip)
    else if (SOURCE_FILE.test(name) && !/\.(?:test|d)\.[cm]?[jt]sx?$/.test(name)) out.push(abs)
  }
  return out
}

/** A `basalt-ui[/x[/y]]` specifier as a gate key: `.`, `ui/<name>`, `<subpath>`; null if untracked. */
export function subpathOf(specifier: string): string | null {
  if (specifier === 'basalt-ui') return '.'
  const rest = specifier.slice('basalt-ui/'.length)
  const ui = /^ui\/([a-z0-9-]+)$/.exec(rest)
  if (ui) return `ui/${ui[1]}`
  return ALLOTMENT.subpaths[rest] === undefined || rest === 'ui' ? null : rest
}

/** The directory `node_modules/<name>` resolves to from `from` upward, real path; null when absent. */
function resolveDependency(from: string, name: string): string | null {
  let dir = resolve(from)
  for (;;) {
    const candidate = join(dir, 'node_modules', name)
    if (existsSync(join(candidate, 'package.json'))) return realpathSync(candidate)
    const up = dirname(dir)
    if (up === dir) return null
    dir = up
  }
}

/** The nearest directory at or above `from` with a `package.json`: where a nested Vite root's app declares its dependencies. */
function manifestDir(from: string): string {
  let dir = resolve(from)
  for (;;) {
    if (existsSync(join(dir, 'package.json'))) return dir
    const up = dirname(dir)
    if (up === dir) return resolve(from)
    dir = up
  }
}

type Manifest = Record<string, Record<string, string> | undefined>

function readManifest(dir: string): Manifest {
  try {
    return JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as Manifest
  } catch {
    return {}
  }
}

const SHIPPED_FIELDS = ['dependencies', 'peerDependencies'] as const
const DECLARED_FIELDS = [...SHIPPED_FIELDS, 'devDependencies'] as const

/** The dependency names a `package.json` declares; empty when it has none or is unreadable. */
function declaredDependencies(dir: string, fields: readonly string[] = DECLARED_FIELDS): string[] {
  const pkg = readManifest(dir)
  return fields.flatMap((key) => Object.keys(pkg[key] ?? {}))
}

/**
 * The workspace libraries `root` reaches: the dependencies declared by the nearest `package.json` at or above it that resolve outside any
 * `node_modules` (a linked workspace package, source in the repo), and theirs in turn. An npm copy
 * is never listed: it is installed output, and `basalt-ui` itself is the package being scanned for.
 */
export function workspaceLibraries(root: string): string[] {
  const start = manifestDir(root)
  const seen = new Set<string>([start])
  const libraries: string[] = []
  const queue = [start]
  for (let dir = queue.shift(); dir !== undefined; dir = queue.shift()) {
    for (const name of declaredDependencies(dir)) {
      if (name === 'basalt-ui') continue
      const real = resolveDependency(dir, name)
      if (real === null || seen.has(real) || real.split(sep).includes('node_modules')) continue
      seen.add(real)
      libraries.push(real)
      queue.push(real)
    }
  }
  return libraries.toSorted()
}

/** The gated `basalt-ui` subpaths the code imports. */
function gatedImports(text: string): string[] {
  if (!text.includes('basalt-ui')) return []
  return [...text.matchAll(SPECIFIER)].flatMap(
    ([, , specifier]) => subpathOf(specifier ?? '') ?? [],
  )
}

/** The source files of the app and of the workspace libraries it depends on. */
export function appFiles(root: string): string[] {
  return [root, ...workspaceLibraries(root)].flatMap((dir) => walk(dir, [], SKIP_DIRS))
}

/**
 * Every gated `basalt-ui` subpath the app's own source and the source of the workspace libraries it
 * depends on import, sorted: a library's parts need their utilities in the app's stylesheet too.
 */
export function scanImports(root: string): string[] {
  const found = new Set(appFiles(root).flatMap((file) => gatedImports(readFileSync(file, 'utf8'))))
  return [...found].toSorted()
}

/** An installed package that declares `basalt-ui` as a peer, as the app imports it. */
export type InstalledConsumer = {
  name: string
  /** The gated subpaths its files import. */
  imports: string[]
  /** The files that name basalt-ui. */
  files: string[]
  /** The sheets those imports need beside the stock stylesheet. */
  sheets: string[]
}

/** The directory of `name` as seen from `from` when it is an npm copy composing basalt-ui, else null. */
function installedConsumer(from: string, name: string): string | null {
  if (name === 'basalt-ui') return null
  const dir = resolveDependency(from, name)
  if (dir === null || !dir.split(sep).includes('node_modules')) return null
  return readManifest(dir)['peerDependencies']?.['basalt-ui'] === undefined ? null : dir
}

/** What the package at `entry` and the consumers it depends on import. */
function readConsumer(name: string, entry: string): InstalledConsumer {
  const imports = new Set<string>()
  const files: string[] = []
  const sheets = new Set<string>()
  const dirs = new Set([entry])
  // A Set's iterator visits what the loop adds: the walk over the package's own consumers.
  for (const dir of dirs) {
    for (const file of walk(dir, [], SKIP_INSTALLED)) {
      const text = readFileSync(file, 'utf8')
      if (text.includes('basalt-ui')) files.push(file)
      for (const key of gatedImports(text)) imports.add(key)
      for (const sheet of sheetsOf(text)) sheets.add(sheet)
    }
    for (const dependency of declaredDependencies(dir, SHIPPED_FIELDS)) {
      const next = installedConsumer(dir, dependency)
      if (next !== null) dirs.add(next)
    }
  }
  return { name, imports: [...imports].toSorted(), files, sheets: [...sheets].toSorted() }
}

/**
 * The installed packages composing basalt-ui that the app and its workspace libraries depend on.
 * Their files are never transformed and Tailwind scans none of what they import, so `basalt()` reads
 * them for the content classes and the sheets.
 */
export function installedConsumers(root: string): InstalledConsumer[] {
  const found = new Map<string, InstalledConsumer>()
  for (const from of [manifestDir(root), ...workspaceLibraries(root)]) {
    for (const name of declaredDependencies(from)) {
      if (found.has(name)) continue
      const dir = installedConsumer(from, name)
      if (dir !== null) found.set(name, readConsumer(name, dir))
    }
  }
  return [...found.values()]
}

/** Where the installed package keeps compiled output for `dir`: `dist/<dir>`, else `src/<dir>`. */
export function packageDir(pkgRoot: string, dir: string): string {
  const dist = join(pkgRoot, 'dist', dir)
  return existsSync(dist) ? dist : join(pkgRoot, 'src', dir)
}

/** The primitives the installed package ships (`src/ui/<name>.tsx`, the eject seeds), sorted. */
export function shippedPrimitives(pkgRoot: string): string[] {
  const allotted = new Set(ALLOTMENT.primitives)
  for (const dir of [join(pkgRoot, 'src/ui'), join(pkgRoot, 'dist/ui')]) {
    if (!existsSync(dir)) continue
    return readdirSync(dir)
      .map((f) => /^([a-z0-9-]+)\.(?:tsx|js)$/.exec(f)?.[1])
      .filter((n): n is string => n !== undefined && allotted.has(n))
      .toSorted()
  }
  return []
}

export type PackageGraph = {
  /** Primitive -> the sibling primitives its file imports. */
  siblings: Map<string, string[]>
  /** Composite subpath -> the primitives its files import by specifier. */
  composites: Map<string, string[]>
}

function primitiveFile(pkgRoot: string, name: string): string | null {
  for (const file of [
    join(pkgRoot, 'src/ui', `${name}.tsx`),
    join(pkgRoot, 'dist/ui', `${name}.js`),
  ]) {
    if (existsSync(file)) return file
  }
  return null
}

/** The installed package's import graph between primitives and from composites to primitives. */
export function packageGraph(pkgRoot: string): PackageGraph {
  const siblings = new Map<string, string[]>()
  for (const name of shippedPrimitives(pkgRoot)) {
    const file = primitiveFile(pkgRoot, name)
    const text = file === null ? '' : readFileSync(file, 'utf8')
    const found = new Set<string>()
    for (const [, , sibling] of text.matchAll(SIBLING)) {
      if (sibling !== undefined && sibling !== name && !sibling.endsWith('guard'))
        found.add(sibling)
    }
    siblings.set(name, [...found].toSorted())
  }
  const allotted = new Set(ALLOTMENT.primitives)
  const composites = new Map<string, string[]>()
  for (const dir of ALLOTMENT.composites) {
    const found = new Set<string>()
    const src = join(pkgRoot, 'src', dir)
    for (const file of walk(existsSync(src) ? src : join(pkgRoot, 'dist', dir), [], SKIP_DIRS)) {
      for (const [, , name] of readFileSync(file, 'utf8').matchAll(PRIMITIVE_SPEC)) {
        if (name !== undefined && allotted.has(name)) found.add(name)
      }
    }
    composites.set(dir, [...found].toSorted())
  }
  return { siblings, composites }
}

export type Closure = {
  /** Runtime subpaths reached (`.`, `cards`, …), `ui` when any primitive is. */
  subpaths: string[]
  /** Primitives reached. */
  primitives: string[]
}

/** What an app reaches: its own imports and those of the packages composing basalt-ui, closed over the installed package's graph. */
export function appClosure(appRoot: string, pkgRoot: string): Closure {
  return closureOf(appImports(appRoot).all, packageGraph(pkgRoot))
}

/** The imports behind `appClosure`, kept apart for `basalt()`: its peer gate reads the app's own, its transform the consumers. */
export function appImports(appRoot: string): {
  own: string[]
  consumers: InstalledConsumer[]
  all: string[]
} {
  const own = scanImports(appRoot)
  const consumers = installedConsumers(appRoot)
  return { own, consumers, all: [...own, ...consumers.flatMap((c) => c.imports)] }
}

/** Everything the imported subpaths reach: declared edges, composite -> primitive, sibling imports. */
export function closureOf(imports: readonly string[], graph: PackageGraph): Closure {
  const subpaths = new Set<string>()
  const primitives = new Set<string>()
  const queue = [...imports]
  for (let key = queue.shift(); key !== undefined; key = queue.shift()) {
    if (key.startsWith('ui/')) {
      const name = key.slice(3)
      if (primitives.has(name)) continue
      primitives.add(name)
      queue.push('ui', ...(graph.siblings.get(name) ?? []).map((s) => `ui/${s}`))
      continue
    }
    if (subpaths.has(key)) continue
    subpaths.add(key)
    queue.push(...(ALLOTMENT.subpaths[key]?.reaches ?? []))
    queue.push(...(graph.composites.get(key) ?? []).map((p) => `ui/${p}`))
  }
  return { subpaths: [...subpaths].toSorted(), primitives: [...primitives].toSorted() }
}

/** Peers the closure needs, each with the first imported specifier that needs it. */
export function requiredPeers(closure: Closure): Map<string, string> {
  const needs = new Map<string, string>()
  const add = (peers: readonly string[] | undefined, via: string): void => {
    for (const peer of peers ?? []) if (!needs.has(peer)) needs.set(peer, via)
  }
  const firstPrimitive = closure.primitives[0] ?? ''
  for (const key of closure.subpaths) {
    const via =
      key === '.'
        ? 'basalt-ui'
        : key === 'ui'
          ? `basalt-ui/ui/${firstPrimitive}`
          : `basalt-ui/${key}`
    add(ALLOTMENT.subpaths[key]?.peers, via)
  }
  return needs
}

/** `a/b` with forward slashes, relative to `from`, always starting with `.`. */
export function relativePosix(from: string, to: string): string {
  const rel = relative(from, to).split(sep).join('/')
  return rel.startsWith('.') ? rel : `./${rel}`
}
