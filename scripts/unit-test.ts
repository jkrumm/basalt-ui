/**
 * The unit suite as several consecutive `bun test` processes (`make test`, the last step of `bun run pre`).
 *
 * One `bun test` over all ~800 files holds 6 GiB resident at its peak (measured 2026-11-14): the happy-dom
 * globals and every file's module graph stay in one heap. The files that parse the whole package with ts-morph (1.2 to
 * 1.75 GiB each) are no part of this suite: they are the build gate (scripts/build-gate.ts), which '--build-gate'
 * (`make test-build`) runs, one process each, through the same runner. Here the heaviest files run alone and
 * the rest run in chunks of CHUNK files, so no process carries the suite; the repo-wide sweeps (SWEEPS_FIRST,
 * scripts/unit-order.ts) run in the first process, so their red comes in seconds. Same files, same bunfig and preload,
 * same assertions. The processes run one after another by default (the point is the peak); on the factory's step
 * host, which grants a step its cores and memory (FACTORY_STEP_CORES, FACTORY_STEP_MEM_MIB), they run in parallel
 * up to what the grant holds and while the sum of their estimated peaks stays under 2 GiB, the step's peak budget
 * (scripts/unit-parallelism.ts; UNIT_PEAK_MIB overrides).
 *
 * A failed run stops: no further process starts and the running ones end (a slot minute spent on a run that already
 * failed is lost either way), and the files of the failed process are remembered in node_modules/.cache, so the next
 * run starts with them, a fix is proven in seconds before the rest runs, and a green run clears the memory. The
 * passing run is unchanged: every file runs in the same processes. '--keep-going' runs every process whatever
 * fails and still exits 1: the newest-peers job, whose red run is the report, so it names every break at once.
 *
 * 'bun scripts/unit-test.ts --changed [--base <ref>]' (`make test-fast`, the unit step of `make check-fast`) runs the
 * files scripts/unit-select.ts picks instead of the suite: what the changes since the last green run of this worktree
 * reach, else what the branch's changes reach. A pull request's CI run and master's run the whole suite, as does
 * `make check`.
 *
 * `make test-fast` splits that in two, because its run may leave the mini (project.yaml `steps.unit-fast`): `--changed
 * --pick` runs in front of the slot, on the working tree the lead has, and prints the arguments of the run
 * (`--picked <test file>...`, or nothing for the whole suite); the run in the slot takes them and picks nothing, so a
 * step host needs no proof and no history. `bun scripts/unit-proof.ts` records the pick after a green run.
 *
 * A step run in parts (project.yaml `steps.unit-fast.split`) sets `FACTORY_STEP_SHARD=i/N`: each part forms the same
 * processes from the same picked files and runs its share of them (`shareOf`, dealt by the recorded seconds of
 * scripts/ci-weights.json). The step is green only when every part is, so the Makefile records the proof only then.
 *
 * The file list is bun's own rule (`*.test.*`, `*_test.*`, `*.spec.*`, `*_spec.*`, no dot directories, no
 * node_modules) minus the bunfig's `pathIgnorePatterns`, so a new test file is picked up without a list to edit.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { BUILD_GATE_MIB } from './build-gate'
import { SWEEPS_FIRST, memoryFiles, orderGroups, parseFailedFiles, underPaths } from './unit-order'
import {
  longestFirst,
  nestedRunEnv,
  parallelism,
  peakBudgetMib,
  pickNext,
  residentMib,
  shardOf,
  shareOf,
} from './unit-parallelism'
import { recordPick } from './unit-proof'
import { parsePick, pathArgs, pickArgs, pickUnit } from './unit-select'
import type { UnitPick } from './unit-select'

/**
 * Unit files that run in a process of their own, each with that process's peak in MiB rounded up. The shot harness is
 * there for its time and its Chrome: it drives a real browser for half a minute or more, with its tests at once, and
 * inside a chunk it would run after that chunk's other files had started it late (260 MiB; docs/v3/verdicts/ci-cost.md
 * has its cost before the tests ran at once). The film test is there for the same reasons: twelve rounds at once in one
 * Chrome, about 570 MiB with it (container anon on the step host, 2026-12-25). The virtual table body holds about
 * 850 MiB, enough to push a chunk over CHUNK_MIB. The cost lets a parallel run keep the sum of what runs under its
 * budget (scripts/unit-parallelism.ts), so it is the peak on the step host, measured 2026-12-01 where not said otherwise (peakNote prints it on
 * every run). A rename fails loudly rather than going unnoticed.
 */
const HEAVY_MIB: Record<string, number> = {
  'packages/basalt-ui/src/cli/shot/harness.test.ts': 300,
  'packages/basalt-ui/src/cli/shot/film.test.ts': 600,
  'packages/basalt-ui/src/table/parts/virtual.test.tsx': 850,
}

/**
 * `bun test --max-concurrency` for a file that runs alone and would otherwise start 20 tests at once. The shot harness
 * drives one Chrome, and `capture` gives each step a wall-clock budget (5 s for a probe, 15 s for a screenshot): with
 * every test at once on the 4-vCPU hosted runner each took 40 to 97 s, and a step that overran recorded an `error`
 * shot, which failed tests on code the branch did not touch (2026-12-25). Bun starts a test's timeout when it starts.
 */
const MAX_CONCURRENCY: Record<string, number> = {
  'packages/basalt-ui/src/cli/shot/harness.test.ts': 4,
}

/** A chunk of 40 files peaks at about 800 MiB at most on the step host (measured 2026-12-01). */
const CHUNK_MIB = 900

const CHUNK = 40

/**
 * Per-test timeout (bun's default is 5000 ms). The step host is 1.7x slower than the mini and runs several processes
 * at once; there ~8 tests (the real-tree docs, the virtual body, the README type-check) took 5.0 to 8.3 s. A hung
 * test still fails, 25 s later.
 */
const TEST_TIMEOUT_MS = 30_000

/** `--build-gate` runs the build gate's files and no other; without it they are left out. */
const buildGate = process.argv.includes('--build-gate')
const alone = buildGate ? BUILD_GATE_MIB : HEAVY_MIB
const HEAVY = Object.keys(alone)

const root = new URL('..', import.meta.url).pathname
process.chdir(root)

const bunfig = Bun.TOML.parse(readFileSync('bunfig.toml', 'utf8')) as {
  test?: { pathIgnorePatterns?: string[] }
}
const ignored = (bunfig.test?.pathIgnorePatterns ?? []).map((pattern) => new Bun.Glob(pattern))

const all: string[] = []
for await (const file of new Bun.Glob(
  '**/*{.test,_test,.spec,_spec}.{js,jsx,ts,tsx,mjs,cjs,mts,cts}',
).scan('.')) {
  if (file.split('/').includes('node_modules')) continue
  if (ignored.some((glob) => glob.match(file))) continue
  all.push(file)
}
all.sort()

for (const file of [
  ...Object.keys(HEAVY_MIB),
  ...Object.keys(BUILD_GATE_MIB),
  ...Object.keys(MAX_CONCURRENCY),
  ...SWEEPS_FIRST,
]) {
  if (!existsSync(file) || !all.includes(file))
    throw new Error(
      `unit-test.ts: HEAVY_MIB, BUILD_GATE_MIB, MAX_CONCURRENCY or SWEEPS_FIRST lists ${file}, which is not a test file`,
    )
}
const suite = all.filter((file) => buildGate === file in BUILD_GATE_MIB)
all.length = 0
all.push(...suite)

const changedFlag = process.argv.indexOf('--changed')
const baseFlag = process.argv.indexOf('--base')

/** Positional arguments narrow the run to the files under them (`bun run test packages/basalt-ui`). */
const paths = pathArgs(process.argv.slice(2))
const wanted = underPaths(all, paths)
all.length = 0
all.push(...wanted)

/** --changed picks the files; a carried pick names them; otherwise every file runs. */
const base = baseFlag > -1 ? (process.argv[baseFlag + 1] ?? 'origin/master') : 'origin/master'
const pickOnly = process.argv.includes('--pick')
let picked: UnitPick | null = parsePick(process.argv.slice(2))
if (changedFlag > -1) {
  // with --pick, stdout carries the arguments and nothing else
  const say = pickOnly ? console.error : console.log
  const chosen = pickUnit('.', base, all)
  picked = chosen.pick
  // only `make test-fast` records: a pick a test or a hand makes must not stand in for its pending one. A narrowed run proves nothing
  if (process.argv.includes('--record')) recordPick('.', paths.length > 0 ? null : chosen.pending)
  say(chosen.reasons.map((reason) => `unit-select: ${reason}`).join('\n'))
  if (picked) {
    say(
      `unit-select: ${picked.tests.length} of ${all.length} files run (the pull request's CI run runs the full suite)`,
    )
  }
}
if (pickOnly) {
  console.log(pickArgs(picked).join(' '))
  process.exit(0)
}
if (picked) {
  const chosen = new Set(picked.tests)
  const kept = all.filter((file) => chosen.has(file))
  all.length = 0
  all.push(...kept)
}

const ordered: string[][] = []
const sweeps = SWEEPS_FIRST.filter((file) => all.includes(file))
const heavy = HEAVY.filter((file) => all.includes(file))
const rest = all.filter((file) => !HEAVY.includes(file) && !SWEEPS_FIRST.includes(file))
ordered.push(...heavy.map((file) => [file]))
const size = Math.ceil(rest.length / Math.max(Math.ceil(rest.length / CHUNK), 1))
for (let i = 0; i < rest.length; i += size) ordered.push(rest.slice(i, i + size))

// a narrowed run has its own memory: its green run must not clear what a whole-suite run remembers
const CACHE = 'node_modules/.cache'
const STEM = `unit-test-failed${picked ? '-changed' : ''}${paths.length ? '-paths' : ''}${buildGate ? '-build-gate' : ''}`
const shard = shardOf(process.env.FACTORY_STEP_SHARD)
const MEMORY = join(CACHE, `${STEM}${shard ? `.${shard.index}of${shard.total}` : ''}.json`)
const remembered = (): string[] =>
  existsSync(CACHE) ? memoryFiles(readdirSync(CACHE), STEM).map((name) => join(CACHE, name)) : []
/** A part may remove a file between the listing and the read. */
const readMemory = (file: string): string[] => [
  ...parseFailedFiles(existsSync(file) ? readFileSync(file, 'utf8') : ''),
]
const weights = (
  JSON.parse(readFileSync('scripts/ci-weights.json', 'utf8')) as { unit?: Record<string, number> }
).unit
/**
 * With FACTORY_JUNIT_DIR set, each process writes a JUnit file there (unit-<n>.xml), so a red run names its failed tests
 * ('factory read test-failures') and a run on the step host sends its results back. Files of an earlier run go first: a
 * green run must not leave a red file behind.
 */
const junitDir = process.env.FACTORY_JUNIT_DIR ? resolve(process.env.FACTORY_JUNIT_DIR) : undefined
if (junitDir) {
  mkdirSync(junitDir, { recursive: true })
  for (const name of readdirSync(junitDir)) {
    if (/^unit-\d+\.xml$/.test(name)) rmSync(join(junitDir, name), { force: true })
  }
}

const lanes = parallelism(process.env)
// the sweeps' group is dealt like any other, and still starts first in the part that gets it
const every = sweeps.length > 0 ? [sweeps, ...ordered] : ordered
const share = shard ? shareOf(every, weights ?? {}, shard) : every
const others = share.filter((group) => group !== sweeps)
const groups = orderGroups(
  share.includes(sweeps) ? sweeps : [],
  lanes > 1 ? longestFirst(others, weights ?? {}) : others,
  new Set(remembered().flatMap(readMemory)),
)

if (shard)
  console.log(
    `unit-test: part ${shard.index}/${shard.total}: ${share.flat().length} of ${all.length} files`,
  )
console.log(`unit-test: ${share.flat().length} files in ${groups.length} bun test processes`)

const testEnv = nestedRunEnv(process.env)

const width = Math.min(lanes, groups.length)
const budgetMib = peakBudgetMib(process.env)
console.log(
  `unit-test: ${width === 1 ? 'one process at a time' : `${width} processes at a time, their estimated cost under ${budgetMib} MiB`}`,
)

/** A group's estimated peak on this host: its heavy file alone, else the largest measured chunk (macOS holds more than the Linux figures, scripts/unit-parallelism.ts). */
function costMib(group: string[]): number {
  const [only] = group
  const linux =
    group.length === 1 && only !== undefined && only in alone ? (alone[only] as number) : CHUNK_MIB
  return residentMib(linux, process.platform)
}

/**
 * The process's own peak (its subprocesses not counted), in a parallel run beside its estimate. The estimates go
 * stale as files join a chunk or a heavy file grows, and a run then holds more than the budget with nothing red: a
 * process of a parallel run over its estimate says so here, on Linux. Move the file behind it into HEAVY_MIB, or raise its entry (a build-gate file: BUILD_GATE_MIB).
 */
function peakNote(proc: ReturnType<typeof Bun.spawn>, group: string[]): string {
  const bytes = proc.resourceUsage()?.maxRSS
  if (bytes === undefined) return 'peak unknown'
  const mib = Math.round(Number(bytes) / 1024 / 1024)
  // a serial run reckons with no estimate
  if (width === 1) return `peak ${mib} MiB`
  const cost = costMib(group)
  // the estimates are Linux peaks (the step host's); macOS counts a process higher, so there the flag says nothing
  const over = process.platform === 'linux' && mib > cost
  return `peak ${mib} MiB, estimate ${cost}${over ? ` (over: from ${group[0]})` : ''}`
}

const running = new Set<ReturnType<typeof Bun.spawn>>()
const killed = new Set<ReturnType<typeof Bun.spawn>>()
const failedFiles: string[] = []
let stopped = false

const keepGoing = process.argv.includes('--keep-going')

/** The first failure ends the run: the processes still running are killed, none starts. */
function stop(): void {
  stopped = true
  for (const proc of running) {
    killed.add(proc)
    proc.kill()
  }
}

/** One process; in parallel its output is held and printed whole when it ends, so two runs never interleave. */
async function run(index: number, group: string[]): Promise<boolean> {
  const label = `process ${index + 1}/${groups.length} (${group.length} files)`
  const serial = width === 1
  if (serial) console.log(`\nunit-test: ${label}`)
  const started = Date.now()
  // only a file that runs alone: the flag holds for the whole process
  const cap = group.length === 1 ? MAX_CONCURRENCY[group[0] as string] : undefined
  const proc = Bun.spawn(
    [
      process.execPath,
      'test',
      '--timeout',
      String(TEST_TIMEOUT_MS),
      ...(cap === undefined ? [] : [`--max-concurrency=${cap}`]),
      ...(keepGoing || process.env.CI ? [] : ['--bail']),
      ...(junitDir
        ? ['--reporter=junit', `--reporter-outfile=${junitDir}/unit-${index + 1}.xml`]
        : []),
      ...group.map((file) => `./${file}`),
    ],
    serial
      ? { env: testEnv, stdio: ['inherit', 'inherit', 'inherit'] }
      : { env: testEnv, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  running.add(proc)
  if (serial) {
    const code = await proc.exited
    running.delete(proc)
    console.log(`unit-test: ${label}, ${peakNote(proc, group)}`)
    return code === 0
  }
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout as ReadableStream).text(),
    new Response(proc.stderr as ReadableStream).text(),
    proc.exited,
  ])
  running.delete(proc)
  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  // A process killed because another failed is not a failure of its own: say so and remember nothing of it.
  if (killed.has(proc)) {
    console.log(`\nunit-test: ${label} stopped after ${seconds}s, another process failed`)
    return true
  }
  console.log(
    `\nunit-test: ${label}, exit ${code}, ${seconds}s, ${peakNote(proc, group)}\n${out}${err}`,
  )
  return code === 0
}

let failed = 0
// The groups not started yet, in order; one starts when a slot of the width is free and its cost fits the budget.
const pending = groups.map((group, index) => ({ group, index, cost: costMib(group) }))
let runningMib = 0
let runningCount = 0
await new Promise<void>((done) => {
  function fill(): void {
    while (!stopped && runningCount < width) {
      const at = pickNext({
        pending: pending.map((entry) => entry.cost),
        runningMib,
        budgetMib,
        running: runningCount,
      })
      if (at === null) break
      const [entry] = pending.splice(at, 1)
      if (!entry) break
      runningMib += entry.cost
      runningCount++
      void run(entry.index, entry.group).then((ok) => {
        runningMib -= entry.cost
        runningCount--
        if (!ok) {
          failed++
          failedFiles.push(...entry.group)
          if (!keepGoing) stop()
        }
        fill()
      })
    }
    if (runningCount === 0) done()
  }
  fill()
})

if (failed > 0) {
  mkdirSync(CACHE, { recursive: true })
  writeFileSync(MEMORY, JSON.stringify(failedFiles))
  const reach = keepGoing ? 'every process ran' : 'the run stopped there'
  console.error(
    `\nunit-test: ${failed} of ${groups.length} processes failed; ${reach}, and the next one starts with these files`,
  )
  process.exit(1)
}
// a green whole run forgets everything; a green part only what it ran itself, another part's red stays
const ran = new Set(share.flat())
for (const file of remembered()) {
  const left = shard ? readMemory(file).filter((name) => !ran.has(name)) : []
  if (left.length > 0) writeFileSync(file, JSON.stringify(left))
  else rmSync(file, { force: true })
}
