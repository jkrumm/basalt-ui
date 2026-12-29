/**
 * gen-core-exports: the `./core/*` entries of packages/basalt-ui/package.json, derived from the seeds.
 *
 * `./core/*` publishes exactly the core modules an ejected primitive imports (what `ejectedSource` and
 * `ejectedGuard` write), plus two named exceptions. The entries are written by this script, not by hand,
 * so a seed that gains a `core/` import is told the command that adds its entry by `check-cheap`, which
 * runs before every test slot. tests/exports-map.test.ts holds the file to the same list.
 *
 * - Writes the `types`, `import` and `default` entry of every `./core/` key. Every other key, its value and
 *   its order stay as they are. A published entry keeps its place in the block, a missing one joins its
 *   end, a surplus one leaves, and a mis-pointed one is set to its built module.
 * - `--check` writes nothing: it exits 1 and names each missing, surplus or mis-pointed entry, with the
 *   command that writes it.
 *
 * Usage: bun packages/basalt-ui/scripts/gen-core-exports.ts [--check]
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { ejectedGuard, ejectedSource, readSeed, seedNames } from '../src/cli/merge/seed'

const PKG_ROOT = join(import.meta.dir, '..')
const PKG_JSON = join(PKG_ROOT, 'package.json')
const WRITE_COMMAND = 'bun packages/basalt-ui/scripts/gen-core-exports.ts'
const CORE = './core/'

/** Published for ejected copies already in apps, which still import them; no seed does any more. */
export const EARLIER_SEEDS_IMPORT: readonly string[] = ['./core/chord-keys']

/** Published for basalt-ui-obsidian, which copies the heading-id rule and must match the content surface's ids. */
export const CONSUMER_IMPORT: readonly string[] = ['./core/slug']

export type ExportEntry = { types: string; import: string; default: string }
export type Manifest = { exports: Record<string, unknown>; [key: string]: unknown }
export type CoreReconcile = {
  manifest: Manifest
  missing: string[]
  surplus: string[]
  retargeted: string[]
}

/** Every `basalt-ui/core/<path>` an ejected seed or its guard imports, as `./core/<path>`, sorted. */
export function ejectedCoreImports(pkgRoot: string): string[] {
  const out = new Set<string>()
  for (const name of seedNames(pkgRoot)) {
    const seed = readSeed(pkgRoot, name)
    if (seed === null) continue
    const texts = [ejectedSource(seed.seed)]
    if (seed.guard !== null) texts.push(ejectedGuard(seed.guard, name))
    for (const result of texts) {
      if ('error' in result) throw new Error(`${name}: ${result.error}`)
      for (const m of result.text.matchAll(/['"]basalt-ui\/core\/([\w/-]+)['"]/g))
        out.add(`./core/${m[1]}`)
    }
  }
  return [...out].toSorted()
}

/** The published set: what the seeds import, plus the two named exceptions. */
export function wantedCoreExports(derived: readonly string[]): string[] {
  return [...new Set([...derived, ...EARLIER_SEEDS_IMPORT, ...CONSUMER_IMPORT])].toSorted()
}

/** The entry `./core/<stem>` publishes: its built module in dist. */
export function coreEntry(key: string): ExportEntry {
  const stem = key.slice(CORE.length)
  return {
    types: `./dist/core/${stem}.d.ts`,
    import: `./dist/core/${stem}.js`,
    default: `./dist/core/${stem}.js`,
  }
}

/**
 * `manifest` with its `./core/` entries set to `wanted`. The block of `./core/` keys sits where the first one
 * was; kept entries keep their order inside it, so a tree already in sync comes back unchanged.
 */
export function reconcileCoreExports(manifest: Manifest, wanted: readonly string[]): CoreReconcile {
  const wantedSet = new Set(wanted)
  const current = Object.keys(manifest.exports)
  const core = current.filter((key) => key.startsWith(CORE))
  const present = new Set(core)
  const kept = core.filter((key) => wantedSet.has(key))
  const missing = wanted.filter((key) => !present.has(key))
  const surplus = core.filter((key) => !wantedSet.has(key))
  const retargeted = kept.filter(
    (key) => JSON.stringify(manifest.exports[key]) !== JSON.stringify(coreEntry(key)),
  )
  const block = [...kept, ...missing]

  const exports: Record<string, unknown> = {}
  let placed = false
  for (const key of current) {
    if (!key.startsWith(CORE)) {
      exports[key] = manifest.exports[key]
      continue
    }
    if (placed) continue
    placed = true
    for (const name of block) exports[name] = coreEntry(name)
  }
  if (!placed) for (const name of block) exports[name] = coreEntry(name)

  return { manifest: { ...manifest, exports }, missing, surplus, retargeted }
}

/** The file as the script writes it: two-space JSON and a final newline, which is how the tree holds it. */
export function serialize(manifest: Manifest): string {
  return `${JSON.stringify(manifest, null, 2)}\n`
}

/** The package.json text with its `./core/` block set to `wanted`, and what changed to get there. */
export function renderPackageJson(
  text: string,
  wanted: readonly string[],
): { text: string; reconcile: CoreReconcile } {
  const reconcile = reconcileCoreExports(JSON.parse(text) as Manifest, wanted)
  return { text: serialize(reconcile.manifest), reconcile }
}

function main(argv: readonly string[]): number {
  const text = readFileSync(PKG_JSON, 'utf8')
  const wanted = wantedCoreExports(ejectedCoreImports(PKG_ROOT))
  const { text: next, reconcile } = renderPackageJson(text, wanted)
  if (!argv.includes('--check')) {
    if (next !== text) writeFileSync(PKG_JSON, next)
    return 0
  }
  const problems = [
    ...reconcile.missing.map((key) => `${key} is missing from exports: a seed imports it`),
    ...reconcile.surplus.map((key) => `${key} is published but no seed imports it`),
    ...reconcile.retargeted.map((key) => `${key} does not point at its built module`),
  ]
  if (problems.length === 0 && next !== text) {
    problems.push('the `./core/` block is not in the form the script writes')
  }
  if (problems.length === 0) return 0
  for (const problem of problems) console.error(`packages/basalt-ui/package.json: ${problem}`)
  console.error(`write them with: ${WRITE_COMMAND}`)
  return 1
}

if (import.meta.main) process.exit(main(process.argv.slice(2)))
