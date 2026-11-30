#!/usr/bin/env bun
/**
 * The layout shards of one CI job, side by side (.github/workflows/ci.yml, job `layout`; the plan is scripts/ci-plan.ts).
 *
 *   LANES='[{"n":1,"files":["./a.layout.test.ts"]}, ...]' bun scripts/ci-lanes.ts
 *
 * A layout test spends most of its time waiting for the browser, so one `bun test` leaves most of a hosted runner's four
 * cores idle: the same 47 files took 448 s as one process and 149 s as three (docs/v3/verdicts/ci-cost.md). Each shard is its
 * own `bun test` process with its own browser, and writes its own `layout-shard-<n>.log`, which
 * scripts/check-layout-shards.ts holds to the plan. A shard's log is printed whole when it ends, so two never interleave; a
 * red shard stops no other, and the run fails when any did.
 *
 * It ends with one `layout-seconds <file> <seconds>` line per file, the elapsed time from the file's group line to the next
 * one's: what `bun scripts/ci-plan.ts weights` reads. The job log cannot give it, because the logs are printed after the run.
 */
import { createWriteStream, readFileSync } from 'node:fs'

export interface Lane {
  n: number
  files: string[]
}

const TAILWIND_PRECOMPILE = 'packages/basalt-ui/tests/layout/fixture/tailwind-precompile.ts'
const LAYOUT_BUNFIG = './packages/basalt-ui/tests/layout/bunfig.toml'

/** The shards `LANES` names. A shard with no file throws: `bun test` with no path would run the whole repo. */
export function parseLanes(value: string | undefined): Lane[] {
  const lanes = JSON.parse(value ?? '[]') as Lane[]
  if (lanes.length === 0) throw new Error('ci-lanes: LANES names no shard')
  for (const lane of lanes)
    if (!Number.isInteger(lane.n) || lane.files.length === 0)
      throw new Error(`ci-lanes: shard ${lane.n} names no file`)
  return lanes
}

/** A line of a shard's output and the second it arrived. */
export interface Stamped {
  at: number
  line: string
}

/**
 * The seconds each file of one shard took: from the file's group line to the next file's, the last one to bun's closing
 * "Ran X tests across Y files". Elapsed time, not the sum of the test timings bun prints: a file also builds its fixture
 * and boots its browser before the first test.
 */
export function fileSeconds(lines: readonly Stamped[]): Record<string, number> {
  const seconds: Record<string, number> = {}
  let current: { file: string; at: number } | null = null
  for (const { at, line } of lines) {
    // a file's header, which bun wraps in a log group on GitHub
    const group = /^(?:##\[group\]|::group::)?(\S+\.layout\.test\.ts):\r?$/.exec(line)
    if (!group && !/^Ran \d+ tests? across \d+ files?/.test(line)) continue
    if (current) seconds[current.file] = at - current.at
    current = group ? { file: group[1] as string, at } : null
  }
  return seconds
}

interface LaneResult {
  lane: Lane
  code: number
  seconds: Record<string, number>
}

async function runLane(lane: Lane): Promise<LaneResult> {
  const path = `layout-shard-${lane.n}.log`
  const log = createWriteStream(path)
  const proc = Bun.spawn(
    // one pipe for both streams, so the log keeps the order bun and the tests wrote in
    [
      'sh',
      '-c',
      'exec "$@" 2>&1',
      'sh',
      process.execPath,
      `--config=${LAYOUT_BUNFIG}`,
      'test',
      '--timeout',
      '60000',
      ...lane.files,
    ],
    // the checkout's build outputs are ready and shared: no shard rewrites one (the tailwind preload, tokens-install's pack)
    { env: { ...process.env, BASALT_LAYOUT_PREPARED: '1' }, stdout: 'pipe' },
  )
  const lines: Stamped[] = []
  let rest = ''
  const decoder = new TextDecoder()
  for await (const chunk of proc.stdout) {
    const text = decoder.decode(chunk, { stream: true })
    log.write(text)
    const parts = (rest + text).split('\n')
    rest = parts.pop() ?? ''
    const at = Date.now() / 1000
    for (const line of parts) lines.push({ at, line })
  }
  const code = await proc.exited
  await new Promise<void>((done) => log.end(done))
  process.stdout.write(
    `\nci-lanes: shard ${lane.n} (${lane.files.length} files), exit ${code}\n${readFileSync(path, 'utf8')}\n`,
  )
  return { lane, code, seconds: fileSeconds(lines) }
}

if (import.meta.main) {
  const lanes = parseLanes(process.env['LANES'])
  const compile = Bun.spawnSync([process.execPath, TAILWIND_PRECOMPILE], {
    stdout: 'inherit',
    stderr: 'inherit',
  })
  if (compile.exitCode !== 0) process.exit(compile.exitCode)
  console.log(`ci-lanes: ${lanes.length} shards side by side`)
  const results = await Promise.all(lanes.map(runLane))
  for (const { seconds } of results)
    for (const [file, value] of Object.entries(seconds))
      console.log(`layout-seconds ${file} ${value.toFixed(1)}`)
  const red = results.filter((result) => result.code !== 0)
  if (red.length > 0) {
    console.error(`ci-lanes: shard ${red.map((result) => result.lane.n).join(', ')} failed`)
    process.exit(1)
  }
}
