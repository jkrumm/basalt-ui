/**
 * The ratchet: a ceiling goes down freely and up only with a named reason. Each row's ceiling is its
 * `ceiling` literal plus its raise files (`raises.ts`). Every area file and raise directory is compared
 * with its `origin/master` version; a row whose ceiling rose needs raise files added since, whose
 * `by` cover the rise, each with a reason and a repo other than argo, or argo with its plan row
 * (docs/v3/concepts/migration-release.md § 10). No base file (a new area, no `origin/master` ref) passes.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

import { REPO_ROOT } from './lib'
import type { AreaModule } from './lib'
import {
  RAISES_DIR,
  effectiveCeiling,
  gitBaseRaises,
  parseRaise,
  readRaiseFiles,
  sumBy,
  validRaises,
} from './raises'
import type { RaiseFiles } from './raises'

/** The base-branch source of an area file, or `null` when it has none. */
export type ReadBase = (file: string) => string | null

export function gitBase(file: string): string | null {
  const path = relative(REPO_ROOT, file).split(sep).join('/')
  const shown = Bun.spawnSync(['git', '-C', REPO_ROOT, 'show', `origin/master:${path}`], {
    stderr: 'ignore',
  })
  return shown.exitCode === 0 ? shown.stdout.toString() : null
}

/**
 * Evaluate base-branch source: written to a temp file with its imports anchored to the real tree.
 * `null` when the base imports a module this branch deleted: that base cannot be evaluated, and the
 * rows it held have no ceiling to be raised from.
 */
export async function loadBase(file: string, source: string): Promise<AreaModule | null> {
  const anchored = source.replace(
    /\bfrom\s*(['"])([^'"]+)\1/g,
    (_, quote: string, spec: string) => {
      try {
        return `from ${quote}${Bun.resolveSync(spec, dirname(file))}${quote}`
      } catch {
        return `from ${quote}${spec}${quote}`
      }
    },
  )
  const dir = mkdtempSync(join(tmpdir(), 'budget-base-'))
  try {
    const path = join(dir, basename(file))
    writeFileSync(path, anchored)
    return (await import(pathToFileURL(path).href)) as AreaModule
  } catch (error) {
    if (error instanceof Error && /Cannot find module/.test(error.message)) return null
    throw error
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/**
 * One line per raised ceiling that no valid new raise file covers, and per raise file that is not
 * valid. Rows join on `id` across every area file, so a row moved between areas keeps its history; a
 * row under a new id is a new row.
 */
export async function ratchetViolations({
  files,
  readBase,
  raisesDir = RAISES_DIR,
  readBaseRaises = gitBaseRaises,
}: {
  files: readonly string[]
  readBase: ReadBase
  /** Where the raise files live. Defaults to `raises/` beside this file. */
  raisesDir?: string
  readBaseRaises?: (dir: string) => RaiseFiles
}): Promise<string[]> {
  const baseRaises = readBaseRaises(raisesDir)
  const baseCeilings = new Map<string, number>()
  for (const file of files) {
    const source = readBase(file)
    if (source === null) continue
    const base = await loadBase(file, source)
    for (const row of base?.rows ?? []) {
      baseCeilings.set(row.id, effectiveCeiling(row.ceiling, baseRaises.get(row.id)))
    }
  }

  const currentRaises = readRaiseFiles(raisesDir)
  const violations: string[] = []
  const rowIds = new Set<string>()
  for (const file of files) {
    const current = (await import(pathToFileURL(file).href)) as AreaModule
    for (const row of current.rows) {
      rowIds.add(row.id)
      const own = currentRaises.get(row.id)
      const from = baseCeilings.get(row.id)
      const to = effectiveCeiling(row.ceiling, own)
      if (from === undefined || to <= from) continue
      const known = baseRaises.get(row.id)
      const added = new Map([...validRaises(own)].filter(([name]) => !known?.has(name)))
      if (sumBy(added) >= to - from) continue
      const covered = sumBy(added)
      violations.push(
        `${basename(file, '.ts')}/${row.id}: ceiling ${from} → ${to}, ${
          covered === 0
            ? 'no new raise file'
            : `the new raise files add ${covered}, not ${to - from}; a raise is a new file`
        } under raises/${row.id}/ { by, reason, repo } covers it`,
      )
    }
  }

  for (const [id, named] of currentRaises) {
    if (!rowIds.has(id)) violations.push(`raises/${id}: no row has this id`)
    for (const [name, text] of named) {
      const raise = parseRaise(text)
      if (typeof raise === 'string') violations.push(`raises/${id}/${name}: ${raise}`)
    }
  }
  return violations
}
