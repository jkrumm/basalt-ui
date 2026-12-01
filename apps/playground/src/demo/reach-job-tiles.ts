/**
 * Cron job health (route /kit/reach/job-tiles): thirty scheduled jobs with their last 24 hours of runs,
 * hour by hour, as the scheduler reports them at a fixed moment. Every tile figure and table cell is
 * derived from these rows, so the four tiles and the jobs table cannot disagree.
 */

export type JobStatus = 'healthy' | 'failing' | 'paused'

/** One hour of a job's runs: how many ran, how many failed and how many timed out. */
export type JobHour = { runs: number; failed: number; timedOut: number }

export type Job = {
  id: string
  name: string
  /** The cron line, an id the reader copies. */
  schedule: string
  status: JobStatus
  /** Minutes between runs, and the minute of the hour the first run of an hour starts. */
  every: number
  offset: number
  /** The last 24 whole hours, oldest first; a paused job ran none. */
  hours: readonly JobHour[]
  /** The 24 hours before those: runs and failures (failed and timed out together). */
  before: { runs: number; failed: number }
  /** The run that ended last, in the current hour. */
  last: { at: Date; outcome: 'succeeded' | 'failed' } | null
  /** Derived from the hours: the share of runs that succeeded, 0 to 1 (none for a job that ran none). */
  success: number | null
  /** Failed and timed-out runs in the 24 hours. */
  failures: number
  /** The next start after AS_OF and the minutes until it; a paused job has neither. */
  nextAt: Date | null
  nextIn: number | null
}

/** The moment the scheduler reported: every relative figure is counted from here, never from the clock. */
export const AS_OF = new Date('2026-11-30T14:20:00Z')
export const HOUR_MS = 3_600_000
export const MINUTE_MS = 60_000

/** The page's fixed now, two minutes after the report: the footer says how old the figures are. */
export const NOW = new Date(AS_OF.getTime() + 2 * MINUTE_MS)

/** The success objective per hour, as a share of runs. */
export const SLO = 0.995

/** The top of AS_OF's hour (14:00), where the current, unfinished hour starts. */
const TOP_OF_HOUR = AS_OF.getTime() - 20 * MINUTE_MS

/** The first of the 24 whole hours (14:00 the day before). */
export const FIRST_HOUR = new Date(TOP_OF_HOUR - 24 * HOUR_MS)

type Fault = readonly [hour: number, failed: number, timedOut: number]

type Source = readonly [
  name: string,
  every: number,
  offset: number,
  status: JobStatus,
  faults: readonly Fault[],
  before: number,
]

const SOURCE: readonly Source[] = [
  ['Sync ledger', 5, 0, 'healthy', [], 0],
  ['Refresh FX rates', 15, 0, 'healthy', [], 0],
  ['Expire sessions', 10, 0, 'healthy', [], 0],
  ['Remind invoices', 60, 0, 'healthy', [], 0],
  ['Rotate audit log', 60, 30, 'healthy', [], 0],
  ['Compact events', 60, 40, 'healthy', [], 1],
  ['Export usage', 30, 0, 'healthy', [], 0],
  ['Warm cache', 10, 0, 'healthy', [], 0],
  ['Score fraud', 5, 0, 'healthy', [], 1],
  ['Prune webhooks', 60, 15, 'healthy', [], 0],
  ['Loyalty tiers', 60, 45, 'healthy', [], 0],
  ['Snapshot metrics', 15, 0, 'healthy', [], 0],
  ['Mirror DNS', 30, 0, 'healthy', [], 0],
  ['Check certs', 60, 25, 'healthy', [], 0],
  ['Index tickets', 15, 0, 'healthy', [], 0],
  ['Reprice carts', 30, 0, 'healthy', [], 0],
  ['Archive orders', 60, 50, 'healthy', [], 0],
  ['Purge uploads', 60, 55, 'healthy', [], 0],
  ['Resend bounces', 20, 0, 'healthy', [], 1],
  ['Ping partners', 10, 0, 'healthy', [[6, 0, 2]], 2],
  ['Tally API quota', 15, 0, 'healthy', [], 0],
  ['Refresh flags', 5, 0, 'healthy', [], 0],
  ['Roll up revenue', 60, 35, 'healthy', [], 0],
  [
    'Reconcile cards',
    10,
    0,
    'failing',
    [
      [17, 2, 0],
      [18, 2, 0],
      [21, 1, 0],
      [22, 1, 1],
      [23, 1, 0],
    ],
    1,
  ],
  [
    'Rebuild search',
    15,
    8,
    'failing',
    [
      [21, 0, 1],
      [22, 1, 0],
      [23, 1, 1],
    ],
    0,
  ],
  [
    'Import tracking',
    30,
    0,
    'failing',
    [
      [18, 1, 0],
      [23, 1, 0],
    ],
    0,
  ],
  ['Backfill tax', 60, 0, 'paused', [], 0],
  ['Sync CRM', 30, 0, 'paused', [], 0],
  ['Bill partners', 60, 0, 'paused', [], 0],
  ['Migrate vouchers', 15, 0, 'paused', [], 0],
]

const cron = (every: number, offset: number): string =>
  every === 60
    ? `${offset} * * * *`
    : offset === 0
      ? `*/${every} * * * *`
      : `${offset}-59/${every} * * * *`

/** Minutes from the top of AS_OF's hour (14:00) to the job's last start at or before AS_OF. */
function lastMinute(every: number, offset: number): number {
  let m = offset > 20 ? offset - 60 : offset
  while (m + every <= 20) m += every
  return m
}

export const total = (hours: readonly JobHour[], key: keyof JobHour): number =>
  hours.reduce((sum, h) => sum + h[key], 0)

type Seeded = Omit<Job, 'success' | 'failures' | 'nextAt' | 'nextIn'>

const SEEDED: readonly Seeded[] = SOURCE.map(
  ([name, every, offset, status, faults, failedBefore], i) => {
    const perHour = status === 'paused' ? 0 : 60 / every
    const hours = Array.from({ length: 24 }, (_, h): JobHour => {
      const fault = faults.find(([at]) => at === h)
      return { runs: perHour, failed: fault?.[1] ?? 0, timedOut: fault?.[2] ?? 0 }
    })
    return {
      id: `job-${String(i + 1).padStart(2, '0')}`,
      name,
      schedule: cron(every, offset),
      status,
      every,
      offset,
      hours,
      before: { runs: perHour * 24, failed: failedBefore },
      last:
        status === 'paused'
          ? null
          : {
              at: new Date(TOP_OF_HOUR + lastMinute(every, offset) * MINUTE_MS),
              outcome: status === 'failing' ? 'failed' : 'succeeded',
            },
    }
  },
)

/** The next start after AS_OF on the job's cadence; a paused job has none. */
function nextRun(job: Seeded): Date | null {
  if (job.status === 'paused') return null
  return new Date(TOP_OF_HOUR + (lastMinute(job.every, job.offset) + job.every) * MINUTE_MS)
}

export const JOBS: readonly Job[] = SEEDED.map((job) => {
  const runs = total(job.hours, 'runs')
  const failures = total(job.hours, 'failed') + total(job.hours, 'timedOut')
  const nextAt = nextRun(job)
  return {
    ...job,
    success: runs === 0 ? null : (runs - failures) / runs,
    failures,
    nextAt,
    nextIn: nextAt === null ? null : (nextAt.getTime() - AS_OF.getTime()) / MINUTE_MS,
  }
})

/** Starts in the hour after AS_OF, over every active job. */
export function runsNextHour(jobs: readonly Job[]): number {
  const end = AS_OF.getTime() + HOUR_MS
  return jobs.reduce((sum, job) => {
    if (job.status === 'paused') return sum
    let n = 0
    for (let at = job.nextAt?.getTime() ?? end + 1; at <= end; at += job.every * MINUTE_MS) n += 1
    return sum + n
  }, 0)
}

export type FleetHour = { at: Date; runs: number; ok: number; rate: number }

/** The fleet's hours: runs and successes summed over every job, hour by hour. */
export function fleetHours(jobs: readonly Job[]): FleetHour[] {
  return Array.from({ length: 24 }, (_, h) => {
    const runs = jobs.reduce((sum, j) => sum + (j.hours[h]?.runs ?? 0), 0)
    const bad = jobs.reduce(
      (sum, j) => sum + (j.hours[h]?.failed ?? 0) + (j.hours[h]?.timedOut ?? 0),
      0,
    )
    return {
      at: new Date(FIRST_HOUR.getTime() + h * HOUR_MS),
      runs,
      ok: runs - bad,
      rate: runs === 0 ? 1 : (runs - bad) / runs,
    }
  })
}
