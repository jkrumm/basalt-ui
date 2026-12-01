/**
 * Who: the engineer who owns the scheduled jobs, after an alert or at the start of the day.
 * Question: which cron jobs are failing now, since when, and is a slow run the cause?
 * Figures: the success rate against older runs, the failing jobs and their streak, each job's last runs by outcome and duration.
 */
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { createFormat, useControl, useFormat } from 'basalt-ui'
import { DataPanel, frameTabs } from 'basalt-ui/cards'
import type { Empty, LegendEntry } from 'basalt-ui/cards'
import { useChartFocus } from 'basalt-ui/charts'
import type { MiniBarPoint } from 'basalt-ui/charts'
import { filterSlot, spec } from 'basalt-ui/controls'
import { shotState } from 'basalt-ui/data'
import { Page, PageBar } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import { BASALT } from 'basalt-ui/tokens'
import { Meter } from 'basalt-ui/ui/meter'
import { Pause, Timer } from 'lucide-react'
import type { ReactElement } from 'react'
import {
  failingStreak,
  p95,
  RUNS_AS_OF,
  RUNS_NOW,
  successRate,
} from '../../../demo/reach-run-history'
import type { CronJob, Run, RunOutcome } from '../../../demo/reach-run-history'
import { cronJobsQuery } from '../../../queries/reach-run-history'

// Who: the platform engineer on call, checking the scheduled jobs after a page.
// Question: which cron jobs are failing now, since when, and is a run getting slow before it times out?
// Figures: success rate against the older runs, failing jobs of all with the longest streak, the slowest p95.

const FORMAT = createFormat()

const OUTCOME_LABEL = {
  succeeded: 'Succeeded',
  failed: 'Failed',
  timedOut: 'Timed out',
  skipped: 'Skipped',
} as const satisfies Record<RunOutcome, string>

/** One job read over the chosen run window: what a row draws. */
type JobRow = CronJob & {
  shown: readonly Run[]
  last: RunOutcome
  lastAt: Date
  successPct: number
  /** Runs that succeeded, of the runs that started (a skipped run never did). */
  succeeded: number
  started: number
  p95: number | null
  streak: number
  state: 'failing' | 'healthy' | 'paused'
}

const store = defineControls({
  id: 'reach-run-history',
  scope: 'page',
  fields: {
    show: field
      .enum(['all', 'failing', 'healthy', 'paused'], 'all')
      .labels({ all: 'All jobs', failing: 'Failing', healthy: 'Healthy', paused: 'Paused' }),
  },
  widgets: {
    history: {
      window: field.enum(['20', '10'], '20').labels({ '20': 'Last 20', '10': 'Last 10' }),
    },
  },
})

const toneOf = (outcome: RunOutcome): 'bad' | 'warn' | 'neutral' | undefined =>
  outcome === 'failed'
    ? 'bad'
    : outcome === 'timedOut'
      ? 'warn'
      : outcome === 'skipped'
        ? 'neutral'
        : undefined

const seconds = (s: number | null): string =>
  s === null ? '—' : FORMAT.duration(s * 1000, 'compact')

/** A run as the tracker draws it: height is its run time, color its outcome, a skipped run a dot. */
const capsule = (run: Run): MiniBarPoint => ({
  value: run.seconds,
  tone: toneOf(run.outcome),
  // the reading carries its own stamp: the outcome and the run time, with no place number after it
  label: '',
  text:
    run.seconds === null
      ? OUTCOME_LABEL[run.outcome]
      : `${OUTCOME_LABEL[run.outcome]} · ${seconds(run.seconds)}`,
})

const j = col<JobRow>()

const COLUMNS = [
  j.title('name', {
    header: 'Job',
    type: (row) => (row.paused ? 'paused' : 'active'),
    icons: { active: Timer, paused: Pause },
    sub: (row) => row.command,
    subMono: true,
    tag: (row) => (row.paused ? { label: 'Paused' } : null),
    priority: 1,
  }),
  j.status('last', {
    header: 'Last run',
    options: ['failed', 'timedOut', 'succeeded', 'skipped'],
    labels: OUTCOME_LABEL,
    tone: (v) => toneOf(v) ?? 'neutral',
    priority: 2,
    card: 'meta',
  }),
  j.relativeTime('lastAt', { header: 'Ran', priority: 2, card: 'meta' }),
  j.spark('runs', {
    header: 'Runs, oldest first',
    form: 'capsules',
    points: (row) => row.shown.map(capsule),
    format: (v) => seconds(v),
    sentence: (row) =>
      `${row.name}: ${row.shown.filter((r) => r.outcome !== 'succeeded').length} of ${row.shown.length} runs did not succeed`,
    priority: 1,
    card: 'hidden',
  }),
  j.number('succeeded', {
    header: 'Succeeded',
    of: (row) => row.started,
    sub: (row) => `p95 ${seconds(row.p95)}`,
    priority: 2,
    card: 'value',
  }),
]

const rank = { failing: 0, healthy: 1, paused: 2 } as const

function read(jobs: readonly CronJob[], size: number): JobRow[] {
  return jobs
    .map((job): JobRow => {
      const shown = job.runs.slice(-size)
      const lastRun = shown.at(-1)
      const streak = failingStreak(shown)
      return {
        ...job,
        shown,
        last: lastRun?.outcome ?? 'skipped',
        lastAt: lastRun?.at ?? RUNS_AS_OF,
        successPct: Math.round((successRate(shown) ?? 0) * 100),
        succeeded: shown.filter((r) => r.outcome === 'succeeded').length,
        started: shown.filter((r) => r.outcome !== 'skipped').length,
        p95: p95(shown),
        streak,
        state: job.paused ? 'paused' : streak > 0 ? 'failing' : 'healthy',
      }
    })
    .toSorted(
      (a, b) => rank[a.state] - rank[b.state] || b.streak - a.streak || a.successPct - b.successPct,
    )
}

const LEGEND: LegendEntry[] = [
  {
    key: 'succeeded',
    label: 'Succeeded',
    color: { light: BASALT.inkFaint, dark: BASALT.inkFaint },
    swatch: 'bar',
  },
  { key: 'failed', label: 'Failed', color: { light: BASALT.bad, dark: BASALT.bad }, swatch: 'bar' },
  {
    key: 'timedOut',
    label: 'Timed out',
    color: { light: BASALT.warn, dark: BASALT.warn },
    swatch: 'bar',
  },
  {
    key: 'skipped',
    label: 'Skipped',
    color: { light: BASALT.inkMuted, dark: BASALT.inkMuted },
    swatch: 'dot',
  },
]

function RunHistory(): ReactElement {
  const query = shotState(useQuery(cronJobsQuery))
  const f = useFormat()
  const [size] = useControl(store.widget.history.window)
  const [show] = useControl(store.field.show)
  const all = query.data === undefined ? undefined : read(query.data, Number(size))
  const rows = all?.filter((row) => show === 'all' || row.state === show)
  const count = (state: JobRow['state']): number =>
    all?.filter((row) => row.state === state).length ?? 0

  const focus = useChartFocus(rows, {
    announce: (row) =>
      `${row.name}: last run ${OUTCOME_LABEL[row.last]}, ${row.successPct}% succeeded`,
  })
  const table = useDataTable({
    id: 'reach-run-history-jobs',
    label: 'Cron jobs',
    columns: COLUMNS,
    data: rows,
    phase: query,
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
    bodyRows: 7,
    now: RUNS_NOW.getTime(),
    rowState: (row) => (row.paused ? 'muted' : undefined),
  })

  const active = all?.filter((row) => !row.paused)
  const runs = active?.flatMap((row) => row.shown)
  const half = Math.floor(Number(size) / 2)
  const newer = successRate(active?.flatMap((row) => row.shown.slice(half)) ?? [])
  const older = successRate(active?.flatMap((row) => row.shown.slice(0, half)) ?? [])
  const rate = runs === undefined ? null : successRate(runs)
  const shift = newer !== null && older !== null ? Math.round((newer - older) * 1000) / 10 : null
  const tally = (outcome: RunOutcome): number =>
    runs?.filter((r) => r.outcome === outcome).length ?? 0
  const slowest = active?.toSorted((a, b) => (b.p95 ?? 0) - (a.p95 ?? 0))[0]
  const longest = Math.max(0, ...(active ?? []).map((row) => row.streak))

  const empty: Empty | null =
    query.data !== undefined && query.data.length === 0
      ? { cause: 'No cron jobs are scheduled yet. Jobs appear here after their first run.' }
      : rows !== undefined && rows.length === 0
        ? { cause: 'No job is in this state.', filtered: { reset: () => store.field.show.clear() } }
        : null

  const copySummary = (): void => {
    const lines = (rows ?? []).map(
      (row) => `${row.name}: ${OUTCOME_LABEL[row.last]}, ${row.successPct}%`,
    )
    void navigator.clipboard?.writeText(lines.join('\n'))
  }

  return (
    <>
      <DataPanel
        title="Run history"
        subtitle={all === undefined ? '' : `Synced ${f.relative(RUNS_AS_OF, RUNS_NOW)}`}
        phase={query}
        empty={empty}
        controls={filterSlot([
          spec(store.widget.history.window, 'Run window', { as: 'segmented' }),
        ])}
        menu={[
          { id: 'copy-summary', label: 'Copy summary', run: copySummary },
          { id: 'reset-view', label: 'Reset view', run: () => store.field.show.clear() },
        ]}
        tabs={frameTabs(
          spec(store.field.show, 'Show jobs', {
            facets: [
              { value: 'all', count: all?.length ?? 0 },
              { value: 'failing', count: count('failing') },
              { value: 'healthy', count: count('healthy') },
              { value: 'paused', count: count('paused') },
            ],
          }),
        )}
        strip={[
          {
            label: 'Success rate',
            value: rate === null ? null : f.percent(rate, { maximumFractionDigits: 1 }),
            delta:
              shift === null
                ? undefined
                : { value: `${shift > 0 ? '+' : ''}${shift} pts`, polarity: 'up-good' },
            sub: shift === null ? '' : 'against the older half',
          },
          {
            label: 'Runs',
            value: runs?.length ?? null,
            chart: () => (
              <Meter
                parts={[
                  { label: 'Succeeded', value: tally('succeeded'), tone: 'neutral' },
                  { label: 'Failed', value: tally('failed'), tone: 'bad' },
                  { label: 'Timed out', value: tally('timedOut'), tone: 'warn' },
                  { label: 'Skipped', value: tally('skipped'), tone: 'neutral' },
                ]}
                caption=""
                sentence={`${runs?.length ?? 0} runs: ${tally('succeeded')} succeeded, ${tally('failed')} failed, ${tally('timedOut')} timed out, ${tally('skipped')} skipped`}
              />
            ),
            sub:
              runs === undefined
                ? ''
                : `${tally('failed')} failed · ${tally('timedOut')} timed out · ${tally('skipped')} skipped`,
          },
          {
            label: 'Failing jobs',
            value: all === undefined ? null : count('failing'),
            unit: all === undefined ? '' : `of ${active?.length ?? 0} active`,
            sub: all === undefined ? '' : `Longest streak ${longest} runs`,
          },
          {
            label: 'Slowest p95',
            value: slowest === undefined ? null : seconds(slowest.p95),
            sub: slowest?.name ?? '',
          },
        ]}
        bodySize={{ rows: 10 }}
        body={() => <DataTable table={table} focus={focus} />}
        legend={LEGEND}
        legendAt="foot"
        footer={{ line: 'Bar height is run duration' }}
      />
      {focus.live}
    </>
  )
}

function RunHistoryRoute(): ReactElement {
  return (
    <Page area="reach-run-history">
      <PageBar />
      <RunHistory />
    </Page>
  )
}

export const Route = createFileRoute('/kit/reach/run-history')({
  staticData: { title: 'Run history' },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: RunHistoryRoute,
})
