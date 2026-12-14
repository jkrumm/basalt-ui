/* oxlint-disable no-console -- CLI entry point: the plan and the removals go to the terminal */
/**
 * Retention for the gitignored harness output that grows with every round: `.design-parity/` (the
 * boards) and `.evidence/v3-shots/` (the playground shots). `compare.ts` and `shots.ts` call
 * `retainAfterWrite` once their output is written, so the trees stay bounded without a person: in the
 * checkout they ran in and in the main checkout, where cycle leads copy their shots. A retention that
 * fails warns and never fails that run. The CLI prunes one checkout and is a dry run unless
 * `--apply` is given:
 *
 *   bun scripts/evidence/retain.ts [--root <repo>] [--keep <n>] [--apply]
 *
 * The rule, with `keep` = 3 by default:
 * - `.design-parity/`: `keel/` (the Keel reference every board reads) and `bench/` (the human reference
 *   bench) always stay. Of the other
 *   label directories the `keep` most recently written stay, and so does the one the shot pointer
 *   (`.basalt/last-shot.json`) names; the rest are removed.
 * - `.evidence/v3-shots/`: of the folders that hold PNGs or a `dist/` build tree, the `keep` most
 *   recently written keep everything; in the others both go. Text beside them (prompts, scripts,
 *   reviews) stays, and top-level PNGs (overwritten by name on each run) stay.
 *
 * "Most recently written" is the newest file under a directory, not the directory's own mtime: a run
 * that rewrites files in place does not bump the directory's mtime, and it must still count as new.
 */
import { readFile, readdir, rm, stat } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

export const KEEP = 3
const KEEL = 'keel'
/** The human reference bench (`make bench`): its shots are the reference, never swept. */
const BENCH = 'bench'

export type Dated = { readonly name: string; readonly mtimeMs: number }
export type RetainReport = {
  readonly apply: boolean
  readonly labelsRemoved: readonly string[]
  readonly filesRemoved: number
  readonly bytesRemoved: number
}

/** The `keep` most recently written names, newest first; equal times sort by name. */
export function newestNames(items: readonly Dated[], keep: number): string[] {
  return items
    .toSorted((a, b) => b.mtimeMs - a.mtimeMs || a.name.localeCompare(b.name))
    .slice(0, Math.max(0, keep))
    .map((item) => item.name)
}

/** Label directories to remove: all but `keel` and `bench`, the `pinned` label and the `keep` most recently written. */
export function labelsToRemove(
  labels: readonly Dated[],
  keep: number,
  pinned: ReadonlySet<string> = new Set(),
): string[] {
  const candidates = labels.filter((label) => label.name !== KEEL && label.name !== BENCH)
  const kept = new Set([...newestNames(candidates, keep), ...pinned])
  return candidates
    .map((label) => label.name)
    .filter((name) => !kept.has(name))
    .toSorted()
}

/** Shot folders whose PNGs and dist builds go: every folder but the `keep` most recently written. */
export function foldersToTrim(folders: readonly Dated[], keep: number): string[] {
  const kept = new Set(newestNames(folders, keep))
  return folders.map((folder) => folder.name).filter((name) => !kept.has(name))
}

type File = { readonly path: string; readonly size: number; readonly mtimeMs: number }

/** The label the shot pointer (`.basalt/last-shot.json`) names, which a diff-mode round still reads; none when absent. */
async function pinnedLabels(root: string): Promise<Set<string>> {
  const text = await readFile(join(root, '.basalt/last-shot.json'), 'utf8').catch(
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

/** The label a shot out dir sits under: `.design-parity/w53/trial-v7` gives `w53`. */
export function labelOf(out: string): string | null {
  return /^\.design-parity\/([^/]+)/.exec(out)?.[1] ?? null
}

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT'
}

/** The names in `dir`; a missing directory has none. */
async function namesIn(dir: string): Promise<string[]> {
  return readdir(dir).catch((error: unknown) => {
    if (isMissing(error)) return [] as string[]
    throw error
  })
}

/** Every file under `dir`, recursively. An entry a concurrent run removed in the meantime is skipped. */
async function filesUnder(dir: string): Promise<File[]> {
  const files: File[] = []
  for (const name of await namesIn(dir)) {
    const path = join(dir, name)
    const info = await stat(path).catch((error: unknown) => {
      if (isMissing(error)) return null
      throw error
    })
    if (info === null) continue
    if (info.isDirectory()) files.push(...(await filesUnder(path)))
    else files.push({ path, size: info.size, mtimeMs: info.mtimeMs })
  }
  return files
}

/** The newest file's mtime; an empty directory has none, so it ranks oldest. */
function newestMtime(files: readonly File[]): number {
  return files.reduce((newest, file) => Math.max(newest, file.mtimeMs), 0)
}

async function childDirs(dir: string): Promise<string[]> {
  const dirs: string[] = []
  for (const name of await namesIn(dir)) {
    const info = await stat(join(dir, name)).catch((error: unknown) => {
      if (isMissing(error)) return null
      throw error
    })
    if (info?.isDirectory()) dirs.push(name)
  }
  return dirs
}

export async function retainOutput(
  root: string,
  opts: { readonly keep?: number; readonly apply: boolean },
): Promise<RetainReport> {
  const keep = opts.keep ?? KEEP
  const parity = join(root, '.design-parity')
  const shots = join(root, '.evidence', 'v3-shots')

  const labels = await Promise.all(
    (await childDirs(parity)).map(async (name) => {
      const files = await filesUnder(join(parity, name))
      return { name, mtimeMs: newestMtime(files), files }
    }),
  )
  const labelRemovals = labelsToRemove(labels, keep, await pinnedLabels(root))
  const labelFiles = labels
    .filter((label) => labelRemovals.includes(label.name))
    .flatMap((label) => label.files)

  const folders: (Dated & { readonly pngs: File[]; readonly dist: File[] })[] = []
  for (const name of await childDirs(shots)) {
    const files = await filesUnder(join(shots, name))
    const pngs = files.filter((file) => file.path.endsWith('.png'))
    const dist = files.filter((file) => file.path.startsWith(join(shots, name, 'dist') + '/'))
    if (pngs.length > 0 || dist.length > 0) {
      folders.push({ name, mtimeMs: newestMtime(files), pngs, dist })
    }
  }
  const trimmed = new Set(foldersToTrim(folders, keep))
  const trimmedFolders = folders.filter((folder) => trimmed.has(folder.name))
  const shotFiles = trimmedFolders.flatMap((folder) => [...folder.pngs, ...folder.dist])

  if (opts.apply) {
    for (const name of labelRemovals) await rm(join(parity, name), { recursive: true, force: true })
    for (const folder of trimmedFolders) {
      await rm(join(shots, folder.name, 'dist'), { recursive: true, force: true })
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

/** The checkout at `root` and the repository's main checkout (one entry when they are the same). */
export async function checkoutsOf(root: string): Promise<string[]> {
  const common =
    await Bun.$`git -C ${root} rev-parse --path-format=absolute --git-common-dir`.text()
  return [...new Set([resolve(root), dirname(common.trim())])]
}

function warnSkipped(what: string, error: unknown): void {
  console.warn(`[retain] skipped ${what}: ${String(error)}`)
}

/** The writers' entry: applies the rule to both checkouts. Their output is already written, so a failure only warns. */
export async function retainAfterWrite(root: string): Promise<void> {
  const checkouts = await checkoutsOf(root).catch((error: unknown) => {
    warnSkipped('the main checkout', error)
    return [root]
  })
  for (const checkout of checkouts) {
    try {
      const report = await retainOutput(checkout, { apply: true })
      console.error(`${summarizeRetain(report)}\n  in ${checkout}`)
    } catch (error) {
      warnSkipped(checkout, error)
    }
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
