/** How many `bun test` processes scripts/unit-test.ts runs at once. */

/** One process's budget: a build-gate file alone peaks at 0.85 to 1.75 GiB, a 40-file unit chunk well under 1 GiB. */
const PER_PROCESS_MIB = 1024

/**
 * The width measured on the step host (2026-11-17: 187 s at 6, peak 3.9 GiB). The cap also bounds the worst case: the
 * build gate runs one ts-morph file per process, so a wider grant would run more of them at once than a 6 GiB grant is
 * sized for.
 */
export const MAX_PARALLEL = 6

/** What a step peaks at before the throughput loop reads it as over budget (project.yaml `budgets.peak`, 2048 MiB when unset). */
export const DEFAULT_PEAK_MIB = 2048

/**
 * The most resident memory the processes of one run may hold together, by their estimated cost. A grant is a ceiling
 * for the host, this is the step's own budget: 6 processes in parallel held 3.9 GiB where one at a time holds 1.7.
 * `UNIT_PEAK_MIB` overrides it (the CI unit job, which has its own 16 GiB runner and no peak budget), and without a
 * step host's grant `UNIT_WIDTH_PEAK_MIB` overrides that: the budget `make test-fast` gives its processes on the mini.
 */
export function peakBudgetMib(env: Readonly<Record<string, string | undefined>>): number {
  const granted = env.FACTORY_STEP_CORES || env.FACTORY_STEP_MEM_MIB
  const value = Number((granted ? undefined : env.UNIT_WIDTH_PEAK_MIB) ?? env.UNIT_PEAK_MIB)
  return Number.isFinite(value) && value >= 1 ? value : DEFAULT_PEAK_MIB
}

/**
 * What a process holds on macOS (the mini) against its Linux estimate (HEAVY_MIB, CHUNK_MIB; both measured on the step
 * host). Measured on the mini 2026-12-17 over the whole suite at width 3: heavy files 1.06 to 1.23 times their
 * estimate, 40-file chunks up to 1.41 (1267 MiB against 900), and the step's tree peaked at 2041 MiB under a 2048 budget
 * of estimates; the p90 over 290 runs was 2320 MiB. A budget sums estimates, so it counts them in the host's own units.
 */
export const MAC_RESIDENT_FACTOR = 1.3

/** An estimate in MiB as the given platform's processes hold it. */
export function residentMib(estimateMib: number, platform: string): number {
  return platform === 'darwin' ? Math.ceil(estimateMib * MAC_RESIDENT_FACTOR) : estimateMib
}

/**
 * The groups in the order a parallel run starts them: the longest first by the measured seconds of their files
 * (scripts/ci-weights.json), so the processes end together instead of one long one starting last. A file nobody measured
 * weighs the median. The groups themselves stay as they are: who shares a process does not change.
 */
export function longestFirst<T extends readonly string[]>(
  groups: readonly T[],
  weights: Readonly<Record<string, number>>,
): T[] {
  const seconds = secondsOf(weights)
  return groups.toSorted((a, b) => seconds(b) - seconds(a))
}

/** A group's measured seconds; a file nobody measured weighs the median. */
function secondsOf(
  weights: Readonly<Record<string, number>>,
): (group: readonly string[]) => number {
  const known = Object.values(weights).toSorted((a, b) => a - b)
  const median = known[Math.floor(known.length / 2)] ?? 1
  return (group) => group.reduce((sum, file) => sum + (weights[file] ?? median), 0)
}

/**
 * The environment of the test processes. A test that runs scripts/unit-test.ts itself must see a whole run, not the part
 * its own process belongs to (`FACTORY_STEP_SHARD`), and must not delete the outer run's JUnit reports as files of an
 * earlier one (`FACTORY_JUNIT_DIR`).
 */
export function nestedRunEnv(
  env: Readonly<Record<string, string | undefined>>,
): Record<string, string | undefined> {
  const { FACTORY_STEP_SHARD: _shard, FACTORY_JUNIT_DIR: _junit, ...rest } = env
  return rest
}

export interface Shard {
  index: number
  total: number
}

/**
 * The part of a step run in parts this run is (`FACTORY_STEP_SHARD=i/N`, project.yaml `steps.unit-fast.split`); unset,
 * the run is whole. A value that is not `i/N` throws: a part that guessed would leave files unrun under a green step.
 */
export function shardOf(value: string | undefined): Shard | null {
  if (value === undefined || value === '') return null
  const [, i, n] = /^(\d+)\/(\d+)$/.exec(value) ?? []
  const index = Number(i)
  const total = Number(n)
  if (!(index >= 1 && index <= total))
    throw new Error(`unit-test.ts: FACTORY_STEP_SHARD is "${value}", not i/N`)
  return { index, total }
}

/**
 * One part's groups: the groups dealt longest first, each to the share with the fewest seconds so far, so the parts end
 * together. A group is never cut. Every part computes the same deal from the same picked files and the tracked weights.
 */
export function shareOf<T extends readonly string[]>(
  groups: readonly T[],
  weights: Readonly<Record<string, number>>,
  shard: Shard,
): T[] {
  const seconds = secondsOf(weights)
  const shares = Array.from({ length: shard.total }, () => ({ total: 0, groups: [] as T[] }))
  for (const group of longestFirst(groups, weights)) {
    const lightest = shares.reduce((a, b) => (b.total < a.total ? b : a))
    lightest.total += seconds(group)
    lightest.groups.push(group)
  }
  return shares[shard.index - 1]?.groups ?? []
}

/**
 * The next group to start: the first pending one whose estimated cost fits beside what already runs. One group always
 * starts alone, whatever it costs, so a run cannot stall. Returns its index in `pending`, or null to wait.
 */
export function pickNext(input: {
  pending: readonly number[]
  runningMib: number
  budgetMib: number
  running: number
}): number | null {
  if (input.pending.length === 0) return null
  if (input.running === 0) return 0
  const fit = input.pending.findIndex((cost) => input.runningMib + cost <= input.budgetMib)
  return fit === -1 ? null : fit
}

/**
 * The factory's step host grants a step its cores and memory (`FACTORY_STEP_CORES`, `FACTORY_STEP_MEM_MIB`); the
 * suite sizes itself to the smaller of the two. Neither set (the mini, a bare `make test`): `UNIT_WIDTH` processes,
 * which `make test-fast` sets, and else serial, which is what bounds the peak there. A value that is not a positive
 * number counts as unset.
 */
export function parallelism(env: Readonly<Record<string, string | undefined>>): number {
  const grant = (key: string): number | null => {
    const value = Number(env[key])
    return Number.isFinite(value) && value >= 1 ? value : null
  }
  const cores = grant('FACTORY_STEP_CORES')
  const memory = grant('FACTORY_STEP_MEM_MIB')
  if (cores === null && memory === null)
    return Math.min(MAX_PARALLEL, Math.floor(grant('UNIT_WIDTH') ?? 1))
  const byCores = cores === null ? MAX_PARALLEL : Math.floor(cores)
  const byMemory = memory === null ? MAX_PARALLEL : Math.floor(memory / PER_PROCESS_MIB)
  return Math.max(1, Math.min(byCores, byMemory, MAX_PARALLEL))
}
