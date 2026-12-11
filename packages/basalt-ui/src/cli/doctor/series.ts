/**
 * DESIGN.md's Series table against the series file (part of check 11): every key `tokens:css --extra`
 * emits has a row, and no row names a key that is gone. The table's Key column is read: `key`,
 * `group.key`, `series.group.key`, a whole group as `group.*` and a run as `s1` to `s8`.
 */
import { resolve } from 'node:path'

import { designPath, MANIFEST_PATH, splitFlags } from '../manifest'
import type { Manifest } from '../manifest'
import { loadExtra } from '../tokens-css-extra'
import { readText } from './types'

type Key = { group: string; key: string }

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** The series file the install records: the manifest's `extra`, else a token output's `--extra`. */
function seriesFile(manifest: Manifest): string | null {
  const flagged = manifest.tokens.flatMap(({ flags }) => {
    const shared = splitFlags(flags)
    const at = shared.indexOf('--extra')
    return at === -1 ? [] : (shared[at + 1] ?? [])
  })
  return manifest.extra ?? flagged[0] ?? null
}

/** The lines under `## Series`, up to the next `##` heading; null without the heading. */
function seriesSection(text: string): string[] | null {
  const lines = text.split('\n')
  const at = lines.findIndex((line) => /^##\s+Series\b/.test(line))
  if (at === -1) return null
  const rest = lines.slice(at + 1)
  const end = rest.findIndex((line) => /^##\s/.test(line))
  return end === -1 ? rest : rest.slice(0, end)
}

const cellsOf = (line: string): string[] =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim())

const NAME = /^(?:series\.)?[A-Za-z0-9][\w-]*(?:\.(?:[A-Za-z0-9][\w-]*|\*))?$/
const RUN = /`([^`]+)`\s*(?:…|\.\.\.?|–|—|-|to)\s*`([^`]+)`/g

/** The names a Key cell writes: its code spans, else its comma list of bare names; prose names none. */
function namesIn(cell: string): string[] {
  const spans = [...cell.matchAll(/`([^`]+)`/g)].map(([, span]) => (span ?? '').trim())
  const found = spans.length > 0 ? spans : cell.split(/[,/]/).map((part) => part.trim())
  return found.filter((name) => NAME.test(name) && !name.endsWith('.ts'))
}

type Row = { first: string; names: string[]; runs: [string, string][] }

/** The section's tables, each a run of consecutive pipe lines. */
function tablesOf(section: readonly string[]): string[][][] {
  const tables: string[][][] = [[]]
  for (const line of section) {
    if (line.trim().startsWith('|')) tables.at(-1)?.push(cellsOf(line))
    else tables.push([])
  }
  return tables.filter((table) => table.length > 0)
}

/** Every table's rows under its header: the first cell and what its Key column names. */
function rowsOf(section: readonly string[]): Row[] {
  return tablesOf(section).flatMap(([header = [], ...body]) => {
    const keyed = header.findIndex((cell) => /\bkey\b|series\./i.test(cell))
    const column = keyed === -1 ? 1 : keyed
    return body
      .filter((cells) => !cells.every((cell) => /^:?-*:?$/.test(cell)))
      .filter((cells) => !cells.some((cell) => /^_?none yet_?$/i.test(cell)))
      .map((cells) => {
        const cell = cells[column] ?? ''
        return {
          first: (cells[0] ?? '').replaceAll('`', ''),
          names: namesIn(cell),
          runs: [...cell.matchAll(RUN)].map(([, from, to]): [string, string] => [
            from ?? '',
            to ?? '',
          ]),
        }
      })
  })
}

/** `name` split into the group it qualifies, if any, and the key (`*` for a whole group). */
function split(name: string): { group: string | null; key: string } {
  const parts = name.replace(/^series\./, '').split('.')
  return parts.length > 1
    ? { group: parts[0] ?? null, key: parts[1] ?? '' }
    : { group: null, key: parts[0] ?? '' }
}

const numbered = (key: string): [string, number] | null => {
  const match = /^(.*?)(\d+)$/.exec(key)
  return match === null ? null : [match[1] ?? '', Number(match[2])]
}

/** Whether the run `from`…`to` holds `key` (same prefix, a number in between). */
function inRun(key: string, from: string, to: string): boolean {
  const [low, high, at] = [numbered(from), numbered(to), numbered(key)]
  if (low === null || high === null || at === null) return false
  return at[0] === low[0] && at[0] === high[0] && at[1] >= low[1] && at[1] <= high[1]
}

function covers(row: Row, { group, key }: Key, groups: ReadonlySet<string>): boolean {
  // A row whose first cell is a group's name speaks for that group alone.
  const own = groups.has(row.first) ? row.first : null
  const here = (of: string | null): boolean => (of ?? own ?? group) === group
  const listed = row.names.some((name) => {
    const named = split(name)
    return here(named.group) && (named.key === '*' || named.key === key)
  })
  return (
    listed ||
    row.runs.some(([from, to]) => {
      const [low, high] = [split(from), split(to)]
      return here(low.group) && inRun(key, low.key, high.key)
    })
  )
}

export function seriesFindings(root: string, manifest: Manifest): string[] {
  const design = designPath(manifest)
  const text = readText(root, design)
  const file = seriesFile(manifest)
  if (text === null || file === null) return []
  const loaded = loadExtra(resolve(root, file))
  if (!loaded.ok) {
    return [`${file}: ${loaded.error}; fix it, or its path in ${MANIFEST_PATH} (\`extra\`)`]
  }
  const series = isRecord(loaded.data) ? loaded.data['series'] : undefined
  const defined: Key[] = Object.entries(isRecord(series) ? series : {}).flatMap(
    ([group, entries]) =>
      Object.keys(isRecord(entries) ? entries : {}).map((key) => ({ group, key })),
  )
  const groups = new Set(defined.map((entry) => entry.group))
  const section = seriesSection(text)
  const rows = rowsOf(section ?? [])
  const step = 'in its Series table (basalt-app setup: DESIGN.md)'
  const findings: string[] = []

  const unlisted = defined.filter((entry) => !rows.some((row) => covers(row, entry, groups)))
  if (unlisted.length > 0) {
    const list = unlisted.map(({ group, key }) => `\`${group}.${key}\``).join(', ')
    findings.push(
      section === null
        ? `${design} has no "## Series" table, and ${file} defines ${list}: add the table, one row per key (basalt-app setup: DESIGN.md)`
        : `${design} does not list ${list} of ${file}: add a row for each ${step}`,
    )
  }
  const exists = (name: string, first: string): boolean => {
    const { group, key } = split(name)
    const of = group ?? (groups.has(first) ? first : null)
    // A bare group name in the Key column reads as the group's row.
    if (group === null && groups.has(key)) return true
    return defined.some(
      (entry) => (of === null || entry.group === of) && (key === '*' || entry.key === key),
    )
  }
  const gone = rows.flatMap((row) => row.names.filter((name) => !exists(name, row.first)))
  if (gone.length > 0) {
    const list = [...new Set(gone)].map((name) => `\`${name}\``).join(', ')
    findings.push(
      `${design} lists ${list}, which ${file} does not define: drop or rename the row ${step}`,
    )
  }
  return findings
}
