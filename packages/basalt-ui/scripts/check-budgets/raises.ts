/**
 * The raise files: how a ceiling goes up. A raise is one JSON file, `raises/<row id>/<name>.json`
 * holding `{ "by", "reason", "repo" }` (plus `row` when the repo is argo), and a row's ceiling is its `ceiling` literal plus the `by`
 * of every file under its id. `check-budgets.ts --write` creates it with an empty `reason`. A branch that grows a row adds its own file and edits no shared line,
 * so two branches that grow the same row rebase over each other with no conflict and no re-measure.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import { REPO_ROOT } from './lib'
import type { Raise } from './lib'

export const RAISES_DIR = join(import.meta.dir, 'raises')

/** Raise file text by row id, then by file name (`<name>.json`). */
export type RaiseFiles = ReadonlyMap<string, ReadonlyMap<string, string>>

const NO_FILES: ReadonlyMap<string, string> = new Map()

/** The raise files under `dir`; an absent directory holds none. */
export function readRaiseFiles(dir: string): RaiseFiles {
  const files = new Map<string, Map<string, string>>()
  if (!existsSync(dir)) return files
  for (const group of readdirSync(dir, { withFileTypes: true })) {
    if (!group.isDirectory()) continue
    const named = new Map<string, string>()
    for (const name of readdirSync(join(dir, group.name)).filter((n) => n.endsWith('.json'))) {
      named.set(name, readFileSync(join(dir, group.name, name), 'utf8'))
    }
    files.set(group.name, named)
  }
  return files
}

/** The raise files of `origin/master`, read with two git calls however many there are. */
export function gitBaseRaises(
  dir: string,
  { root = REPO_ROOT, ref = 'origin/master' }: { root?: string; ref?: string } = {},
): RaiseFiles {
  const files = new Map<string, Map<string, string>>()
  const path = relative(root, dir).split(sep).join('/')
  const listed = Bun.spawnSync(['git', '-C', root, 'ls-tree', '-r', ref, '--', path], {
    stderr: 'ignore',
  })
  if (listed.exitCode !== 0) return files
  const entries = listed.stdout
    .toString()
    .split('\n')
    .flatMap((line) => {
      const [meta = '', name = ''] = line.split('\t')
      const [group, file, ...deeper] = name.slice(path.length + 1).split('/')
      const sha = meta.split(' ')[2]
      if (sha === undefined || !group || !file?.endsWith('.json') || deeper.length > 0) return []
      return [{ sha, group, file }]
    })
  if (entries.length === 0) return files

  const blobs = Bun.spawnSync(['git', '-C', root, 'cat-file', '--batch'], {
    stdin: Buffer.from(entries.map((e) => e.sha).join('\n') + '\n'),
    stderr: 'ignore',
  })
  if (blobs.exitCode !== 0) return files
  const out = blobs.stdout
  let at = 0
  for (const { group, file } of entries) {
    const headerEnd = out.indexOf(10, at)
    const size = Number(out.subarray(at, headerEnd).toString().split(' ')[2])
    const text = out.subarray(headerEnd + 1, headerEnd + 1 + size).toString()
    at = headerEnd + 1 + size + 1
    const named = files.get(group) ?? new Map<string, string>()
    named.set(file, text)
    files.set(group, named)
  }
  return files
}

/** The factory plan row of an Argo gap, as the plan names it. */
const ARGO_ROW = /^argo:[a-z0-9]+(-[a-z0-9]+)*$/

/** A raise file's entry, or why it is not one. */
export function parseRaise(text: string): Raise | string {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return 'is not JSON'
  }
  const fields = (raw ?? {}) as Record<string, unknown>
  const { by, repo, row } = fields
  const reason = fields['reason'] ?? fields['consumer']
  if (typeof by !== 'number' || !Number.isInteger(by) || by <= 0)
    return 'its `by` is not a positive integer'
  if (typeof reason !== 'string' || reason.trim() === '') return 'names no reason'
  if (typeof repo !== 'string' || repo.trim() === '') return 'names no repo'
  if (repo.trim().toLowerCase() !== 'argo') return { by, reason, repo }
  if (typeof row !== 'string' || !ARGO_ROW.test(row))
    return 'names argo with no plan row; add `row`: "argo:<row id>", or name a consumer outside argo'
  return { by, reason, repo, row }
}

/** A file `--write` left behind: its `reason` is still empty. */
function awaitsReason(text: string): boolean {
  try {
    return (JSON.parse(text) as { reason?: unknown }).reason === ''
  } catch {
    return false
  }
}

/**
 * Write the raise file of a breach, its `reason` left for the author, and return its path. A file of
 * this name still waiting for its reason is replaced; any other gets a numbered sibling.
 */
export function writeRaiseFile(dir: string, id: string, name: string, by: number): string {
  const group = join(dir, id)
  mkdirSync(group, { recursive: true })
  let path = join(group, `${name}.json`)
  for (let n = 2; existsSync(path) && !awaitsReason(readFileSync(path, 'utf8')); n++)
    path = join(group, `${name}-${n}.json`)
  writeFileSync(path, `${JSON.stringify({ by, reason: '', repo: 'basalt-ui' }, null, 2)}\n`)
  return path
}

/** A raise file's name from the branch: `issue-<n>` on a factory branch, else the branch itself. */
export function raiseName(root: string = REPO_ROOT): string {
  const run = Bun.spawnSync(['git', '-C', root, 'rev-parse', '--abbrev-ref', 'HEAD'], {
    stderr: 'ignore',
  })
  const branch = run.exitCode === 0 ? run.stdout.toString().trim() : ''
  const issue = /^factory\/(\d+)/.exec(branch)?.[1]
  if (issue !== undefined) return `issue-${issue}`
  if (branch === '' || branch === 'HEAD') return 'raise'
  return branch.replaceAll(/[^a-zA-Z0-9]+/g, '-')
}

/** The valid entries of one row's raise files, by file name; an invalid file adds nothing. */
export function validRaises(files: ReadonlyMap<string, string> = NO_FILES): Map<string, Raise> {
  const valid = new Map<string, Raise>()
  for (const [name, text] of files) {
    const raise = parseRaise(text)
    if (typeof raise !== 'string') valid.set(name, raise)
  }
  return valid
}

export function sumBy(raises: ReadonlyMap<string, Raise>): number {
  let sum = 0
  for (const { by } of raises.values()) sum += by
  return sum
}

/** The rows with each ceiling at its effective value: literal plus raise files. What the runner gates on, and what a test reads. */
export function raisedRows<T extends { id: string; ceiling: number }>(
  rows: readonly T[],
  dir: string = RAISES_DIR,
): T[] {
  const raises = readRaiseFiles(dir)
  return rows.map((row) => ({ ...row, ceiling: effectiveCeiling(row.ceiling, raises.get(row.id)) }))
}

/** A row's ceiling: its literal plus its raise files. */
export function effectiveCeiling(
  literal: number,
  files: ReadonlyMap<string, string> | undefined,
): number {
  return literal + sumBy(validRaises(files))
}
