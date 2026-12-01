/**
 * Moves every workspace dependency that is a peer or a dependency (an engine) of `basalt-ui` to the
 * newest version its declared range admits, so the scheduled newest-peers job (.github/workflows/newest-peers.yml) tests what
 * a consumer gets on a fresh install. basalt-ui's own `dependencies` keep their ranges, which the CLI
 * and its tests read: an engine moves through the root `overrides`. It edits package.json files in the
 * CI checkout only; the job never commits. Prints one `name old -> new` line per change.
 *
 * Usage: bun scripts/newest-peers.ts [--dry]
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const FIELDS = ['dependencies', 'devDependencies'] as const
const PACKAGE_MANIFEST = 'packages/basalt-ui/package.json'

/** The newest stable version in `versions` that `range` admits, or null. */
export function newestInRange(versions: readonly string[], range: string): string | null {
  const stable = versions.filter((v) => /^\d+\.\d+\.\d+$/.test(v) && Bun.semver.satisfies(v, range))
  return stable.toSorted((a, b) => Bun.semver.order(a, b)).at(-1) ?? null
}

type Manifest = Record<string, unknown> & {
  peerDependencies?: Record<string, string>
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  overrides?: Record<string, string>
}

/** The ranges the job moves to their newest version: the peers an app installs and the engines it gets. */
export function rangesOf(manifest: Manifest): Record<string, string> {
  return { ...manifest.dependencies, ...manifest.peerDependencies }
}

/**
 * Writes the newest versions into one manifest in place and names each move. `keep` is a field left as
 * declared; `overrides` are the names this manifest forces through `overrides`, for the whole workspace.
 */
export function moveManifest(
  manifest: Manifest,
  newest: ReadonlyMap<string, string>,
  { keep, overrides }: { keep: (typeof FIELDS)[number] | null; overrides: readonly string[] },
): string[] {
  const moves: string[] = []
  for (const field of FIELDS) {
    const deps = field === keep ? undefined : manifest[field]
    if (deps === undefined) continue
    for (const [name, current] of Object.entries(deps)) {
      const next = newest.get(name)
      if (next === undefined || current === next || current.startsWith('workspace:')) continue
      moves.push(`${name} ${current} -> ${next}`)
      deps[name] = next
    }
  }
  for (const name of overrides) {
    const next = newest.get(name)
    if (next === undefined) continue
    manifest.overrides = { ...manifest.overrides, [name]: next }
    moves.push(`overrides.${name} -> ${next}`)
  }
  return moves
}

async function registryVersions(name: string): Promise<string[]> {
  const run = Bun.spawnSync(['npm', 'view', name, 'versions', '--json'])
  if (run.exitCode !== 0) throw new Error(`npm view ${name} failed: ${run.stderr.toString()}`)
  const parsed: unknown = JSON.parse(run.stdout.toString())
  return Array.isArray(parsed) ? (parsed as string[]) : [String(parsed)]
}

async function main(): Promise<void> {
  const dry = process.argv.includes('--dry')
  const root = join(import.meta.dirname, '..')
  const basalt = JSON.parse(readFileSync(join(root, PACKAGE_MANIFEST), 'utf8')) as Manifest
  const declared = rangesOf(basalt)
  const workspaces = [
    'package.json',
    PACKAGE_MANIFEST,
    ...[...new Bun.Glob('apps/*/package.json').scanSync({ cwd: root })].toSorted(),
  ]

  const newest = new Map<string, string>()
  for (const [name, range] of Object.entries(declared)) {
    const version = newestInRange(await registryVersions(name), range)
    if (version === null) throw new Error(`no stable ${name} satisfies ${range}`)
    newest.set(name, version)
  }

  const shipped = Object.keys(basalt.dependencies ?? {})
  for (const rel of workspaces) {
    const path = join(root, rel)
    const manifest = JSON.parse(readFileSync(path, 'utf8')) as Manifest
    const moves = moveManifest(manifest, newest, {
      keep: rel === PACKAGE_MANIFEST ? 'dependencies' : null,
      overrides: rel === 'package.json' ? shipped : [],
    })
    for (const move of moves) console.log(`${rel} ${move}`)
    if (moves.length > 0 && !dry) writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`)
  }
}

if (import.meta.main) await main()
