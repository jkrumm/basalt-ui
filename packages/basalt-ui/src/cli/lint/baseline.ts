/**
 * The adoption baseline, `.basalt/baseline.json`: the findings an app already had when it took the
 * guards on, counted per file and rule. `lint` passes a file's rule while it holds no more than its
 * count and reports every finding of it above that (no line says which one is new). The count only
 * goes down: `lint --baseline` writes the file once and refuses while it exists, `lint --stats`
 * lowers it, and a full `lint` fails while it holds more than is left, so a fixed finding cannot
 * make room for a new one. A renamed file carries its counts with `lint --stats --rename old=new`.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

import type { Finding } from './engine'

export const BASELINE_PATH = '.basalt/baseline.json'

/**
 * Never baselined: a dead or reasonless directive is fixed, not kept, and a file a scanner cannot
 * parse hides whatever else it holds. oxlint reports both under one id; stylelint names a directive
 * report `--report-*` and a syntax error `CssSyntaxError`.
 */
const isNever = (id: string): boolean =>
  id === 'basalt/waiver-needs-reason' ||
  id === 'oxlint/unused-directive' ||
  id === 'stylelint/parse-error' ||
  id === 'stylelint/CssSyntaxError' ||
  id.startsWith('stylelint/--report-')

/** Install-relative file -> rule id -> findings tolerated. */
export type Baseline = Record<string, Record<string, number>>

const isCounts = (value: unknown): value is Record<string, number> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((n) => Number.isInteger(n) && (n as number) > 0)

export function parseBaseline(text: string): { baseline: Baseline } | { error: string } {
  const bad = {
    error: `${BASELINE_PATH} does not parse as { "<file>": { "<rule>": <count> } }: restore it from git`,
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return bad
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return bad
  return Object.values(parsed).every(isCounts) ? { baseline: parsed as Baseline } : bad
}

/** The install's baseline, or null when it has none; a broken file throws, so no run reads past it. */
export function readBaseline(dir: string): Baseline | null {
  let text: string
  try {
    text = readFileSync(resolve(dir, BASELINE_PATH), 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
  const read = parseBaseline(text)
  if ('error' in read) throw new Error(read.error)
  return read.baseline
}

/** The findings a baseline may hold, counted. */
export function countFindings(findings: readonly Finding[]): Baseline {
  const counts: Baseline = {}
  for (const { file, id } of findings) {
    if (isNever(id)) continue
    const rules = (counts[file] ??= {})
    rules[id] = (rules[id] ?? 0) + 1
  }
  return counts
}

export const baselineSize = (baseline: Baseline): number =>
  Object.values(baseline)
    .flatMap((rules) => Object.values(rules))
    .reduce((sum, n) => sum + n, 0)

const sortedEntries = <T>(record: Record<string, T>): [string, T][] =>
  Object.entries(record).toSorted(([a], [b]) => a.localeCompare(b))

/** Writes the canonical bytes, or removes the file when nothing is left; true when it changed. */
export function writeBaseline(dir: string, baseline: Baseline): boolean {
  const path = resolve(dir, BASELINE_PATH)
  const rows = sortedEntries(baseline).map(
    ([file, rules]) => [file, Object.fromEntries(sortedEntries(rules))] as const,
  )
  const next = rows.length === 0 ? null : `${JSON.stringify(Object.fromEntries(rows), null, 2)}\n`
  let current: string | null = null
  try {
    current = readFileSync(path, 'utf8')
  } catch {
    // no file yet
  }
  if (current === next) return false
  if (next === null) rmSync(path, { force: true })
  else {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, next, 'utf8')
  }
  return true
}

/** The findings to report: all of a file's rule once it holds more than its count, else none. */
export function applyBaseline(
  findings: readonly Finding[],
  baseline: Baseline | null,
): { reported: Finding[]; held: number } {
  if (baseline === null) return { reported: [...findings], held: 0 }
  const counts = countFindings(findings)
  const reported = findings.flatMap((f) => {
    const allowed = isNever(f.id) ? undefined : baseline[f.file]?.[f.id]
    if (allowed === undefined) return [f]
    const found = counts[f.file]?.[f.id] ?? 0
    return found <= allowed
      ? []
      : [{ ...f, message: `${f.message} (${found} in this file, ${allowed} baselined)` }]
  })
  return { reported, held: findings.length - reported.length }
}

/** One `--rename old=new` pair: install-relative paths. */
export type Rename = { from: string; to: string }

/**
 * The baseline with each renamed file's counts moved to its new path, none raised: the old path must
 * hold counts and be gone, the new one must be there and hold none, so a copy or a second file cannot
 * inherit room. `lowerBaseline` then caps the moved counts at what the new file holds.
 */
export function renameBaseline(
  baseline: Baseline,
  renames: readonly Rename[],
  { exists }: { exists: (file: string) => boolean },
): { baseline: Baseline } | { error: string } {
  const next: Baseline = { ...baseline }
  for (const { from, to } of renames) {
    const counts = next[from]
    if (counts === undefined)
      return { error: `--rename: ${from} holds nothing in ${BASELINE_PATH}` }
    if (from === to) return { error: `--rename: ${from} is renamed to itself` }
    if (exists(from)) {
      return { error: `--rename: ${from} still exists; only a file that moved carries its counts` }
    }
    if (!exists(to)) return { error: `--rename: ${to} does not exist` }
    if (next[to] !== undefined) {
      return {
        error: `--rename: ${to} already holds counts in ${BASELINE_PATH}; fix its findings instead`,
      }
    }
    delete next[from]
    next[to] = counts
  }
  return { baseline: next }
}

/**
 * The baseline a full scan's `findings` leave: each count lowered to what is there, none raised. A
 * file a scanner could not read (or with a dead directive) keeps its counts until it is clean of that.
 */
export function lowerBaseline(baseline: Baseline, findings: readonly Finding[]): Baseline {
  const counts = countFindings(findings)
  const unread = new Set(findings.filter((f) => isNever(f.id)).map((f) => f.file))
  return Object.fromEntries(
    Object.entries(baseline).flatMap(([file, rules]) => {
      if (unread.has(file)) return [[file, rules]]
      const left = Object.entries(rules).flatMap(([id, n]) => {
        const now = Math.min(n, counts[file]?.[id] ?? 0)
        return now > 0 ? [[id, now] as const] : []
      })
      return left.length > 0 ? [[file, Object.fromEntries(left)]] : []
    }),
  )
}
