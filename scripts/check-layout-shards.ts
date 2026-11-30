#!/usr/bin/env bun
/**
 * The layout shards must run what the plan gave them (.github/workflows/ci.yml, job `layout`; the plan is scripts/ci-plan.ts). A
 * layout job saves the output of each shard's `bun test <its files>` to `layout-shard-<i>.log` (scripts/ci-lanes.ts); bun ends it
 * with "Ran X tests across Y files".
 * The Y of shard i must equal the number of files the plan gave shard i, or a shard silently ran less than its share (a crashed
 * shard, a file the pattern lost). On a whole run (`--whole`) the planned files must also add up to the number of
 * `*.layout.test.ts` files, so a plan that dropped a file fails too.
 *
 * It also reports each shard's seconds and the spread between the slowest and the fastest: over 20 percent is a warning (the weights in
 * scripts/ci-weights.json are stale; `bun scripts/ci-plan.ts weights <run-id>...` writes them again from the logs), never a failure.
 *
 * Usage: bun scripts/check-layout-shards.ts <log-dir> --planned <n,n,...> [--whole]
 *        bun scripts/check-layout-shards.ts <log-dir> [--shards <n>]   (no plan: the shards together run the whole suite, default 4)
 */
import { appendFileSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const LAYOUT = 'packages/basalt-ui/tests/layout'
const RAN = /Ran (\d+) tests? across (\d+) files?\.(?: \[([\d.]+)(ms|s)\])?/

/** The file count a shard's bun output reports, or null when it has no summary line. */
export function shardFiles(log: string): number | null {
  const m = RAN.exec(log)
  return m ? Number(m[2]) : null
}

/** The seconds a shard's bun output reports, or null when it has none. */
export function shardSeconds(log: string): number | null {
  const m = RAN.exec(log)
  if (!m?.[3]) return null
  return m[4] === 'ms' ? Number(m[3]) / 1000 : Number(m[3])
}

export interface ShardCheck {
  ok: boolean
  message: string
}

/** One log per shard; every shard must report, and the files they report must equal `expected`. */
export function checkShards(logs: readonly string[], shards: number, expected: number): ShardCheck {
  if (logs.length !== shards)
    return { ok: false, message: `${logs.length} shard logs, expected ${shards}` }
  const counts = logs.map(shardFiles)
  if (counts.some((c) => c === null))
    return {
      ok: false,
      message: `a shard log has no "Ran X tests across Y files" line: ${counts.join(', ')}`,
    }
  const sum = counts.reduce<number>((a, c) => a + (c ?? 0), 0)
  return sum === expected
    ? {
        ok: true,
        message: `${shards} shards ran ${sum} layout files (${counts.join(' + ')}), the suite has ${expected}`,
      }
    : {
        ok: false,
        message: `shards ran ${sum} layout files (${counts.join(' + ')}), the suite has ${expected}`,
      }
}

/**
 * Shard i (the log at index i - 1, logs in shard order) must have run the files the plan gave it. `suite`, when given, is the
 * suite's file count: the planned files must add up to it (a whole run).
 */
export function checkPlanned(
  logs: readonly string[],
  planned: readonly number[],
  suite?: number,
): ShardCheck {
  if (logs.length !== planned.length)
    return {
      ok: false,
      message: `${logs.length} shard logs, the plan has ${planned.length} shards`,
    }
  const plannedSum = planned.reduce((a, c) => a + c, 0)
  if (suite !== undefined && plannedSum !== suite)
    return {
      ok: false,
      message: `the plan gives the shards ${plannedSum} layout files (${planned.join(' + ')}), the suite has ${suite}`,
    }
  const counts = logs.map(shardFiles)
  const short = planned.flatMap((files, i) =>
    counts[i] === files
      ? []
      : [`shard ${i + 1} ran ${counts[i] ?? 'no summary line'}, planned ${files}`],
  )
  if (short.length > 0) return { ok: false, message: short.join('; ') }
  return {
    ok: true,
    message: `${planned.length} shards ran ${plannedSum} layout files as planned (${planned.join(' + ')})${suite === undefined ? '' : `, the suite has ${suite}`}`,
  }
}

/** "shards took 572 s, 514 s, ...; the slowest is 89 percent over the fastest", and whether that is over 20 percent. */
export function spread(logs: readonly string[]): { text: string; over: boolean } | null {
  const seconds = logs.map(shardSeconds)
  if (seconds.length < 2 || seconds.some((s) => s === null)) return null
  const times = seconds as number[]
  const percent = Math.round(((Math.max(...times) - Math.min(...times)) / Math.min(...times)) * 100)
  return {
    text: `shards took ${times.map((s) => `${Math.round(s)} s`).join(', ')}; the slowest is ${percent} percent over the fastest`,
    over: percent > 20,
  }
}

function listTests(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') out.push(...listTests(path))
    } else if (entry.name.endsWith('.layout.test.ts')) out.push(path)
  }
  return out
}

/** The logs of `dir` in shard order (layout-shard-2 before layout-shard-10). */
function readLogs(dir: string): string[] {
  const index = (name: string): number => Number(/layout-shard-(\d+)\.log$/.exec(name)?.[1] ?? 0)
  return readdirSync(dir)
    .filter((f) => /^layout-shard-.*\.log$/.test(f))
    .toSorted((a, b) => index(a) - index(b))
    .map((f) => readFileSync(join(dir, f), 'utf8'))
}

if (import.meta.main) {
  const dir = process.argv[2]
  if (!dir) {
    console.error(
      'usage: bun scripts/check-layout-shards.ts <log-dir> --planned <n,n,...> [--whole] | [--shards <n>]',
    )
    process.exit(2)
  }
  const value = (name: string): string | undefined => {
    const at = process.argv.indexOf(name)
    return at > -1 ? process.argv[at + 1] : undefined
  }
  const logs = readLogs(dir)
  const planned = value('--planned')
  const result = planned
    ? checkPlanned(
        logs,
        planned.split(',').map(Number),
        process.argv.includes('--whole') ? listTests(LAYOUT).length : undefined,
      )
    : checkShards(logs, Number(value('--shards') ?? 4), listTests(LAYOUT).length)
  console.log(`check-layout-shards: ${result.message}`)
  const timing = result.ok ? spread(logs) : null
  if (timing) {
    console.log(
      `check-layout-shards: ${timing.text}${timing.over ? '\n::warning::the layout shards ended more than 20 percent apart: refresh scripts/ci-weights.json (scripts/ci-plan.ts weights)' : ''}`,
    )
    // the run's summary keeps what the logs of five runs would be read for: how far apart the shards ended
    if (process.env['GITHUB_STEP_SUMMARY'])
      appendFileSync(process.env['GITHUB_STEP_SUMMARY'], `- layout: ${timing.text}\n`)
  }
  process.exit(result.ok ? 0 : 1)
}
