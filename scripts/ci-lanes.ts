#!/usr/bin/env bun
/**
 * Layout shards side by side: those of one CI job (.github/workflows/ci.yml, job `layout`; the plan is
 * scripts/ci-plan.ts), and those of a lead's `make layout-fast`.
 *
 *   LANES='[{"n":1,"files":["./a.layout.test.ts"]}, ...]' bun scripts/ci-lanes.ts
 *   bun scripts/ci-lanes.ts local [--bail] <file>...
 *
 * `local` runs up to three shards serially to fit the layout-fast memory budget. It packs them by CI's measured seconds, keeps
 * each shard's files in the order given (a run's earlier failures come first, scripts/failed-first.ts), builds the apps
 * the files serve before the shards start, and writes no log into the checkout. `--bail` ends the whole run at the first
 * failing shard. LAYOUT_LANES=<n> sets the number of shards; a step host's grant narrows it.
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
import { createWriteStream, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { LAYOUT_LANES, packLayout } from './ci-plan'
import type { Weights } from './ci-plan'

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

/** A shard of less than this is not worth a process and a browser of its own. */
const MIN_LANE_SECONDS = 20
/** What one shard holds, its `bun test` and its browser, rounded up. */
const LANE_MIB = 1024

/** How many shards a local run may use: LAYOUT_LANES, else what a step host's grant holds, else CI's three. */
export function laneCount(env: Readonly<Record<string, string | undefined>>): number {
  const positive = (key: string): number | null => {
    const value = Number(env[key])
    return Number.isFinite(value) && value >= 1 ? Math.floor(value) : null
  }
  const asked = positive('LAYOUT_LANES')
  if (asked !== null) return asked
  const cores = positive('FACTORY_STEP_CORES') ?? LAYOUT_LANES
  const memory = positive('FACTORY_STEP_MEM_MIB')
  const held = memory === null ? LAYOUT_LANES : Math.floor(memory / LANE_MIB)
  return Math.max(1, Math.min(LAYOUT_LANES, cores, held))
}

/**
 * The shards of a local run: packed by measured seconds, each in the order the files were given. They run one after
 * another, so they are returned by their earliest file: the file that failed last then runs first of the whole run.
 */
export function localLanes(files: readonly string[], weights: Weights, max: number): Lane[] {
  const bare = files.map((file) => file.replace(/^\.\//, ''))
  const total = packLayout(bare, weights, 1)[0]?.seconds ?? 0
  const count = Math.max(1, Math.min(max, files.length, Math.floor(total / MIN_LANE_SECONDS)))
  const first = (packed: readonly string[]) => Math.min(...packed.map((file) => bare.indexOf(file)))
  return packLayout(bare, weights, count)
    .toSorted((a, b) => first(a.files) - first(b.files))
    .map(({ n, files: packed }) => ({
      n,
      files: bare.filter((file) => packed.includes(file)).map((file) => `./${file}`),
    }))
}

/**
 * What is built before shards start, in order. The package, where a file reads BASALT_LAYOUT_PREPARED: it then takes
 * the `dist` on disk as built from this tree (one-look/tokens-install packs it), where a lone shard has it build its
 * own. Then the apps, which resolve the package through that `dist`.
 */
export function workspacesToBuild(
  texts: readonly string[],
  built: (app: 'playground' | 'expression') => boolean,
): string[] {
  const packs = texts.some((text) => text.includes('BASALT_LAYOUT_PREPARED'))
  return [
    ...(packs ? ['basalt-ui'] : []),
    ...appsToBuild(texts, built).map((app) => `@basalt-ui/${app}`),
  ]
}

/**
 * The apps whose build the files serve and that is not there: a test builds a missing one itself, and two shards must
 * not build one app at once.
 */
export function appsToBuild(
  texts: readonly string[],
  built: (app: 'playground' | 'expression') => boolean,
): ('playground' | 'expression')[] {
  const serves = {
    playground: /playground-dist|apps\/playground\/dist|'@basalt-ui\/playground', 'build'/,
    expression: /apps\/expression\/dist|expression\/dist/,
  } as const
  return (['playground', 'expression'] as const).filter(
    (app) => !built(app) && texts.some((text) => serves[app].test(text)),
  )
}

interface LaneRun {
  /** where the shard's log goes */
  dir: string
  /** `bun test` flags beside the config and the timeout */
  flags: readonly string[]
  /** shards side by side share the checkout's build outputs, so none may rewrite one */
  prepared: boolean
  running: Set<{ kill(): void }>
  /** the first red shard ends the others */
  bail: boolean
  serial?: boolean
}

async function runLane(lane: Lane, run: LaneRun): Promise<LaneResult> {
  const path = join(run.dir, `layout-shard-${lane.n}.log`)
  const log = createWriteStream(path)
  const proc = Bun.spawn(
    // one pipe for both streams, so the log keeps the order bun and the tests wrote in
    [
      'sh',
      '-c',
      'exec "$@" 2>&1',
      'sh',
      process.execPath,
      ...(run.serial ? ['--smol'] : []),
      `--config=${LAYOUT_BUNFIG}`,
      'test',
      '--timeout',
      '60000',
      ...run.flags,
      ...lane.files,
    ],
    // the checkout's build outputs are ready and shared: no shard rewrites one (the tailwind preload, tokens-install's pack)
    {
      env: run.prepared ? { ...process.env, BASALT_LAYOUT_PREPARED: '1' } : process.env,
      stdout: 'pipe',
    },
  )
  run.running.add(proc)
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
  run.running.delete(proc)
  if (code !== 0 && run.bail) for (const other of run.running) other.kill()
  await new Promise<void>((done) => log.end(done))
  process.stdout.write(
    `\nci-lanes: shard ${lane.n} (${lane.files.length} files), exit ${code}\n${readFileSync(path, 'utf8')}\n`,
  )
  return { lane, code, seconds: fileSeconds(lines) }
}

/** Compiles the fixture's sheet once, before shards that must not write it start. */
function compileSheet(): void {
  const compile = Bun.spawnSync([process.execPath, TAILWIND_PRECOMPILE], {
    stdout: 'inherit',
    stderr: 'inherit',
  })
  if (compile.exitCode !== 0) process.exit(compile.exitCode)
}

async function runLanes(
  lanes: readonly Lane[],
  run: Omit<LaneRun, 'running'>,
): Promise<LaneResult[]> {
  if (run.prepared) compileSheet()
  console.log(`ci-lanes: ${lanes.length} shards ${run.serial ? 'in sequence' : 'side by side'}`)
  const running = new Set<{ kill(): void }>()
  if (run.serial) {
    const results: LaneResult[] = []
    for (const lane of lanes) {
      const result = await runLane(lane, { ...run, running })
      results.push(result)
      if (run.bail && result.code !== 0) break
    }
    return results
  }
  return Promise.all(lanes.map((lane) => runLane(lane, { ...run, running })))
}

/** Builds what the shards share and none of them may write: the package where a file takes it as built, then the apps. */
function prepare(files: readonly string[]): void {
  const texts = files.map((file) => readFileSync(file, 'utf8'))
  const workspaces = workspacesToBuild(texts, (app) =>
    existsSync(resolve(`apps/${app}/dist/index.html`)),
  )
  for (const workspace of workspaces) {
    const build = Bun.spawnSync(['bun', '--filter', workspace, 'build'], {
      stdout: 'inherit',
      stderr: 'inherit',
    })
    if (build.exitCode !== 0) process.exit(build.exitCode)
  }
}

function report(results: readonly LaneResult[]): void {
  for (const { seconds } of results)
    for (const [file, value] of Object.entries(seconds))
      console.log(`layout-seconds ${file} ${value.toFixed(1)}`)
  const red = results.filter((result) => result.code !== 0)
  if (red.length > 0) {
    console.error(`ci-lanes: shard ${red.map((result) => result.lane.n).join(', ')} failed`)
    process.exitCode = 1
  }
}

if (import.meta.main) {
  const [command, ...rest] = process.argv.slice(2)
  if (command !== 'local') {
    const lanes = parseLanes(process.env['LANES'])
    report(await runLanes(lanes, { dir: '.', flags: [], prepared: true, bail: false }))
  } else {
    const bail = rest.includes('--bail')
    const files = rest.filter((arg) => !arg.startsWith('--'))
    if (files.length === 0) throw new Error('ci-lanes: local names no file')
    const { layout } = JSON.parse(readFileSync('scripts/ci-weights.json', 'utf8')) as {
      layout: Weights
    }
    const lanes = localLanes(files, layout, laneCount(process.env))
    if (lanes.length > 1) prepare(files)
    const dir = mkdtempSync(join(tmpdir(), 'basalt-lanes-'))
    try {
      report(
        await runLanes(lanes, {
          dir,
          flags: bail ? ['--bail'] : [],
          // one shard rewrites nothing under another's feet, so it builds what it needs as it always did
          prepared: lanes.length > 1,
          serial: true,
          bail,
        }),
      )
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
}
