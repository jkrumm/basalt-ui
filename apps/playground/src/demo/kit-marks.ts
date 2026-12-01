/**
 * The data of the small-marks card on `/charts` (`demo/charts/small-marks.tsx`): a fleet of cron jobs and a handful of campaigns, written out so every
 * state a mark draws is on the page.
 */
import type { MiniBarPoint, SparkThreshold } from 'basalt-ui/charts'
import type { MeterSegment } from 'basalt-ui/ui/meter'
import type { Tone } from 'basalt-ui/cards'

export type Run = { value?: number; tone: Tone; label: string; text: string }

export const OUTCOMES = [
  { label: 'Succeeded', tone: 'good' },
  { label: 'Failed', tone: 'bad' },
  { label: 'Timed out', tone: 'warn' },
  { label: 'Skipped', tone: 'neutral' },
] as const satisfies readonly { label: string; tone: Tone }[]

type Mark = 'ok' | 'fail' | 'slow' | 'skip'
const TONE: Readonly<Record<Mark, Tone>> = {
  ok: 'good',
  fail: 'bad',
  slow: 'warn',
  skip: 'neutral',
}
const WORD: Readonly<Record<Mark, string>> = {
  ok: 'Succeeded',
  fail: 'Failed',
  slow: 'Timed out',
  skip: 'Skipped',
}

/** Twenty runs, oldest first: all fine but the places named, each as long as its seconds. */
function runs(base: number, odd: Readonly<Record<number, Mark>> = {}): readonly Run[] {
  return Array.from({ length: 20 }, (_, i) => {
    const mark = odd[i] ?? 'ok'
    const seconds = Math.round(base * (1 + ((i * 7) % 5) / 12) * (mark === 'slow' ? 1.6 : 1))
    const label = `${String((i + 18) % 24).padStart(2, '0')}:30`
    return {
      ...(mark !== 'skip' && { value: seconds }),
      tone: TONE[mark],
      label,
      text: WORD[mark],
    }
  })
}

export const outcomeCount = (items: readonly MiniBarPoint[], tone: Tone): number =>
  items.filter((item) => typeof item === 'object' && item !== null && item.tone === tone).length

export const runSummary = (items: readonly Run[]): string =>
  `${outcomeCount(items, 'good')} of ${items.length} runs succeeded`

const hosts = (failing: number, paused: number, total: number): readonly MiniBarPoint[] =>
  Array.from({ length: total }, (_, i) => {
    const healthy = total - failing - paused
    const tone: Tone = i < healthy ? 'good' : i < healthy + failing ? 'bad' : 'info'
    return {
      tone,
      label: `host ${i + 1}`,
      text: tone === 'good' ? 'Healthy' : tone === 'bad' ? 'Failing' : 'Paused',
    }
  })

export const HOSTS = hosts(3, 5, 32)

/** Thirty accounts, the ten with high intent lit and the rest quiet: a dot meter as a tick strip. */
export const TRACKED: readonly MiniBarPoint[] = Array.from({ length: 30 }, (_, i) => ({
  tone: i < 10 ? 'good' : 'neutral',
}))

export const SLO = {
  value: 99.5,
  label: 'SLO 99.5%',
  breach: 'below',
} as const satisfies SparkThreshold

const DIPS = [7, 9, 14, 17, 19, 20, 23]
const hourly = (dips: readonly number[], depth: number): readonly number[] =>
  Array.from({ length: 24 }, (_, i) =>
    dips.includes(i) ? 99.5 - depth - (i % 3) / 5 : 100 - (i % 2) / 10,
  )

export const SUCCESS = hourly(DIPS, 0.3)
export const SUCCESS_BEFORE: readonly number[] = Array.from(
  { length: 24 },
  (_, i) => 99.7 - ((i * 3) % 4) / 20,
)

export const SIGNUPS: readonly number[] = [38, 41, 36, 47, 52, 44, 54]

export type Job = {
  id: string
  name: string
  command: string
  runs: readonly Run[]
  hosts: readonly MiniBarPoint[]
  total: number
  success: readonly number[]
  before: readonly number[]
}

const job = (
  id: string,
  name: string,
  command: string,
  history: readonly Run[],
  fleet: readonly MiniBarPoint[],
  dips: readonly number[],
): Job => ({
  id,
  name,
  command,
  runs: history,
  hosts: fleet,
  total: history.length,
  success: hourly(dips, 0.3),
  before: SUCCESS_BEFORE,
})

export const JOBS: readonly Job[] = [
  job(
    'settlements',
    'Import settlement files',
    'settlements:import',
    runs(250, { 16: 'fail', 17: 'fail', 18: 'fail', 19: 'fail' }),
    hosts(2, 0, 12),
    DIPS,
  ),
  job(
    'webhooks',
    'Drain webhook retries',
    'retries:drain',
    runs(52, { 18: 'fail', 19: 'fail' }),
    hosts(1, 1, 12),
    [18, 19],
  ),
  job(
    'index',
    'Rebuild search index',
    'reindex merchants',
    runs(3600, { 18: 'slow', 19: 'slow' }),
    hosts(0, 0, 8),
    [20],
  ),
  job('holds', 'Expire stale holds', 'holds:expire', runs(18, { 9: 'skip' }), hosts(0, 2, 10), []),
  job('keys', 'Rotate signing keys', 'keys:rotate', runs(42), hosts(0, 0, 6), []),
]

export type Campaign = {
  id: string
  name: string
  roas: number
  target: number
  goals: readonly MeterSegment[]
  goalsMet: number
  daily: readonly number[]
  change: string
}

export const met = (goals: readonly MeterSegment[]): number =>
  goals.filter((goal) => goal.tone === 'good').length

export const verdictOf = (goals: readonly MeterSegment[]): string =>
  met(goals) === goals.length ? 'On track' : met(goals) === 0 ? 'Off track' : 'At risk'

const campaign = (
  id: string,
  name: string,
  roas: number,
  target: number,
  tones: readonly [Tone, Tone, Tone],
  daily: readonly number[],
  change: string,
): Campaign => {
  const goals = (['Margin', 'Revenue', 'Returns'] as const).map((label, i) => ({
    label,
    tone: tones[i] ?? 'neutral',
  }))
  return { id, name, roas, target, goals, goalsMet: met(goals), daily, change }
}

export const CAMPAIGNS: readonly Campaign[] = [
  campaign(
    'gloves',
    'Glacier gloves price drop',
    4.3,
    2.5,
    ['good', 'good', 'warn'],
    [12, 14, 11, 15, 18, 17, 21],
    '+5%',
  ),
  campaign(
    'stove',
    'Ember stove creators',
    1.9,
    3,
    ['bad', 'warn', 'good'],
    [22, 20, 19, 17, 16, 15, 13],
    '-8%',
  ),
  campaign(
    'hammock',
    'Meadow hammock retargeting',
    7.1,
    4,
    ['good', 'good', 'good'],
    [8, 9, 12, 11, 14, 19, 24],
    '+38%',
  ),
  campaign(
    'duffel',
    'Harbor duffel winback',
    0.8,
    2,
    ['bad', 'bad', 'warn'],
    [9, 8, 8, 7, 6, 6, 5],
    '-12%',
  ),
]
