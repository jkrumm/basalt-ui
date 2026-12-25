// Doctor's design-loop section: the stale-board notice and the optional-Playwright probe. The notice
// is a stat-walk only — it never reads a file body, never throws.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import type { Dirent } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve, sep } from 'node:path'

import { playwrightInstall } from './package-manager'
import { findPlaywright } from './playwright-home'

const LAST_SHOT = join('.basalt', 'last-shot.json')
const SKIPPED_DIRS = new Set(['node_modules', 'dist', '.git', '.basalt'])
const UI_FILE = /\.(tsx|css)$/
/** Directories plus UI files visited before the walk gives up; other files are free, so a big non-UI tree cannot pin the notice on. */
const WALK_CAP = 5000

export const SITE_BOARD_NOTICE =
  'UI changed since the last board — run basalt-ui shot <routes> --dist dist and the basalt-site-reviewer'

export const BOARD_NOTICE =
  'UI changed since the last board — run basalt-ui shot <routes> and the basalt-design-reviewer (/basalt-design)'

/** `newest`: latest UI mtime in ms, null when none. `truncated`: the cap hit, so `newest` may be stale. */
type Walk = { newest: number | null; truncated: boolean }

function mtimeOf(path: string): number | null {
  try {
    return statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? null
  } catch {
    return null
  }
}

function walkUi(cwd: string, roots: string[], cap: number): Walk {
  const walk: Walk = { newest: null, truncated: false }
  const stack = roots.map((root) => resolve(cwd, root))
  let visited = 0
  for (let dir = stack.pop(); dir !== undefined; dir = stack.pop()) {
    if (++visited > cap) return { ...walk, truncated: true }
    let entries: Dirent[]
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch (error) {
      // Only a missing dir means "no UI here"; anything else leaves the scan unknown.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') walk.truncated = true
      continue
    }
    for (const entry of entries) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) {
        if (!SKIPPED_DIRS.has(entry.name)) stack.push(path)
        continue
      }
      if (!UI_FILE.test(entry.name)) continue
      if (++visited > cap) return { ...walk, truncated: true }
      const mtime = mtimeOf(path)
      if (mtime !== null && (walk.newest === null || mtime > walk.newest)) walk.newest = mtime
    }
  }
  return walk
}

/** `ok`: how many shots of the round succeeded; null in a record written before it was counted. */
type BoardRecord = { at: number; ok: number | null }

/** One folder's record, or null when it is absent, corrupt or has no parseable `at`. */
function readRecord(folder: string): BoardRecord | null {
  try {
    const last: unknown = JSON.parse(readFileSync(resolve(folder, LAST_SHOT), 'utf8'))
    if (typeof last !== 'object' || last === null) return null
    const { at, ok } = last as { at?: unknown; ok?: unknown }
    if (typeof at !== 'string') return null
    const ms = Date.parse(at)
    return Number.isNaN(ms) ? null : { at: ms, ok: typeof ok === 'number' ? ok : null }
  } catch {
    return null
  }
}

/**
 * Where `shot` may have recorded a round: the install root, and each declared root's package folder
 * (the nearest folder at or above it, below the install root, with a `package.json`).
 */
function recordFolders(cwd: string, roots: string[]): string[] {
  const top = resolve(cwd)
  const folders = new Set([top])
  for (const root of roots) {
    for (let dir = resolve(top, root); dir.startsWith(top + sep); dir = dirname(dir)) {
      if (mtimeOf(join(dir, 'package.json')) === null) continue
      folders.add(dir)
      break
    }
  }
  return [...folders]
}

/**
 * The notice line when a UI file is newer than the newest board, no valid board exists, or the walk
 * hit its cap (unknown is reported, never "fresh"); else null. A round with no successful shot is no
 * board. The signal is mtime-based, so a checkout or rebase can fire it on unchanged UI — a
 * documented trade-off for a stat-only check.
 */
export function staleBoardNotice(
  cwd: string,
  roots: string[],
  walkCap: number = WALK_CAP,
  site = false,
): string | null {
  const notice = site ? SITE_BOARD_NOTICE : BOARD_NOTICE
  const records = recordFolders(cwd, roots)
    .map(readRecord)
    .filter((record) => record !== null)
  // A site that never shot has no board to be stale against: its first shot is its own call.
  if (site && records.length === 0) return null
  const { newest, truncated } = walkUi(cwd, roots, walkCap)
  if (truncated) return notice
  if (newest === null) return null
  const boards = records.filter((record) => record.ok !== 0).map((record) => record.at)
  return boards.length === 0 || newest > Math.max(...boards) ? notice : null
}

/** Loads `<id>/package.json` from one directory; throws when unresolvable. */
export type PackageLoader = (id: string) => { version?: string }

/** The consumer's Playwright version, found where `shot` finds it, or null when absent. */
export function playwrightVersion(
  cwd: string,
  loaderAt: (dir: string) => PackageLoader = (dir) => createRequire(resolve(dir, 'package.json')),
): string | null {
  const hit = findPlaywright(cwd, (dir, name) => {
    try {
      return loaderAt(dir)(`${name}/package.json`).version ?? 'unknown'
    } catch {
      return null // try the next candidate
    }
  })
  return hit?.found ?? null
}

/** Test seams for {@link designLoopLines}. */
export type DesignLoopProbes = {
  notice?: (cwd: string, roots: string[], site: boolean) => string | null
  playwright?: (cwd: string) => string | null
}

/**
 * Doctor's design-loop section: advisory info lines only. They never count as a warning, so they
 * cannot change doctor's verdict or its "All checks passed" line.
 */
export function designLoopLines(
  cwd: string,
  roots: string[],
  probes: DesignLoopProbes = {},
  /** Every declared root is a `site`: the notice names the site reviewer. */
  site = false,
): string[] {
  const lines: string[] = []
  const notice = (probes.notice ?? ((c, r, s) => staleBoardNotice(c, r, undefined, s)))(
    cwd,
    roots,
    site,
  )
  if (notice !== null) lines.push(`  → ${notice}`)
  const playwright = (probes.playwright ?? playwrightVersion)(cwd)
  lines.push(
    playwright === null
      ? `  → playwright is not installed (optional, needed by basalt-ui shot): ${playwrightInstall(cwd)}`
      : `  ✓ playwright resolves (${playwright === 'unknown' ? 'version unknown' : playwright}; optional: basalt-ui shot)`,
  )
  return lines
}
