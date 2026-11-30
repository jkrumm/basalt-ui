/**
 * The record, `.basalt/record.txt`: one line per waived rule and one per seam use, sorted, with no
 * line numbers, so an edit that adds none leaves it alone and a new one is a `+` line in the pull
 * request's diff. `lint --stats` writes it and nothing else does; `sync --check` and `doctor` fail
 * while it differs from the count. It has no ceiling: it is read, not budgeted. An install with
 * neither a waiver nor a seam needs no file.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

import { rootFiles } from './engine'
import type { Project } from './engine'
import { countSource } from './stats'
import type { SourceCount, Waiver } from './stats'

export const RECORD_PATH = '.basalt/record.txt'

/** The command every staleness message hands the reader. */
export const RECORD_COMMAND = '`basalt-ui lint --stats`'

const HEADER = [
  '# Every waived rule and every seam use in this app, one line each.',
  '# Written by `basalt-ui lint --stats`: commit it, never edit it by hand.',
]

function waiverLine({ rule, file, reason, held }: Waiver): string {
  const holds = held === undefined ? '' : ` (file-level directive, holds ${held} findings)`
  return `waiver ${rule} ${file}${holds} -- ${reason === '' ? '(no reason)' : reason}`
}

/** The record's lines for one count; a repeated use is a repeated line. */
export function recordLines({ seams, waivers }: SourceCount): string[] {
  return [...seams.map((s) => `seam ${s.kind} ${s.file}`), ...waivers.map(waiverLine)].toSorted()
}

export const renderRecord = (lines: readonly string[]): string =>
  `${[...HEADER, ...lines].join('\n')}\n`

function readText(dir: string): string | null {
  try {
    return readFileSync(resolve(dir, RECORD_PATH), 'utf8')
  } catch {
    return null
  }
}

/** Writes the record when its bytes differ; true when it wrote. */
export function writeRecord(dir: string, count: SourceCount): boolean {
  const next = renderRecord(recordLines(count))
  if (readText(dir) === next) return false
  const path = resolve(dir, RECORD_PATH)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, next, 'utf8')
  return true
}

/** The lines of `a` that `b` does not hold as often. */
function missingFrom(a: readonly string[], b: readonly string[]): string[] {
  const left = new Map<string, number>()
  for (const line of b) left.set(line, (left.get(line) ?? 0) + 1)
  return a.filter((line) => {
    const n = left.get(line) ?? 0
    left.set(line, n - 1)
    return n <= 0
  })
}

/** Lines named per side of a staleness message; the rest are a count. */
const SHOWN = 5

const some = (sign: string, lines: readonly string[]): string[] => [
  ...lines.slice(0, SHOWN).map((line) => `${sign} ${line}`),
  ...(lines.length > SHOWN ? [`${sign} … ${lines.length - SHOWN} more`] : []),
]

/**
 * Why the record of `project` is stale, counted over the files a full `lint` scans: what
 * `sync --check` and `doctor` fail with. An install of `tokens` roots runs no lint and has none.
 */
export function staleRecord(project: Project): string | null {
  if (project.roots.every(([, profile]) => profile === 'tokens')) return null
  return recordDrift(project.root, countSource(project, rootFiles(project)))
}

/** Why the record at `dir` is stale, naming the lines that differ; null while it matches. */
export function recordDrift(dir: string, count: SourceCount): string | null {
  const counted = recordLines(count)
  const text = readText(dir)
  if (text === null && counted.length === 0) return null
  if (text === renderRecord(counted)) return null
  const recorded = (text ?? '').split('\n').filter((l) => l !== '' && !l.startsWith('#'))
  const diff = [
    ...some('+', missingFrom(counted, recorded)),
    ...some('-', missingFrom(recorded, counted)),
  ]
  const what = text === null ? 'is missing' : 'is stale'
  const lines = diff.length === 0 ? '' : `:\n  ${diff.join('\n  ')}\n`
  return `${RECORD_PATH} ${what}${lines}${diff.length === 0 ? ': ' : ''}run ${RECORD_COMMAND} and commit it`
}
