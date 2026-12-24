/**
 * The raise files of the Astro matrix: how a byte budget goes up. A branch that grows a part writes one file of its own,
 * `docs/v3/verdicts/astro-matrix-raises/issue-<n>.json`, holding `{ "reason", "by": { "<key>": <bytes> } }`, and leaves
 * the record and its .md alone, so two branches that raise the same budget rebase over each other with no conflict.
 * A budget is the record's number plus the `by` of every file. `matrix.ts --fold` moves the raises into the record.
 *
 * Keys: `<part id>.js|further|css`, `family:<name>.<mode>`, `runtime.js`.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

import type { MatrixRecord } from './matrix'

export type RaiseFile = { reason: string; by: Record<string, number> }

export const RAISES_DIR = join(import.meta.dir, '../../../docs/v3/verdicts/astro-matrix-raises')

/** Every raise file by name; an invalid one throws, so a typo never passes as no raise. */
export function readRaises(dir: string = RAISES_DIR): Map<string, RaiseFile> {
  const files = new Map<string, RaiseFile>()
  if (!existsSync(dir)) return files
  for (const name of readdirSync(dir)
    .filter((n) => n.endsWith('.json'))
    .toSorted()) {
    const { reason, by } = JSON.parse(readFileSync(join(dir, name), 'utf8')) as Partial<RaiseFile>
    const valid =
      typeof reason === 'string' &&
      reason.trim() !== '' &&
      Object.values(by ?? {}).every((n) => Number.isSafeInteger(n) && n > 0) &&
      by !== undefined
    if (!valid)
      throw new Error(`${join(dir, name)}: expected a reason and positive byte raises in by`)
    files.set(name, { reason, by })
  }
  return files
}

/** The record with every budget at its effective value, each raised line with its reasons. */
export function withRaises(
  rec: MatrixRecord,
  raises: ReadonlyMap<string, RaiseFile>,
): MatrixRecord {
  const out = structuredClone(rec)
  for (const [name, { reason, by }] of raises)
    for (const [key, bytes] of Object.entries(by)) {
      const dot = key.lastIndexOf('.')
      const id = key.slice(0, dot)
      const field = key.slice(dot + 1)
      const line = id.startsWith('family:')
        ? out.families.find((f) => `family:${f.family}` === id)
        : id === 'runtime'
          ? out.runtime
          : out.parts.find((p) => p.id === id)
      // a removed part leaves its raise with nothing to add to
      if (!line) continue
      const budgets = (
        'budget' in line ? line.budget : id === 'runtime' ? line : line.js
      ) as Record<string, number>
      if (budgets[field] === undefined) throw new Error(`${name}: unknown budget ${key}`)
      budgets[field] += bytes
      line.raised = line.raised?.includes(reason)
        ? line.raised
        : [line.raised, reason].filter(Boolean).join('; ')
    }
  return out
}

/** Add one run's raises to the branch's own file. */
export function writeRaise(dir: string, name: string, raise: RaiseFile): string {
  const path = join(dir, `${name}.json`)
  const had = readRaises(dir).get(`${name}.json`)
  const by = { ...had?.by }
  for (const [key, bytes] of Object.entries(raise.by)) by[key] = (by[key] ?? 0) + bytes
  const reason =
    had && !had.reason.includes(raise.reason) ? `${had.reason}; ${raise.reason}` : raise.reason
  mkdirSync(dir, { recursive: true })
  writeFileSync(path, `${JSON.stringify({ reason, by }, null, 2)}\n`)
  return path
}
