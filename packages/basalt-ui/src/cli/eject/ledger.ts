/**
 * The eject half of the ledger (primitives-distribution section 5): the typed `manifest.ejected`
 * row the shared manifest reader keeps as an opaque object, and the per-root base copy. The ceiling
 * those rows count against is `../budget`.
 */
import type { Manifest } from '../manifest'

export const ORIGINS = ['seed', 'adopted', 'local'] as const
export type Origin = (typeof ORIGINS)[number]

export type EjectedRow = {
  /** The ejected file, relative to the install root. */
  path: string
  fromVersion: string
  /** sha256 of the shipped seed plus guard (`merge/seed.ts`); null for `origin: 'local'`. */
  seedDigest: string | null
  reason: string
  origin: Origin
}

export const rowKey = (root: string, name: string): string => `${root}#${name}`

/** `apps/dashboard/src` -> `apps-dashboard-src`; the root `.` -> `root`. */
export const dashedRoot = (root: string): string =>
  root === '.' ? 'root' : root.replaceAll('/', '-')

/** The merge base of an ejected seed, relative to the install root. */
export const basePath = (root: string, name: string): string =>
  `.basalt/base/${dashedRoot(root)}/${name}.tsx`

/**
 * A block's row (`basalt-ui add`), kept in `manifest.ejected` beside the primitive rows under the
 * key `<root>#block:<name>`. `path` is the block's directory, `files` what was installed in it and
 * `seedDigest` the shipped block's digest (`add/catalog.ts`). The primitive readers skip these rows:
 * a block aliases nothing, lints at full strength and counts against no ceiling.
 */
export type BlockRow = {
  origin: 'block'
  path: string
  files: string[]
  fromVersion: string
  seedDigest: string
}

export const blockKey = (root: string, name: string): string => `${root}#block:${name}`

/** Whether a `manifest.ejected` value is a block row (well formed or not). */
export const isBlockRow = (value: Record<string, unknown>): boolean => value['origin'] === 'block'

export function readBlockRow(value: Record<string, unknown>): BlockRow | null {
  const { path, files, fromVersion, seedDigest } = value
  if (!isBlockRow(value) || typeof path !== 'string' || typeof fromVersion !== 'string') return null
  if (typeof seedDigest !== 'string') return null
  if (!Array.isArray(files) || !files.every((f) => typeof f === 'string')) return null
  return { origin: 'block', path, files: files as string[], fromVersion, seedDigest }
}

/** The merge base of one block file, relative to the install root. */
export const blockBasePath = (root: string, name: string, file: string): string =>
  `.basalt/base/${dashedRoot(root)}/blocks/${name}/${file}`

export function readRow(value: Record<string, unknown>): EjectedRow | null {
  const { path, fromVersion, seedDigest, reason, origin } = value
  if (typeof path !== 'string' || typeof fromVersion !== 'string' || typeof reason !== 'string') {
    return null
  }
  if (seedDigest !== null && typeof seedDigest !== 'string') return null
  if (!ORIGINS.includes(origin as Origin)) return null
  return { path, fromVersion, seedDigest, reason, origin: origin as Origin }
}

/** The rows of one root, by primitive name. A malformed row is kept out and named in `bad`. */
export function rowsOfRoot(
  manifest: Manifest,
  root: string,
): { rows: Map<string, EjectedRow>; bad: string[] } {
  const rows = new Map<string, EjectedRow>()
  const bad: string[] = []
  for (const [key, value] of Object.entries(manifest.ejected)) {
    const hash = key.lastIndexOf('#')
    if (hash === -1 || key.slice(0, hash) !== root || isBlockRow(value)) continue
    const row = readRow(value)
    if (row === null) bad.push(key)
    else rows.set(key.slice(hash + 1), row)
  }
  return { rows, bad }
}

/** The two ceilings eject counts against: `ejects` (seed and local) and `adopted`, per root. */
export type Counts = { ejects: number; adopted: number }

export function countRows(rows: ReadonlyMap<string, EjectedRow>): Counts {
  let ejects = 0
  let adopted = 0
  for (const row of rows.values()) {
    if (row.origin === 'adopted') adopted++
    else ejects++
  }
  return { ejects, adopted }
}
