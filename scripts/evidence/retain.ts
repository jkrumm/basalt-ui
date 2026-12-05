/* oxlint-disable no-console -- CLI entry point: the plan and the removals go to the terminal */
/**
 * Retention for the gitignored harness output that grows with every round: `.design-parity/` (the
 * boards) and `.evidence/v3-shots/` (the playground shots). `compare.ts` and `shots.ts` call
 * `retainOutput` after they write, so the tree stays bounded without a person. The CLI is a dry run
 * unless `--apply` is given:
 *
 *   bun scripts/evidence/retain.ts [--root <repo>] [--keep <n>] [--apply]
 *
 * The rule, with `keep` = 3 by default:
 * - `.design-parity/`: `keel/` (the Keel reference every board reads) stays, and so does the label
 *   that `.basalt/shots/last.json` names. Of the other label directories the `keep` most recently
 *   changed stay; the rest are removed.
 * - `.evidence/v3-shots/`: the `keep` most recently changed folders that hold PNGs keep everything;
 *   in the other folders the PNGs and the `dist/` build trees go. Text beside them (prompts, scripts,
 *   reviews) stays, and top-level PNGs (overwritten by name on each run) stay.
 */
import { readFile, readdir, rm, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

export const KEEP = 3
const KEEL = 'keel'

export type Dated = { readonly name: string; readonly mtimeMs: number }
export type RetainReport = {
  readonly apply: boolean
  readonly labelsRemoved: readonly string[]
  readonly filesRemoved: number
  readonly bytesRemoved: number
}

/** The `keep` most recently changed names, newest first; equal times sort by name. */
export function newestNames(items: readonly Dated[], keep: number): string[] {
  return items
    .toSorted((a, b) => b.mtimeMs - a.mtimeMs || a.name.localeCompare(b.name))
    .slice(0, Math.max(0, keep))
    .map((item) => item.name)
}

/** Label directories to remove: all but `keel`, the pinned labels and the `keep` newest. */
export function labelsToRemove(
  labels: readonly Dated[],
  keep: number,
  pinned: ReadonlySet<string>,
): string[] {
  const candidates = labels.filter((label) => label.name !== KEEL)
  const kept = new Set([...newestNames(candidates, keep), ...pinned])
  return candidates.map((label) => label.name).filter((name) => !kept.has(name))
}

/** Shot folders whose PNGs go: every folder but the `keep` most recently changed. */
export function foldersToTrim(folders: readonly Dated[], keep: number): string[] {
  const kept = new Set(newestNames(folders, keep))
  return folders.map((folder) => folder.name).filter((name) => !kept.has(name))
}

/** The label a `.basalt/shots` out dir sits under: `.design-parity/w53/trial-v7` gives `w53`. */
export function labelOf(out: string): string | null {
  return /^\.design-parity\/([^/]+)/.exec(out)?.[1] ?? null
}

type File = { readonly path: string; readonly size: number }

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT'
}

/** Every file under `dir`, recursively; a missing directory has none. */
async function filesUnder(dir: string): Promise<File[]> {
  const names = await readdir(dir).catch((error: unknown) => {
    if (isMissing(error)) return [] as string[]
    throw error
  })
  const files: File[] = []
  for (const name of names) {
    const path = join(dir, name)
    const info = await stat(path)
    if (info.isDirectory()) files.push(...(await filesUnder(path)))
    else files.push({ path, size: info.size })
  }
  return files
}

/** The directories directly under `dir`; a missing `dir` has none. */
async function subdirs(dir: string): Promise<(Dated & { readonly path: string })[]> {
  const names = await readdir(dir).catch((error: unknown) => {
    if (isMissing(error)) return [] as string[]
    throw error
  })
  const dirs: (Dated & { readonly path: string })[] = []
  for (const name of names) {
    const path = join(dir, name)
    const info = await stat(path)
    if (info.isDirectory()) dirs.push({ name, path, mtimeMs: info.mtimeMs })
  }
  return dirs
}

/** The label `.basalt/shots/last.json` names, which a run still reads; none when the file is absent. */
async function pinnedLabels(root: string): Promise<Set<string>> {
  const text = await readFile(join(root, '.basalt/shots/last.json'), 'utf8').catch(
    (error: unknown) => {
      if (isMissing(error)) return null
      throw error
    },
  )
  if (text === null) return new Set()
  const out = (JSON.parse(text) as { out?: unknown }).out
  const label = typeof out === 'string' ? labelOf(out) : null
  return new Set(label ? [label] : [])
}

export async function retainOutput(
  root: string,
  opts: { readonly keep?: number; readonly apply: boolean },
): Promise<RetainReport> {
  const keep = opts.keep ?? KEEP
  const parity = join(root, '.design-parity')
  const shots = join(root, '.evidence', 'v3-shots')

  const labelRemovals = labelsToRemove(await subdirs(parity), keep, await pinnedLabels(root))
  const labelFiles = (
    await Promise.all(labelRemovals.map((name) => filesUnder(join(parity, name))))
  ).flat()

  const folders: (Dated & {
    readonly path: string
    readonly pngs: File[]
    readonly dist: File[]
  })[] = []
  for (const dir of await subdirs(shots)) {
    const files = await filesUnder(dir.path)
    const pngs = files.filter((file) => file.path.endsWith('.png'))
    const dist = files.filter((file) => file.path.startsWith(join(dir.path, 'dist') + '/'))
    if (pngs.length > 0 || dist.length > 0) folders.push({ ...dir, pngs, dist })
  }
  const trimmed = new Set(foldersToTrim(folders, keep))
  const trimmedFolders = folders.filter((folder) => trimmed.has(folder.name))
  const shotFiles = trimmedFolders.flatMap((folder) => [...folder.pngs, ...folder.dist])
  const distDirs = trimmedFolders.map((folder) => join(folder.path, 'dist'))

  if (opts.apply) {
    for (const name of labelRemovals) await rm(join(parity, name), { recursive: true, force: true })
    for (const dir of distDirs) await rm(dir, { recursive: true, force: true })
    for (const folder of trimmedFolders) {
      for (const png of folder.pngs) await rm(png.path, { force: true })
    }
  }
  const bytes = [...labelFiles, ...shotFiles].reduce((sum, file) => sum + file.size, 0)
  return {
    apply: opts.apply,
    labelsRemoved: labelRemovals,
    filesRemoved: labelFiles.length + shotFiles.length,
    bytesRemoved: bytes,
  }
}

export function summarizeRetain(report: RetainReport): string {
  const verb = report.apply ? 'removed' : 'would remove'
  const mib = (report.bytesRemoved / 1024 / 1024).toFixed(1)
  const head = `[retain] ${verb} ${report.labelsRemoved.length} label dirs and ${report.filesRemoved} files (${mib} MiB)`
  return [head, ...report.labelsRemoved.map((name) => `  .design-parity/${name}`)].join('\n')
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      root: { type: 'string' },
      keep: { type: 'string' },
      apply: { type: 'boolean', default: false },
    },
  })
  const keep = values.keep === undefined ? KEEP : Number(values.keep)
  if (!Number.isInteger(keep) || keep < 1) {
    throw new Error(`--keep must be a whole number of at least 1, got ${values.keep}`)
  }
  const root = resolve(values.root ?? join(import.meta.dir, '../..'))
  console.log(summarizeRetain(await retainOutput(root, { keep, apply: values.apply ?? false })))
}
