#!/usr/bin/env bun
/**
 * The quality-matrix shards must run the whole matrix (.github/workflows/ci.yml, job `quality-matrix`). Each shard
 * job saves the output of `make quality-matrix BASALT_MATRIX_SHARD=<i>/<n>` to `quality-matrix-shard-<i>.log`. Two
 * things must hold, or a shard silently ran less than its share
 * or a fixed defect keeps its waiver:
 *   - every shard's bun summary ("Ran X tests across Y files") counts as many files as the matrix directory has
 *     `*.test.ts` files, so no test file of the matrix was skipped or left out of the run;
 *   - the `matrix-shard <i>/<n> ran=K total=T` lines (printed by matrix.test.ts) name each of the n shards once, agree on
 *     T, the cells the matrix has, and their K add up to T;
 *   - on a whole run (no --cells), each waiver of the `matrix-waivers` lines (known.ts) matched in at least one shard.
 *
 * Usage: bun scripts/check-matrix-shards.ts <log-dir> [--shards <n>] [--cells <n>]   (default 4 shards; --cells: a selection of routes)
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const MATRIX = 'packages/basalt-ui/tests/quality/matrix'
const RAN = /Ran (\d+) tests? across (\d+) files?/
const LINE = /^matrix-shard (\d+)\/(\d+) ran=(\d+) total=(\d+)\s*$/m

const WAIVERS = /^matrix-waivers (\{.*\})\s*$/m

export interface Waivers {
  declared: string[]
  matched: string[]
}

export interface ShardReport {
  index: number
  count: number
  ran: number
  total: number
  files: number
  /** null when the shard printed no waiver line (a run of a selection). */
  waivers: Waivers | null
}

/** What a shard log reports, or null when it lacks the summary or the shard line (a crashed shard). */
export function parseShardLog(log: string): ShardReport | null {
  const ran = RAN.exec(log)
  const line = LINE.exec(log)
  if (!ran || !line) return null
  const waivers = WAIVERS.exec(log)?.[1]
  return {
    waivers: waivers === undefined ? null : (JSON.parse(waivers) as Waivers),
    index: Number(line[1]),
    count: Number(line[2]),
    ran: Number(line[3]),
    total: Number(line[4]),
    files: Number(ran[2]),
  }
}

export interface ShardCheck {
  ok: boolean
  message: string
}

/**
 * One log per shard; they must be shards 1..n of n, run every matrix file, and run T cells between them. `cells` is the count the plan
 * named for a selection of routes (scripts/ci-plan.ts, from the selector's cost): the T the shards agree on must be that many, so a
 * route filter that kept fewer or more cells than the selector counted fails.
 */
export function checkShards(
  logs: readonly string[],
  shards: number,
  files: number,
  cells?: number,
): ShardCheck {
  if (logs.length !== shards)
    return { ok: false, message: `${logs.length} shard logs, expected ${shards}` }
  const reports = logs.map(parseShardLog)
  if (reports.some((r) => r === null))
    return {
      ok: false,
      message: 'a shard log has no "Ran X tests across Y files" line or no "matrix-shard" line',
    }
  const found = reports.filter((r): r is ShardReport => r !== null)
  const indexes = found.map((r) => r.index).toSorted((a, b) => a - b)
  if (found.some((r) => r.count !== shards) || indexes.some((index, i) => index !== i + 1))
    return {
      ok: false,
      message: `shard lines name ${found.map((r) => `${r.index}/${r.count}`).join(', ')}, expected 1..${shards} of ${shards}`,
    }
  const short = found.filter((r) => r.files !== files)
  if (short.length > 0)
    return {
      ok: false,
      message: `shard ${short.map((r) => r.index).join(', ')} ran ${short.map((r) => r.files).join(', ')} files, the matrix has ${files}`,
    }
  const total = found[0]?.total ?? 0
  if (total === 0 || found.some((r) => r.total !== total))
    return {
      ok: false,
      message: `shards disagree on the cell count: ${found.map((r) => r.total).join(', ')}`,
    }
  if (cells !== undefined && total !== cells)
    return {
      ok: false,
      message: `the matrix has ${total} cells for the routes the plan selected, the plan counted ${cells}`,
    }
  const sum = found.reduce((a, r) => a + r.ran, 0)
  const counts = found.map((r) => r.ran).join(' + ')
  if (sum !== total)
    return { ok: false, message: `shards ran ${sum} cells (${counts}), the matrix has ${total}` }
  const ran = `${shards} shards ran ${sum} cells (${counts}) of ${files} files each, the matrix has ${total}`
  // A selection of routes visits a part of the cells, so only a whole run can call a waiver stale.
  return cells === undefined ? checkWaivers(found, ran) : { ok: true, message: ran }
}

function checkWaivers(reports: readonly ShardReport[], ran: string): ShardCheck {
  const waivers = reports.flatMap((r) => (r.waivers === null ? [] : [r.waivers]))
  if (waivers.length !== reports.length)
    return { ok: false, message: 'a shard log of a whole run has no "matrix-waivers" line' }
  const matched = new Set(waivers.flatMap((w) => w.matched))
  const stale = [...new Set(waivers.flatMap((w) => w.declared))].filter((w) => !matched.has(w))
  return stale.length === 0
    ? { ok: true, message: `${ran}; every waiver matched` }
    : {
        ok: false,
        message: `no shard matched ${stale.length} waiver${stale.length === 1 ? '' : 's'}; a fixed defect removes its line:\n  ${stale.join('\n  ')}`,
      }
}

if (import.meta.main) {
  const dir = process.argv[2]
  if (!dir) {
    console.error(
      'usage: bun scripts/check-matrix-shards.ts <log-dir> [--shards <n>] [--cells <n>]',
    )
    process.exit(2)
  }
  const flag = process.argv.indexOf('--shards')
  const shards = flag > -1 ? Number(process.argv[flag + 1]) : 4
  const logs = readdirSync(dir)
    .filter((f) => /^quality-matrix-shard-.*\.log$/.test(f))
    .toSorted()
    .map((f) => readFileSync(join(dir, f), 'utf8'))
  const files = readdirSync(MATRIX).filter((f) => f.endsWith('.test.ts')).length
  const cellsFlag = process.argv.indexOf('--cells')
  const cells = cellsFlag > -1 ? Number(process.argv[cellsFlag + 1]) : undefined
  const result = checkShards(logs, shards, files, cells)
  console.log(`check-matrix-shards: ${result.message}`)
  process.exit(result.ok ? 0 : 1)
}
