import { createFileRoute } from '@tanstack/react-router'
import { StatCard } from 'basalt-ui/cards'
import { MiniBars, Sparkline, useChartFocus } from 'basalt-ui/charts'
import type { MiniBarPoint } from 'basalt-ui/charts'
import { CardGrid, Page, PageBar, Section } from 'basalt-ui/page'
import { DataTable, col, useDataTable } from 'basalt-ui/table'
import { Meter } from 'basalt-ui/ui/meter'
import type { MeterPart, MeterSegment } from 'basalt-ui/ui/meter'
import { Ring } from 'basalt-ui/ui/progress'
import type { ReactElement } from 'react'
import {
  CAMPAIGNS,
  HOSTS,
  JOBS,
  OUTCOMES,
  SIGNUPS,
  SLO,
  SUCCESS,
  SUCCESS_BEFORE,
  TRACKED,
  met,
  outcomeCount,
  runSummary,
  verdictOf,
} from '../../demo/kit-marks'
import type { Campaign, Job, Run } from '../../demo/kit-marks'
import { createFormat } from 'basalt-ui'
import { PAGE_FORMAT } from '../../demo/page-format'

export const Route = createFileRoute('/kit/marks')({
  staticData: { title: 'Small marks' },
  component: MarksRoute,
})

const f = createFormat(PAGE_FORMAT)
const times = (v: number): string => `${f.number(v, { digits: 1 })}x`
const percent = (v: number): string => f.percent(v / 100, { digits: 1 })

const jobs = col<Job>()
const JOB_COLUMNS = [
  jobs.entity('name', { header: 'Job', sub: (j) => j.command, subMono: true, priority: 1 }),
  jobs.spark('runs', {
    header: 'Last 20 runs',
    form: 'capsules',
    points: (j) => j.runs,
    sentence: (j) => `${j.name}: ${runSummary(j.runs)}`,
    priority: 1,
  }),
  jobs.spark('hosts', {
    header: 'Hosts',
    form: 'ticks',
    points: (j) => j.hosts,
    sentence: (j) =>
      `${j.name}: ${outcomeCount(j.hosts, 'bad')} of ${j.hosts.length} hosts failing`,
    priority: 2,
  }),
  jobs.meter('total', {
    header: 'Outcomes',
    max: 20,
    parts: OUTCOMES.map(({ label, tone }) => ({
      label,
      tone,
      value: (j: Job) => outcomeCount(j.runs, tone),
    })),
    priority: 3,
  }),
  jobs.spark('success', {
    header: 'Success, 24 h',
    points: (j) => j.success,
    compare: (j) => j.before,
    threshold: SLO,
    sentence: (j) => `${j.name}: success per hour against ${SLO.label} and the day before`,
    priority: 2,
  }),
]

const campaigns = col<Campaign>()
const CAMPAIGN_COLUMNS = [
  campaigns.entity('name', { header: 'Campaign', priority: 1 }),
  campaigns.meter('roas', {
    header: 'ROAS',
    max: 8,
    target: (c) => c.target,
    tone: (v, c) => (v >= c.target ? 'accent' : 'neutral'),
    format: times,
    priority: 1,
  }),
  campaigns.meter('goalsMet', {
    header: 'KPI status',
    max: 3,
    segments: (c) => c.goals,
    verdict: (c) => verdictOf(c.goals),
    caption: (c) => `${met(c.goals)}/${c.goals.length} met`,
    sentence: (c) =>
      `${c.name}: ${verdictOf(c.goals)}, ${met(c.goals)} of ${c.goals.length} goals met`,
    priority: 1,
  }),
  campaigns.spark('daily', {
    header: 'Signups, 7 days',
    form: 'bars',
    points: (c) => c.daily,
    delta: (c) => ({ value: c.change, polarity: 'up-good' }),
    sentence: (c) => `${c.name}: signups per day, ${c.change} against the week before`,
    priority: 2,
  }),
]

/** The tracker as a tile: the figure stays the answer, the strip's readout line reads the run it is on. */
function TrackerTile(): ReactElement {
  const runs = JOBS[0]?.runs ?? []
  const focus = useChartFocus<Run>(runs, { announce: (r) => `${r.label}: ${r.text}` })
  return (
    <StatCard
      title="Settlement import"
      subtitle="last 20 runs"
      value={`${outcomeCount(runs, 'good')} of ${runs.length}`}
      sub="succeeded"
      height={48}
      chart={(box) => (
        <>
          <MiniBars
            form="capsules"
            points={runs}
            height={box.height}
            focus={focus}
            axisLabels={['Oldest', '', 'Newest']}
            sentence={`Settlement import: ${runSummary(runs)}`}
          />
          {focus.live}
        </>
      )}
    />
  )
}

const AT_RISK: readonly MeterSegment[] = [
  { label: 'Margin', tone: 'good' },
  { label: 'Revenue', tone: 'bad' },
  { label: 'Returns', tone: 'good' },
]
const FAILED: readonly MeterPart[] = [
  { label: 'Failed', value: 7, tone: 'bad' },
  { label: 'Timed out', value: 2, tone: 'warn' },
]

function Tiles(): ReactElement {
  const signups: readonly MiniBarPoint[] = SIGNUPS
  return (
    <CardGrid min="narrow">
      <TrackerTile />
      <StatCard
        title="Blended ROAS"
        value="4.3x"
        sub="Target 2.5x"
        height={20}
        chart={() => (
          <Meter
            value={4.3}
            max={8}
            target={2.5}
            tone="accent"
            format={times}
            sentence="ROAS 4.3x against a 2.5x target"
          />
        )}
      />
      <StatCard
        title="Active jobs"
        value={27}
        unit="of 32"
        sub="3 failing, 5 paused"
        height={16}
        chart={(box) => (
          <MiniBars
            form="ticks"
            points={HOSTS}
            height={box.height}
            sentence="27 of 32 jobs active: 24 healthy, 3 failing, 5 paused"
          />
        )}
      />
      <StatCard
        title="KPI status"
        value="2/3"
        status={{ tone: 'warn', label: 'At risk' }}
        sub="Revenue is behind plan"
        height={28}
        chart={() => (
          <Meter
            verdict="Margin, revenue, returns"
            caption="2/3 met"
            segments={AT_RISK}
            sentence="At risk: 2 of 3 goals met, revenue is behind plan"
          />
        )}
      />
      <StatCard
        title="Failed runs"
        value={9}
        sub="Across 5 jobs"
        height={36}
        chart={() => (
          <Meter parts={FAILED} legend caption="" sentence="9 failed runs: 7 failed, 2 timed out" />
        )}
      />
      <StatCard
        title="Signups, 7 days"
        value={312}
        delta={{ value: '+5%', polarity: 'up-good', label: 'vs the week before' }}
        height={48}
        chart={(box) => (
          <MiniBars
            points={signups}
            height={box.height}
            sentence="312 signups in 7 days, 5% over the week before"
          />
        )}
      />
      <StatCard
        title="Success rate"
        value="99.1"
        unit="%"
        status={{ tone: 'warn', label: 'Below SLO' }}
        sub="7 of 24 hours below"
        chart={(box) => (
          <Sparkline
            points={SUCCESS}
            compare={SUCCESS_BEFORE}
            threshold={SLO}
            format={percent}
            height={box.height}
            sentence="Success rate 99.1%, below the 99.5% objective in 7 of 24 hours"
          />
        )}
      />
      <StatCard
        title="Buying intent"
        value="Medium"
        sub="Scored from 6 signals"
        height={20}
        chart={() => (
          <Ring
            value={64}
            tone="warn"
            beside={{ value: '64', label: 'of 100' }}
            sentence="Buying intent 64 of 100, medium"
          />
        )}
      />
      <StatCard
        title="High intent"
        value={10}
        unit="of 30"
        sub="1 unassigned"
        height={12}
        chart={(box) => (
          <MiniBars
            form="ticks"
            common="neutral"
            points={TRACKED}
            height={box.height}
            sentence="10 of 30 accounts show high intent"
          />
        )}
      />
    </CardGrid>
  )
}

/**
 * Every small mark twice, as data: in a table cell through `c.spark` and `c.meter`, and in a stat
 * tile through the part itself. The common state is quiet and the exception full, each mark is
 * named by its sentence, and the tracker walks with the arrow keys.
 */
function MarksRoute(): ReactElement {
  const jobTable = useDataTable({
    id: 'kit-marks-jobs',
    label: 'Cron jobs',
    columns: JOB_COLUMNS,
    data: JOBS,
    getRowId: (j) => j.id,
    mode: { kind: 'client' },
  })
  const campaignTable = useDataTable({
    id: 'kit-marks-campaigns',
    label: 'Campaigns',
    columns: CAMPAIGN_COLUMNS,
    data: CAMPAIGNS,
    getRowId: (c) => c.id,
    mode: { kind: 'client' },
  })
  return (
    <Page area="kit-marks">
      <PageBar title="Small marks" />
      <Section title="In a stat tile">
        <Tiles />
      </Section>
      <Section title="In a table cell">
        <div data-shot="marks-jobs">
          <DataTable table={jobTable} />
        </div>
        <div data-shot="marks-campaigns">
          <DataTable table={campaignTable} />
        </div>
      </Section>
    </Page>
  )
}
