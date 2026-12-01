/** Seeded cron runs of a clinic-booking platform, ending at a fixed instant so every shot reads the same. */

export type RunOutcome = 'succeeded' | 'failed' | 'timedOut' | 'skipped'

export type Run = {
  id: string
  at: Date
  outcome: RunOutcome
  /** Run time in seconds; `null` for a skipped run, which never started. */
  seconds: number | null
  exitCode: number | null
  trigger: 'Schedule' | 'Manual'
}

export type CronJob = {
  id: string
  name: string
  command: string
  paused: boolean
  /** The last 20 runs, oldest first. */
  runs: readonly Run[]
}

/** The instant the history is read at. */
export const RUNS_AS_OF = new Date(Date.UTC(2026, 10, 24, 9, 40))

/** The reader's fixed clock, two minutes after the read, so ages read the same in every shot. */
export const RUNS_NOW = new Date(RUNS_AS_OF.getTime() + 2 * 60_000)

const MINUTE = 60_000

const OUTCOME_OF = { s: 'succeeded', f: 'failed', t: 'timedOut', k: 'skipped' } as const

/** name, command, minutes between runs, minutes since the last run, typical seconds, timeout seconds, outcomes oldest first. */
const SOURCE = [
  [
    'Import clearing house files',
    'clearing:import --houses=all',
    30,
    48,
    250,
    900,
    'ssssssssssssssssffff',
  ],
  [
    'Flush delivery retry queue',
    'retries:flush --batch=4000',
    5,
    4,
    50,
    300,
    'ssssssssssssssssssff',
  ],
  [
    'Rebuild provider search index',
    'reindex providers --shards=8',
    60,
    640,
    3300,
    3600,
    'sssssssssssssssssstt',
  ],
  ['Expire unclaimed holds', 'holds:expire --after=48h', 15, 6, 17, 120, 'ssssssssksssssssssss'],
  [
    'Resend failed invoices',
    'invoices:resend --attempts=3',
    30,
    21,
    104,
    600,
    'ssssssssfsssssssssss',
  ],
  [
    'Rotate API signing keys',
    'keys:rotate --overlap=24h',
    1440,
    1390,
    41,
    300,
    'ssssssssssssssssssss',
  ],
  [
    'Vacuum audit partitions',
    'audit:vacuum --keep=180d',
    1440,
    12_970,
    2840,
    3600,
    'ssssssssssssssssssss',
  ],
] as const

/** The one paused job: it keeps its history but runs no more. */
const PAUSED = 6

export const CRON_JOBS: readonly CronJob[] = SOURCE.map(
  ([name, command, every, since, typical, timeout, pattern], j) => {
    const last = RUNS_AS_OF.getTime() - since * MINUTE
    return {
      id: `job-${j + 1}`,
      name,
      command,
      paused: j === PAUSED,
      runs: [...pattern].map((code, i): Run => {
        const outcome = OUTCOME_OF[code as keyof typeof OUTCOME_OF]
        const wobble = 1 + 0.3 * Math.sin(i * 1.9 + j) + 0.1 * Math.cos(i * 0.7)
        const seconds =
          outcome === 'skipped'
            ? null
            : outcome === 'timedOut'
              ? timeout
              : Math.round(typical * wobble * (outcome === 'failed' ? 0.7 : 1))
        return {
          id: `job-${j + 1}-${i}`,
          at: new Date(last - (pattern.length - 1 - i) * every * MINUTE),
          outcome,
          seconds,
          exitCode:
            outcome === 'succeeded'
              ? 0
              : outcome === 'failed'
                ? j === 0
                  ? 137
                  : 1
                : outcome === 'timedOut'
                  ? 124
                  : null,
          trigger: i === 12 && j === 4 ? 'Manual' : 'Schedule',
        }
      }),
    }
  },
)

/** The share of runs that ended well, of those that started. */
export function successRate(runs: readonly Run[]): number | null {
  const started = runs.filter((r) => r.outcome !== 'skipped')
  if (started.length === 0) return null
  return started.filter((r) => r.outcome === 'succeeded').length / started.length
}

/** The 95th percentile run time in seconds, nearest rank. */
export function p95(runs: readonly Run[]): number | null {
  const times = runs
    .flatMap((r) => (r.seconds === null ? [] : [r.seconds]))
    .toSorted((a, b) => a - b)
  if (times.length === 0) return null
  return times[Math.min(times.length - 1, Math.ceil(times.length * 0.95) - 1)] ?? null
}

/** How many runs in a row, newest back, did not succeed. */
export function failingStreak(runs: readonly Run[]): number {
  let streak = 0
  for (const run of runs.toReversed()) {
    if (run.outcome === 'succeeded' || run.outcome === 'skipped') break
    streak += 1
  }
  return streak
}
