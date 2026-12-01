/**
 * Who: the on-call engineer who opens the scheduler at the start of a shift.
 * Question: are the cron jobs healthy now, and which one needs a hand first?
 * Figures: active jobs of all with the failing ones marked, the 24 h success rate against its SLO, the failed runs with the worst job, and the next run.
 */
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { createFormat, useControl, useFormat } from 'basalt-ui'
import { DataPanel, StatCard, frameTabs } from 'basalt-ui/cards'
import type { Tone } from 'basalt-ui/cards'
import { MiniBars, Sparkline, useChartFocus } from 'basalt-ui/charts'
import type { MiniBarPoint } from 'basalt-ui/charts'
import { facetCounts, filterSlot, spec } from 'basalt-ui/controls'
import { shotState } from 'basalt-ui/data'
import { CardGrid, Page } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, tableCodec, useDataTable } from 'basalt-ui/table'
import { Meter } from 'basalt-ui/ui/meter'
import { Progress } from 'basalt-ui/ui/progress'
import { BASALT } from 'basalt-ui/tokens'
import { Activity, CalendarClock, CircleX, Layers } from 'lucide-react'
import type { ReactElement } from 'react'
import { AS_OF, NOW, SLO, fleetHours, runsNextHour, total } from '../../../demo/reach-job-tiles'
import type { Job, JobHour, JobStatus } from '../../../demo/reach-job-tiles'
import { jobHealthQuery } from '../../../queries/reach-job-tiles'

const STATUS_LABELS = { healthy: 'Healthy', failing: 'Failing', paused: 'Paused' } as const
const STATUS_TONE: Record<JobStatus, Tone> = { healthy: 'good', failing: 'bad', paused: 'neutral' }

const UTC = createFormat()
/** A clock time in the 24-hour form the scheduler's cron lines use; the zone is named once, in the jobs subtitle. */
const clock = (at: Date): string =>
  UTC.time(at, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** What one hour says in the reading beside the ticks, short enough to keep its time: a timeout counts as failed, as in the Failed column. */
const hourText = (h: JobHour): string => {
  if (h.failed > 0) return `${h.failed + h.timedOut} failed`
  if (h.timedOut > 0) return h.timedOut === 1 ? '1 timeout' : `${h.timedOut} timeouts`
  return 'All ran'
}

/** One hour of a job as a tick: a failure in red, a timeout in amber, a clean hour quiet, no run a gap. */
const hourTick = (h: JobHour, at: Date): MiniBarPoint =>
  h.runs === 0
    ? null
    : {
        tone: h.failed > 0 ? 'bad' : h.timedOut > 0 ? 'warn' : 'good',
        label: clock(at),
        text: hourText(h),
      }

const HOUR_STARTS = fleetHours([]).map((h) => h.at)

const j = col<Job>()

const COLUMNS = [
  j.entity('name', { header: 'Job', sub: (row) => row.schedule, subMono: true, priority: 1 }),
  j.status('status', {
    header: 'Status',
    options: ['healthy', 'failing', 'paused'],
    labels: STATUS_LABELS,
    tone: (value) => STATUS_TONE[value],
    priority: 1,
    card: 'value',
  }),
  j.progress('success', {
    header: 'Success, 24 h',
    digits: 1,
    tone: (share) => (share < SLO ? 'warn' : 'neutral'),
    priority: 2,
  }),
  j.spark('hours', {
    header: 'Last 24 h, by hour',
    form: 'ticks',
    points: (row) => row.hours.map((h, i) => hourTick(h, HOUR_STARTS[i] ?? AS_OF)),
    sentence: (row) =>
      row.status === 'paused'
        ? `${row.name}: paused, no runs in 24 hours`
        : `${row.name}: ${row.failures} failed or timed out of ${total(row.hours, 'runs')} runs in 24 hours`,
    priority: 2,
    card: 'meta',
  }),
  j.number('failures', { header: 'Failed, 24 h', priority: 3 }),
  j.number('nextIn', {
    header: 'Next run',
    unit: 'min',
    sub: (row) => (row.nextAt === null ? null : clock(row.nextAt)),
    priority: 2,
  }),
]

const store = defineControls({
  id: 'reach-job-tiles',
  scope: 'page',
  fields: {
    status: field
      .enum(['all', 'healthy', 'failing', 'paused'], 'all')
      .labels({ all: 'All jobs', ...STATUS_LABELS }),
    table: field.composite(
      tableCodec(
        j.codec(COLUMNS, { defaults: { pageSize: 10, sort: [{ id: 'failures', desc: true }] } }),
      ),
    ),
  },
  widgets: {
    jobs: { q: field.string('') },
  },
})

function JobTilesRoute(): ReactElement {
  const query = shotState(useQuery(jobHealthQuery))
  const f = useFormat()
  const jobs = query.data
  const [status, setStatus] = useControl(store.field.status)
  const [q, setQ] = useControl(store.widget.jobs.q)
  const focus = useChartFocus(jobs, {
    announce: (job) =>
      `${job.name}: ${STATUS_LABELS[job.status]}, ${job.failures} failed runs in 24 hours`,
  })

  const all = jobs ?? []
  const ready = all.length > 0
  const none = jobs?.length === 0
  const count = (s: JobStatus): number => all.filter((job) => job.status === s).length
  const hours = fleetHours(all)
  const runs = total(
    hours.map((h) => ({ runs: h.runs, failed: 0, timedOut: 0 })),
    'runs',
  )
  const ok = hours.reduce((sum, h) => sum + h.ok, 0)
  const rate = runs === 0 ? null : ok / runs
  const before = all.reduce(
    (sum, job) => ({ runs: sum.runs + job.before.runs, failed: sum.failed + job.before.failed }),
    { runs: 0, failed: 0 },
  )
  const rateBefore = before.runs === 0 ? null : (before.runs - before.failed) / before.runs
  const below = hours.filter((h) => h.rate < SLO).length
  const failed = all.reduce((sum, job) => sum + total(job.hours, 'failed'), 0)
  const timedOut = all.reduce((sum, job) => sum + total(job.hours, 'timedOut'), 0)
  const failures = failed + timedOut
  const failingJobs = all.filter((job) => job.failures > 0)
  const worst = failingJobs.toSorted((a, b) => b.failures - a.failures)[0]
  const next = all
    .filter((job) => job.nextAt !== null)
    .toSorted((a, b) => (a.nextIn ?? 0) - (b.nextIn ?? 0))[0]
  const percent = (v: number): string =>
    f.percent(v / 100, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const pts = rate !== null && rateBefore !== null ? (rate - rateBefore) * 100 : 0

  const needle = q.trim().toLowerCase()
  const rows = all.filter(
    (job) => (status === 'all' || job.status === status) && job.name.toLowerCase().includes(needle),
  )
  const emptyPanel =
    jobs === undefined || rows.length > 0
      ? null
      : none
        ? { cause: 'No jobs to list.' }
        : {
            cause: 'No job matches this status and search.',
            filtered: {
              reset: () => {
                setStatus('all')
                setQ('')
              },
            },
          }
  const table = useDataTable({
    id: 'reach-job-tiles-jobs',
    label: 'Cron jobs',
    columns: COLUMNS,
    data: rows,
    getRowId: (job) => job.id,
    mode: { kind: 'client' },
    state: store.field.table,
    pager: 'pages',
  })

  return (
    <Page area="reach-job-tiles">
      <CardGrid min="narrow" narrow="stack">
        <StatCard
          icon={Layers}
          title="Active jobs"
          phase={query}
          empty={
            none
              ? { cause: 'No cron jobs are scheduled yet. Add one to watch its runs here.' }
              : null
          }
          value={ready ? all.length - count('paused') : null}
          unit={ready ? `of ${all.length}` : ''}
          sub={ready ? `${count('healthy')} healthy` : ''}
          height={40}
          chart={(box) => (
            <MiniBars
              form="ticks"
              points={all.map((job) => ({
                tone: STATUS_TONE[job.status],
                label: job.name,
                text: STATUS_LABELS[job.status],
              }))}
              height={box.height}
              focus={focus}
              axisLabels={['Healthy', '', 'Paused']}
              sentence={`${all.length - count('paused')} of ${all.length} jobs active: ${count('healthy')} healthy, ${count('failing')} failing, ${count('paused')} paused`}
            />
          )}
          footer={[
            { label: 'Failing', value: ready ? count('failing') : '' },
            { label: 'Paused', value: ready ? count('paused') : '' },
          ]}
        />
        <StatCard
          icon={Activity}
          title="Success rate"
          badge={
            rate === null
              ? { label: '', tone: 'neutral' }
              : rate < SLO
                ? { label: 'Below SLO', tone: 'warn', dot: true }
                : { label: 'In SLO', tone: 'good', dot: true }
          }
          subtitle={ready ? `${f.number(ok)} of ${f.number(runs)} runs` : ''}
          phase={query}
          empty={none ? { cause: 'No runs in 24 hours' } : null}
          value={rate === null ? null : percent(rate * 100)}
          delta={{
            value: ready ? `${f.number(pts, { digits: 1, signed: true })} pts` : '',
            polarity: 'up-good',
            label: rateBefore === null ? '' : `vs ${percent(rateBefore * 100)} prior 24 h`,
          }}
          chart={(box) => (
            <Sparkline
              form="area"
              points={hours.map((h) => ({ value: h.rate * 100, label: clock(h.at) }))}
              threshold={{ value: SLO * 100, label: `SLO ${percent(SLO * 100)}`, breach: 'below' }}
              format={percent}
              height={box.height}
              axisLabels={[clock(hours[0]?.at ?? AS_OF), '', clock(hours.at(-1)?.at ?? AS_OF)]}
              sentence={`Success rate per hour against the ${percent(SLO * 100)} objective, below it in ${below} of 24 hours`}
            />
          )}
          footer={{
            line: [ready ? `${24 - below} of 24 hours in SLO` : '', ready ? `${below} below` : ''],
          }}
        />
        <StatCard
          icon={CircleX}
          title="Failed runs"
          subtitle={ready ? `across ${failingJobs.length} jobs` : ''}
          phase={query}
          empty={none ? { cause: 'No runs to count' } : null}
          value={ready ? failures : null}
          delta={{
            value: ready
              ? `${failures - before.failed > 0 ? '+' : ''}${failures - before.failed}`
              : '',
            polarity: 'up-bad',
            label: ready ? `vs ${before.failed} prior 24 h` : '',
          }}
          sub={worst === undefined ? '' : `Worst: ${worst.name}, ${worst.failures} of ${failures}`}
          legend={[
            {
              key: 'failed',
              label: 'Failed',
              value: ready ? failed : '',
              color: { light: BASALT.bad, dark: BASALT.bad },
              swatch: 'bar',
            },
            {
              key: 'timedOut',
              label: 'Timed out',
              value: ready ? timedOut : '',
              color: { light: BASALT.warn, dark: BASALT.warn },
              swatch: 'bar',
            },
          ]}
          height={20}
          chart={() => (
            <Meter
              parts={[
                { label: 'Failed', value: failed, tone: 'bad' },
                { label: 'Timed out', value: timedOut, tone: 'warn' },
              ]}
              caption=""
              sentence={`${failures} failed runs: ${failed} failed, ${timedOut} timed out`}
            />
          )}
        />
        <StatCard
          icon={CalendarClock}
          title="Next run"
          subtitle={ready ? `${runsNextHour(all)} runs in the next hour` : ''}
          phase={query}
          empty={none ? { cause: 'Nothing scheduled' } : null}
          value={next?.nextIn ?? null}
          unit="min"
          sub={next?.name ?? ''}
          status={
            next?.last?.outcome === 'failed'
              ? { tone: 'bad', label: 'Last run failed' }
              : { tone: 'good', label: next === undefined ? '' : 'Last run succeeded' }
          }
          height={8}
          axisLabels={[
            next?.last ? clock(next.last.at) : '',
            next ? `every ${next.every} min` : '',
            next?.nextAt ? clock(next.nextAt) : '',
          ]}
          chart={() => (
            <Progress
              value={next ? ((next.every - (next.nextIn ?? 0)) / next.every) * 100 : 0}
              tone="neutral"
              aria-label={
                next
                  ? `${next.every - (next.nextIn ?? 0)} of ${next.every} minutes to the next run of ${next.name}`
                  : 'Time to the next run'
              }
            />
          )}
        />
      </CardGrid>
      <DataPanel
        title="Jobs"
        subtitle="Runs per hour over the last 24 hours, times in UTC"
        phase={query}
        empty={emptyPanel}
        tabs={frameTabs(
          spec(store.field.status, 'Status', {
            facets: [{ value: 'all', count: all.length }, ...facetCounts(all, (job) => job.status)],
          }),
        )}
        toolbar={filterSlot([spec(store.widget.jobs.q, 'Search jobs', { as: 'search' })])}
        bodySize={{ rows: 11 }}
        body={() => <DataTable table={table} focus={focus} />}
        footer={{
          line: [`Showing ${rows.length} of ${all.length} jobs`],
          end: { label: 'Updated', value: f.relative(AS_OF, NOW), mono: true },
        }}
      />
    </Page>
  )
}

export const Route = createFileRoute('/kit/reach/job-tiles')({
  staticData: { title: 'Job health tiles' },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: JobTilesRoute,
})
