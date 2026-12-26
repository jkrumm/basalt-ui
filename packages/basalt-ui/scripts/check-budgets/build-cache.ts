/**
 * Bundles by the content of what built them, shared by every clone and worktree of this host. The records live
 * outside every `.git`: `$BASALT_CACHE_DIR`, else `basalt-ui/check-budgets/bundles` under `$XDG_CACHE_HOME` or `~/.cache`
 * (on a step host under `/cache`).
 *
 * A build's inputs are known only after it ran, so a record is looked up in two steps, as ccache's direct mode does:
 * the entry, the options, the tool versions and the code that measures name a folder; each record in it lists every file
 * its build read with the file's hash, and a record counts only when each of them hashes the same in THIS tree. No path is
 * trusted to be unchanged, `node_modules` included. A new file can also change a build without changing a listed one, where
 * it takes over an import (`x.ts` beside `x.tsx`, and beside `x/index.ts`), so a record holds the names that share a
 * listed file's stem too.
 *
 * Never stored: a build that failed, and one whose inputs were written while it ran (it may have read either version).
 * Never read or written: `BASALT_NO_CACHE=1`, `GITHUB_ACTIONS`, and `CI` outside a factory step, which build everything. A
 * factory step container sets `CI` too, and `FACTORY_STEP_CORES`: its home is gone with it, so the records live in the
 * volume the step host keeps at `/cache`, and without one there is no cache. Records unused for 14 days, and any past 512 MiB
 * in all (least recently used first), are pruned.
 */
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path'

import { PKG_ROOT, REPO_ROOT } from './lib'
import type { AppBundle } from './provider-v3'

const KEEP = 24
/** An entry folder is named by its sha256, as `store` names it. */
const ENTRY_FOLDER = /^[0-9a-f]{64}$/
const ROOT_TOKEN = '@@repo-root@@'
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000
const MAX_BYTES = 512 * 1024 * 1024
/** The files that run a build: the bundler's options and the measurement code. */
export const SCRIPTS = ['build-cache.ts', 'provider-v3.ts', 'ui-bundle.ts'] as const
const requireFromPkg = createRequire(join(PKG_ROOT, 'package.json'))

const sha = (data: string | Uint8Array): string =>
  new Bun.CryptoHasher('sha256').update(data).digest('hex')

/** The tree a build reads: its repo root, that root's realpath, and the package whose env files a build reads. */
export type Roots = { readonly repo: string; readonly real: string; readonly pkg: string }

/** The file system's clock, read from a probe it stamps: file mtimes are coarse, so Date.now() can run ahead of them. Null when no probe can be written. */
function startedAt(repo: string): number | null {
  const folder = join(repo, 'node_modules', '.budget-cache')
  const probe = join(folder, `started-${process.pid}`)
  try {
    mkdirSync(folder, { recursive: true })
    writeFileSync(probe, '')
    const at = ctimeOf(probe)
    rmSync(probe, { force: true })
    return at
  } catch {
    return null
  }
}

const mtimeOf = (path: string): number => {
  try {
    return statSync(path).mtimeMs
  } catch {
    return 0
  }
}

/** Change time: a write or a `utimes` moves it, and no caller can set it back, so a restored old mtime does not hide an edit. */
const ctimeOf = (path: string): number => {
  try {
    return statSync(path).ctimeMs
  } catch {
    return 0
  }
}

/** The content hash of a file, `-` for one that is not there. */
function contentHash(path: string): string {
  // An input that vanishes or cannot be read mid-check hashes as absent: it differs from any recorded hash, so the record is a miss.
  try {
    return existsSync(path) && statSync(path).isFile() ? sha(readFileSync(path)) : '-'
  } catch {
    return '-'
  }
}

// Hashes and listings of one `cached` call: cleared at its start, so an edit between two calls is never read stale.
const hashes = new Map<string, string>()
const listings = new Map<string, readonly string[]>()
const hashOf = (path: string): string => {
  let hash = hashes.get(path)
  if (hash === undefined) hashes.set(path, (hash = contentHash(path)))
  return hash
}

/** The names beside `path` an import of it could resolve to instead: its own stem, whatever the extension, a folder too. */
function rivals(path: string): string {
  const dir = dirname(path)
  let names = listings.get(dir)
  if (names === undefined) listings.set(dir, (names = listing(dir).toSorted()))
  const own = basename(path).split('.')[0]!
  // A dotfile has no stem: `.env` and `.cache` are no rivals.
  if (own === '') return ''
  return names.filter((name) => name.split('.')[0] === own).join('|')
}

/** The names in a folder; none when it cannot be read, since a cache that cannot be read costs a miss. */
const listing = (dir: string): string[] => {
  try {
    return readdirSync(dir)
  } catch {
    return []
  }
}

const REAL_ROOT = realpathSync(REPO_ROOT)
const CHECKOUT: Roots = { repo: REPO_ROOT, real: REAL_ROOT, pkg: PKG_ROOT }

/** A graph id under REPO_ROOT, or null. The bundler reports realpaths, so a checkout reached through a symlink maps back. */
export function inRoot(
  id: string,
  repoRoot: string = REPO_ROOT,
  realRoot: string = REAL_ROOT,
): string | null {
  if (within(id, repoRoot)) return id
  if (within(id, realRoot)) return repoRoot + id.slice(realRoot.length)
  return null
}

/** Whether `path` is `root` or lies under it: a sibling whose name starts with the root's is not inside. */
const within = (path: string, root: string): boolean => path === root || path.startsWith(root + sep)

/** A listed file, a folder that held it, and each `package.json` and `tsconfig.json` on the way up to the repo root. */
function inputsOf(graph: readonly string[], roots: Roots): string[] {
  const files = new Set<string>()
  for (const raw of graph) {
    const id = inRoot(raw, roots.repo, roots.real)
    if (id === null) continue
    files.add(id)
    // An import of `./x` answered by `x/index.ts` is lost to a new `x.ts` beside the folder.
    if (basename(id).startsWith('index.')) files.add(dirname(id))
    for (let dir = dirname(id); dir.startsWith(roots.repo); dir = dirname(dir)) {
      for (const name of ['package.json', 'tsconfig.json', 'tsconfig.base.json', 'jsconfig.json'])
        files.add(join(dir, name))
      if (dir === roots.repo || basename(dirname(dir)) === 'node_modules') break
    }
  }
  for (const name of [
    '.env',
    '.env.local',
    '.env.production',
    '.env.production.local',
    'postcss.config.js',
  ]) {
    files.add(join(roots.pkg, name))
  }
  return [...files].toSorted()
}

const inRepo = (path: string, repo: string = REPO_ROOT): string => relative(repo, path)
const fingerprint = (path: string): string => `${hashOf(path)} ${rivals(path)}`

type Record_ = { readonly inputs: Readonly<Record<string, string>>; readonly bundle: AppBundle }

/** Where the records live, or null when this run neither reads nor writes them. */
export function cacheRoot(stepCache = '/cache'): string | null {
  const env = process.env
  // The hosted runners set FACTORY_STEP_CORES as well: GITHUB_ACTIONS tells them from a step host.
  if (env['BASALT_NO_CACHE'] === '1' || env['GITHUB_ACTIONS']) return null
  const onStepHost = Boolean(env['CI'] && env['FACTORY_STEP_CORES'])
  if (env['CI'] && !onStepHost) return null
  if (env['BASALT_CACHE_DIR']) return env['BASALT_CACHE_DIR']
  if (onStepHost && !existsSync(stepCache)) return null
  const base = onStepHost ? stepCache : env['XDG_CACHE_HOME'] || join(homedir(), '.cache')
  return join(base, 'basalt-ui', 'check-budgets', 'bundles')
}

/** A tool's install as its store path names it, version included; `absent` when it does not resolve from the package. */
function installed(name: string): string {
  try {
    return inRepo(realpathSync(dirname(requireFromPkg.resolve(`${name}/package.json`))))
  } catch {
    return 'absent'
  }
}

/** What decides a build beside the files it reads: the runtime, the lockfile, the bundler as installed and the scripts that run it. */
export function toolchainKey(
  scripts: readonly string[] = SCRIPTS.map((f) => join(import.meta.dir, f)),
): string {
  return sha(
    [
      Bun.version,
      process.platform,
      process.arch,
      process.env['NODE_ENV'] ?? '',
      // Uncached on purpose: the key is read outside `cached`, and an edit between two reads must show.
      contentHash(join(REPO_ROOT, 'bun.lock')),
      // The bundler as installed, which a stale install leaves behind the lockfile: its store path names its version.
      ...['vite', 'rolldown'].map(installed),
      ...scripts.map(contentHash),
    ].join('\n'),
  )
}

/** The toolchain as this process loaded it: a script edited after the load does not change the key of the code that runs. */
const TOOLCHAIN = toolchainKey()

export const stats = { hit: 0, built: 0 }
let pruned = false

/** The records of an entry's folder, newest first. */
function recordsIn(dir: string): string[] {
  return listing(dir)
    .filter((name) => name.endsWith('.zst'))
    .toSorted((a, b) => mtimeOf(join(dir, b)) - mtimeOf(join(dir, a)))
}

/** A record that cannot be read (pruned or half written by another process) is a miss, never an error. */
function readRecord(path: string, repo: string): Record_ | null {
  try {
    const text = new TextDecoder().decode(Bun.zstdDecompressSync(readFileSync(path)))
    return JSON.parse(text.replaceAll(ROOT_TOKEN, () => repo)) as Record_
  } catch {
    return null
  }
}

/**
 * The bundle of `entry` from the record whose inputs all match this tree, else from `build`, which it then records.
 * `roots` is this checkout; a test passes its own tree, so no other process can write beside its inputs.
 */
export async function cached(
  entry: string,
  build: () => Promise<AppBundle>,
  roots: Roots = CHECKOUT,
): Promise<AppBundle> {
  const root = cacheRoot()
  if (root === null) return build()
  hashes.clear()
  listings.clear()
  const dir = join(root, sha(`${TOOLCHAIN}\n${entry.replaceAll(roots.repo, ROOT_TOKEN)}`))
  for (const name of recordsIn(dir)) {
    const path = join(dir, name)
    const record = readRecord(path, roots.repo)
    if (
      record !== null &&
      Object.entries(record.inputs).every(
        ([file, was]) => fingerprint(join(roots.repo, file)) === was,
      )
    ) {
      touch(path)
      stats.hit++
      return record.bundle
    }
  }
  const started = startedAt(roots.repo)
  const bundle = await build()
  stats.built++
  hashes.clear()
  listings.clear()
  // A build that read nothing inside the repo has nothing this tree could prove unchanged: never a record.
  const inTree = (id: string): boolean => inRoot(id, roots.repo, roots.real) !== null
  if (started === null || !bundle.graph.some(inTree)) return bundle
  // A file read from outside the repo (a `bun link`ed checkout) has no fingerprint here: such a build is never stored.
  if (bundle.graph.some((id) => isAbsolute(id) && !inTree(id))) return bundle
  const files = inputsOf(bundle.graph, roots)
  const inputs = Object.fromEntries(
    files.map((path) => [inRepo(path, roots.repo), fingerprint(path)]),
  )
  // A file written since the build began may have been read at either version: such a record could never be proven.
  // A directory's mtime moves when an entry is created in it, so a rival written beside a listed file counts too.
  if (files.some((path) => ctimeOf(path) >= started || ctimeOf(dirname(path)) >= started)) {
    return bundle
  }
  try {
    store(root, dir, roots.repo, inputs, bundle)
  } catch {
    // An unwritable cache costs a miss on the next run, never a failed one.
  }
  return bundle
}

function store(
  root: string,
  dir: string,
  repo: string,
  inputs: Readonly<Record<string, string>>,
  bundle: AppBundle,
): void {
  const text = JSON.stringify({ inputs, bundle } satisfies Record_)
  // The token would come back as the checkout path on a read: a build whose text holds it is never stored.
  if (text.includes(ROOT_TOKEN)) return
  mkdirSync(dir, { recursive: true })
  const body = text.replaceAll(repo, ROOT_TOKEN)
  const file = join(dir, `${sha(JSON.stringify(inputs)).slice(0, 24)}.zst`)
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}`
  writeFileSync(tmp, Bun.zstdCompressSync(body))
  renameSync(tmp, file)
  for (const old of recordsIn(dir).slice(KEEP)) rmSync(join(dir, old), { force: true })
  if (!pruned) {
    pruned = true
    pruneCache(root)
  }
}

function touch(path: string): void {
  const now = new Date()
  try {
    utimesSync(path, now, now)
  } catch {
    // Pruned by another process since it was read: its age no longer matters.
  }
}

const statOrNull = (path: string): { mtimeMs: number; size: number; isDir: boolean } | null => {
  try {
    const info = statSync(path)
    return { mtimeMs: info.mtimeMs, size: info.size, isDir: info.isDirectory() }
  } catch {
    return null
  }
}

/** Drops every file unused for `maxAgeMs`, then the least recently used until the root holds `maxBytes`. */
export function pruneCache(
  root: string,
  {
    now = Date.now(),
    maxAgeMs = MAX_AGE_MS,
    maxBytes = MAX_BYTES,
  }: { now?: number; maxAgeMs?: number; maxBytes?: number } = {},
): void {
  const kept: { path: string; at: number; size: number }[] = []
  for (const dirName of listing(root)) {
    // Only the entry folders this cache names, and their records: a root someone shares holds other files.
    if (!ENTRY_FOLDER.test(dirName)) continue
    const dir = join(root, dirName)
    if (statOrNull(dir)?.isDir !== true) continue
    for (const name of listing(dir)) {
      if (!name.includes('.zst')) continue
      const path = join(dir, name)
      const info = statOrNull(path)
      if (info === null) continue
      if (now - info.mtimeMs > maxAgeMs) rmSync(path, { force: true })
      // A temp file of a store in flight is never counted toward the size cap, so the cap cannot take it.
      else if (name.endsWith('.zst')) kept.push({ path, at: info.mtimeMs, size: info.size })
    }
  }
  let total = kept.reduce((sum, file) => sum + file.size, 0)
  for (const file of kept.toSorted((a, b) => a.at - b.at)) {
    if (total <= maxBytes) break
    rmSync(file.path, { force: true })
    total -= file.size
  }
}

/** Appends this run's counts to `runs.log` in the root: the hit rate over real runs is read from it. */
export function logRun(now = new Date()): void {
  const root = cacheRoot()
  if (root === null || stats.hit + stats.built === 0) return
  try {
    mkdirSync(root, { recursive: true })
    appendFileSync(
      join(root, 'runs.log'),
      `${now.toISOString()} hit=${stats.hit} built=${stats.built}\n`,
    )
  } catch {
    // The count feeds a hit rate, not the gate: an unwritable log must not fail the run.
  }
}
