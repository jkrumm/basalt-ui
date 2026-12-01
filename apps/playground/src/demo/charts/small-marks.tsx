import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFormat } from 'basalt-ui'
import { StatCard } from 'basalt-ui/cards'
import { MiniBars, Sparkline, useChartFocus } from 'basalt-ui/charts'
import type { MiniBarPoint } from 'basalt-ui/charts'
import { CardGrid, Section } from 'basalt-ui/page'
import { DataTable, col, useDataTable } from 'basalt-ui/table'
import { Meter } from 'basalt-ui/ui/meter'
import type { MeterPart, MeterSegment } from 'basalt-ui/ui/meter'
import { Ring } from 'basalt-ui/ui/progress'
import type { ReactElement } from 'react'
import {
  CAMPAIGNS,
  OUTCOMES,
  SIGNUPS,
  SLO,
  SUCCESS,
  SUCCESS_BEFORE,
  TRACKED,
  hostsOf,
  jobsOf,
  met,
  outcomeCount,
  runSummary,
  verdictOf,
} from '../kit-marks'
import type { Campaign, Job, Run } from '../kit-marks'
import { PAGE_FORMAT } from '../page-format'

type Translate = ReturnType<typeof useLingui>['t']

/** A run as a mark reads it: its readout is the words the reader sees, so it is translated here. */
type Reading = { value?: number | undefined; tone: Run['tone']; label: string; text: string }
const readingsOf = (runs: readonly Run[], t: Translate): readonly Reading[] =>
  runs.map((run) => ({ value: run.value, tone: run.tone, label: run.label, text: t(run.text) }))

const f = createFormat(PAGE_FORMAT)
const times = (v: number): string => `${f.number(v, { digits: 1 })}x`
const percent = (v: number): string => f.percent(v / 100, { digits: 1 })

const jobs = col<Job>()
/** The job table's columns: the words a reader sees, and the sentence each mark is named by. */
const jobColumns = (t: Translate) => [
  jobs.entity('name', { header: t(msg`Job`), sub: (j) => j.command, subMono: true, priority: 1 }),
  jobs.spark('runs', {
    header: t(msg`Last 20 runs`),
    form: 'capsules',
    points: (j) => readingsOf(j.runs, t),
    sentence: (j) => {
      const summary = runSummary(j.runs, t)
      return t(msg`${j.name}: ${summary}`)
    },
    priority: 1,
  }),
  jobs.spark('hosts', {
    header: t(msg`Hosts`),
    form: 'ticks',
    points: (j) => j.hosts,
    sentence: (j) => {
      const failing = outcomeCount(j.hosts, 'bad')
      const count = j.hosts.length
      return t(msg`${j.name}: ${failing} of ${count} hosts failing`)
    },
    priority: 2,
  }),
  jobs.meter('total', {
    header: t(msg`Outcomes`),
    max: 20,
    parts: OUTCOMES.map(({ label, tone }) => ({
      label: t(label),
      tone,
      value: (j: Job) => outcomeCount(readingsOf(j.runs, t), tone),
    })),
    priority: 3,
  }),
  jobs.spark('success', {
    header: t(msg`Success, 24 h`),
    points: (j) => j.success,
    compare: (j) => j.before,
    threshold: SLO,
    sentence: (j) => t(msg`${j.name}: success per hour against ${SLO.label} and the day before`),
    priority: 2,
  }),
]

const campaigns = col<Campaign>()
const campaignColumns = (t: Translate) => [
  campaigns.entity('name', { header: t(msg`Campaign`), priority: 1 }),
  campaigns.meter('roas', {
    header: t(msg`ROAS`),
    max: 8,
    target: (c) => c.target,
    tone: (v, c) => (v >= c.target ? 'accent' : 'neutral'),
    format: times,
    priority: 1,
  }),
  campaigns.meter('goalsMet', {
    header: t(msg`KPI status`),
    max: 3,
    segments: (c) => c.goals.map((goal) => ({ label: t(goal.label), tone: goal.tone })),
    verdict: (c) => verdictOf(c.goals, t),
    caption: (c) => {
      const done = met(c.goals)
      const total = c.goals.length
      return t(msg`${done}/${total} met`)
    },
    sentence: (c) => {
      const verdict = verdictOf(c.goals, t)
      const done = met(c.goals)
      const total = c.goals.length
      return t(msg`${c.name}: ${verdict}, ${done} of ${total} goals met`)
    },
    priority: 1,
  }),
  campaigns.spark('daily', {
    header: t(msg`Signups, 7 days`),
    form: 'bars',
    points: (c) => c.daily,
    delta: (c) => ({ value: c.change, polarity: 'up-good' }),
    sentence: (c) => t(msg`${c.name}: signups per day, ${c.change} against the week before`),
    priority: 2,
  }),
]

/** The tracker as a tile: the figure stays the answer, the strip's readout line reads the run it is on. */
function TrackerTile(): ReactElement {
  const { t } = useLingui()
  const runs = jobsOf(t)[0]?.runs ?? []
  const points = readingsOf(runs, t)
  const focus = useChartFocus(points, { announce: (r) => t`${r.label}: ${r.text}` })
  const good = outcomeCount(points, 'good')
  const total = points.length
  const summary = runSummary(runs, t)
  return (
    <StatCard
      title={t`Settlement import`}
      subtitle={t`last 20 runs`}
      value={t`${good} of ${total}`}
      sub={t`succeeded`}
      height={48}
      chart={(box) => (
        <>
          <MiniBars
            form="capsules"
            points={points}
            height={box.height}
            focus={focus}
            axisLabels={[t`Oldest`, '', t`Newest`]}
            sentence={t`Settlement import: ${summary}`}
          />
          {focus.live}
        </>
      )}
    />
  )
}

const atRiskSegments = (t: Translate): readonly MeterSegment[] => [
  { label: t(msg`Margin`), tone: 'good' },
  { label: t(msg`Revenue`), tone: 'bad' },
  { label: t(msg`Returns`), tone: 'good' },
]
const failedParts = (t: Translate): readonly MeterPart[] => [
  { label: t(msg`Failed`), value: 7, tone: 'bad' },
  { label: t(msg`Timed out`), value: 2, tone: 'warn' },
]

/**
 * Every small mark twice, as data: in a stat tile through the part itself, and in a table cell
 * through `c.spark` and `c.meter`. The common state is quiet and the exception full, each mark is
 * named by its sentence, and the tracker walks with the arrow keys.
 */
export function SmallMarks(): ReactElement {
  const { t } = useLingui()
  const jobTable = useDataTable({
    id: 'charts-marks-jobs',
    label: t`Cron jobs`,
    columns: jobColumns(t),
    data: jobsOf(t),
    getRowId: (j) => j.id,
    mode: { kind: 'client' },
  })
  const campaignTable = useDataTable({
    id: 'charts-marks-campaigns',
    label: t`Campaigns`,
    columns: campaignColumns(t),
    data: CAMPAIGNS,
    getRowId: (c) => c.id,
    mode: { kind: 'client' },
  })
  return (
    <Section
      title={t`Small marks`}
      summary={t`Each mark in a stat tile, then the same marks in table cells.`}
    >
      <Tiles />
      <div data-shot="marks-jobs">
        <DataTable table={jobTable} />
      </div>
      <div data-shot="marks-campaigns">
        <DataTable table={campaignTable} />
      </div>
    </Section>
  )
}

function Tiles(): ReactElement {
  const { t } = useLingui()
  const signups: readonly MiniBarPoint[] = SIGNUPS
  const hosts = hostsOf(t)
  return (
    <CardGrid min="narrow">
      <TrackerTile />
      <StatCard
        title={t`Blended ROAS`}
        value="4.3x"
        sub={t`Target 2.5x`}
        height={20}
        chart={() => (
          <Meter
            value={4.3}
            max={8}
            target={2.5}
            tone="accent"
            format={times}
            sentence={t`ROAS 4.3x against a 2.5x target`}
          />
        )}
      />
      <StatCard
        title={t`Active jobs`}
        value={27}
        unit={t`of 32`}
        sub={t`3 failing, 5 paused`}
        height={16}
        chart={(box) => (
          <MiniBars
            form="ticks"
            points={hosts}
            height={box.height}
            sentence={t`27 of 32 jobs active: 24 healthy, 3 failing, 5 paused`}
          />
        )}
      />
      <StatCard
        title={t`KPI status`}
        value="2/3"
        status={{ tone: 'warn', label: t`At risk` }}
        sub={t`Revenue is behind plan`}
        height={28}
        chart={() => (
          <Meter
            verdict={t`Margin, revenue, returns`}
            caption={t`2/3 met`}
            segments={atRiskSegments(t)}
            sentence={t`At risk: 2 of 3 goals met, revenue is behind plan`}
          />
        )}
      />
      <StatCard
        title={t`Failed runs`}
        value={9}
        sub={t`Across 5 jobs`}
        height={36}
        chart={() => (
          <Meter
            parts={failedParts(t)}
            legend
            caption=""
            sentence={t`9 failed runs: 7 failed, 2 timed out`}
          />
        )}
      />
      <StatCard
        title={t`Signups, 7 days`}
        value={312}
        delta={{ value: '+5%', polarity: 'up-good', label: t`vs the week before` }}
        height={48}
        chart={(box) => (
          <MiniBars
            points={signups}
            height={box.height}
            sentence={t`312 signups in 7 days, 5% over the week before`}
          />
        )}
      />
      <StatCard
        title={t`Success rate`}
        value="99.1"
        unit="%"
        status={{ tone: 'warn', label: t`Below SLO` }}
        sub={t`7 of 24 hours below`}
        chart={(box) => (
          <Sparkline
            points={SUCCESS}
            compare={SUCCESS_BEFORE}
            threshold={SLO}
            format={percent}
            height={box.height}
            sentence={t`Success rate 99.1%, below the 99.5% objective in 7 of 24 hours`}
          />
        )}
      />
      <StatCard
        title={t`Buying intent`}
        value={t`Medium`}
        sub={t`Scored from 6 signals`}
        height={20}
        chart={() => (
          <Ring
            value={64}
            tone="warn"
            beside={{ value: '64', label: t`of 100` }}
            sentence={t`Buying intent 64 of 100, medium`}
          />
        )}
      />
      <StatCard
        title={t`High intent`}
        value={10}
        unit={t`of 30`}
        sub={t`1 unassigned`}
        height={12}
        chart={(box) => (
          <MiniBars
            form="ticks"
            common="neutral"
            points={TRACKED}
            height={box.height}
            sentence={t`10 of 30 accounts show high intent`}
          />
        )}
      />
    </CardGrid>
  )
}
