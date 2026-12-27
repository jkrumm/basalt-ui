/**
 * Dogfood cycle 5 (docs/v3/cycles/dogfood-5.md): the factory console's Overview slice rebuilt on
 * v3's published surface after cycle 4's fixes, against software-factory `39022226`
 * (`routes/index.tsx`): the counts note, the stat row (four `StatCard`s with their definitions),
 * the "Issues over time" card with its Count and Window choices, the Issues with their project,
 * origin and state filters, and the open Issue in the page's aside. `?screen=` switches every frame
 * to one phase for the shots. Every workaround carries a `cycle-dogfood-5:` comment naming its
 * finding. The data is cycle 4's fixtures, in the console's shapes.
 */
import { msg } from '@lingui/core/macro'
import type { MessageDescriptor } from '@lingui/core'
import { useLingui } from '@lingui/react/macro'
import { useControl } from 'basalt-ui'
import { StatCard } from 'basalt-ui/cards'
import type { Delta, Phase } from 'basalt-ui/cards'
import { ChartCard, Lines, Sparkline } from 'basalt-ui/charts'
import { filters, filter } from 'basalt-ui/controls'
import {
  CardGrid,
  EmptyState,
  Facts,
  Page,
  PageAside,
  PageBar,
  PageSummary,
  Section,
} from 'basalt-ui/page'
import { DataTable, col, useDataTable } from 'basalt-ui/table'
import { BASALT } from 'basalt-ui/tokens'
import type { ReactElement } from 'react'
import { STAT_ICON } from './stat-icons'
import {
  COUNT_LABELS,
  FLOW_NOW,
  ORIGIN_LABELS,
  OVERVIEW_ISSUES,
  WORK_LABELS,
  WORK_STATES,
  definitionsOf,
  overviewStatsOf,
  trendOf,
} from './overview-fixtures'
import type { OverviewIssue, OverviewStat, WorkState } from './overview-fixtures'
import { overview } from './overview-store'
import type { Screen } from './overview-store'

type Translate = ReturnType<typeof useLingui>['t']

/** Each word of a descriptor table, in the locale's language. */
function wordsOf<K extends string>(
  t: Translate,
  table: Record<K, MessageDescriptor>,
): Record<K, string> {
  const words = {} as Record<K, string>
  for (const key of Object.keys(table) as K[]) words[key] = t(table[key])
  return words
}

function phaseOf(screen: Screen, t: Translate): Phase {
  if (screen === 'loading') return 'loading'
  if (screen === 'stale') return 'stale'
  if (screen === 'error')
    return { tag: 'error', message: t(msg`The factory did not answer`), retry: () => undefined }
  return 'ready'
}

// ---- Stat row ----------------------------------------------------------------------------------

/** The console's Phosphor glyphs, under the cards they now head. */
const ICON = {
  running: STAT_ICON.working,
  paused: STAT_ICON.waiting,
  notStarted: STAT_ICON.queued,
  shipped: STAT_ICON.shipped,
} as const

function deltaOf({ delta: { value, higherIsBetter } }: OverviewStat): Delta {
  return {
    value: value > 0 ? `+${value}` : String(value),
    polarity: value === 0 ? 'neutral' : higherIsBetter ? 'up-good' : 'up-bad',
  }
}

function StatRow({ phase }: { phase: Phase }): ReactElement {
  const { t } = useLingui()
  const [, setState] = useControl(overview.field.state)
  const definitions = definitionsOf(t)
  return (
    <CardGrid min="narrow" narrow="scroll">
      {overviewStatsOf(t).map((stat) => {
        // cycle-dogfood-5: dogfood-5.3 — Shipped's bars draw as a line: Sparkline has no bar form.
        const values = stat.series ?? stat.bars ?? []
        const count = values.length
        const latest = values.at(-1) ?? 0
        return (
          <StatCard
            key={stat.key}
            icon={ICON[stat.key]}
            title={stat.title}
            subtitle={stat.subtitle}
            info={definitions[stat.key]}
            value={stat.value}
            delta={deltaOf(stat)}
            sub={stat.sub}
            phase={phase}
            chart={(box) => (
              <Sparkline
                sentence={t`${stat.title}, ${count} samples, latest ${latest}`}
                points={values}
                height={box.height}
                form="area"
              />
            )}
            axisLabels={stat.axisLabels}
            footer={stat.footer}
            onClick={() => setState(stat.state ?? 'all')}
          />
        )
      })}
    </CardGrid>
  )
}

// ---- Chart card --------------------------------------------------------------------------------

/** The console's pair: the peak in the accent, the average as a neutral line over its fill. */
const PEAK = { light: BASALT.brand, dark: BASALT.brand }
const AVERAGE = { light: BASALT.inkFaint, dark: BASALT.inkFaint }

function TrendCard({ phase }: { phase: Phase }): ReactElement {
  const { t } = useLingui()
  const [count] = useControl(overview.widget.issuesOverTime.count)
  const [window] = useControl(overview.widget.issuesOverTime.window)
  const buckets = trendOf(count, window)
  const countWord = wordsOf(t, COUNT_LABELS)[count] ?? ''
  const peakWord = countWord.toLowerCase()
  const span = window === '30d' ? t`a day` : t`an hour`
  return (
    <ChartCard
      title={t`Issues over time`}
      subtitle={t`Issues, never sessions: the most at any instant of ${span} and the average over it`}
      info={definitionsOf(t)[count]}
      controls={filters([
        filter(overview.widget.issuesOverTime.count, t`Count`, { as: 'segmented' }),
        filter(overview.widget.issuesOverTime.window, t`Window`, { as: 'segmented' }),
      ])}
      figure={{
        value: Math.max(0, ...buckets.map((b) => b.peak)),
        period: t`peak ${peakWord} in the window`,
      }}
      phase={phase}
      height="short"
      chart={(box) => (
        <Lines
          label={t`${countWord} Issues, peak and average per bucket`}
          data={buckets}
          height={box.height}
          x={{ value: (b) => b.at }}
          naming="legend"
          series={[
            {
              mark: 'line',
              key: 'avg',
              label: t`Average`,
              color: AVERAGE,
              area: 'fade',
              weight: 'quiet',
              y: (b) => b.avg,
            },
            { mark: 'line', key: 'peak', label: t`Peak`, color: PEAK, y: (b) => b.peak },
          ]}
        />
      )}
    />
  )
}

// ---- Issue table -------------------------------------------------------------------------------

type IssueRow = OverviewIssue & { ref: string }

const refOf = (issue: OverviewIssue): string => (issue.number === null ? '' : `#${issue.number}`)
const ROWS: readonly IssueRow[] = OVERVIEW_ISSUES.map((i) => ({ ...i, ref: refOf(i) }))

/** `BADGE_TONES`: decided here, never derived from the word. */
const STATE_TONE: Record<WorkState, 'warn' | 'accent' | 'neutral'> = {
  running: 'accent',
  paused: 'warn',
  ready: 'neutral',
  held: 'neutral',
  checking: 'accent',
  closed: 'neutral',
}

const c = col<IssueRow>()

function IssueFacts({ issue }: { issue: OverviewIssue }): ReactElement {
  const { t } = useLingui()
  return (
    <div className="flex flex-col gap-4 text-sm">
      <p className="m-0 font-medium">{issue.title}</p>
      {issue.reason === null ? null : <p className="m-0 text-muted-foreground">{issue.reason}</p>}
      <Facts
        rows={[
          { label: t`State`, value: t(WORK_LABELS[issue.state]) },
          { label: t`Project`, value: issue.project },
          { label: t`Kind`, value: issue.kind },
          { label: t`Origin`, value: t(ORIGIN_LABELS[issue.origin]) },
          {
            label: t`Since`,
            value: issue.since === null ? t`Not filed yet` : new Date(issue.since).toUTCString(),
          },
        ]}
      />
    </div>
  )
}

function IssueTable({ phase }: { phase: Phase }): ReactElement {
  const { t } = useLingui()
  const columns = [
    c.text('ref', { header: t`Issue`, priority: 1 }),
    c.entity('title', { header: t`Title`, priority: 1, sub: (row) => row.reason }),
    c.text('project', { header: t`Project`, priority: 2 }),
    c.text('origin', { header: t`Origin`, priority: 3, labels: wordsOf(t, ORIGIN_LABELS) }),
    c.status('state', {
      header: t`State`,
      options: WORK_STATES,
      labels: wordsOf(t, WORK_LABELS),
      tone: (value) => STATE_TONE[value],
      priority: 1,
    }),
    c.relativeTime('since', { header: t`Since`, priority: 2 }),
  ]
  const table = useDataTable({
    id: 'cycle-dogfood-5-issues',
    label: t`Issues`,
    columns,
    data: ROWS,
    getRowId: (row) => row.key,
    mode: { kind: 'client' },
    phase,
    now: FLOW_NOW,
    filters: [
      { state: overview.field.project, match: (row, v) => row.project === v },
      { state: overview.field.origin, match: (row, v) => row.origin === v },
      { state: overview.field.state, match: (row, v) => row.state === v },
    ],
    empty: { cause: t`No Issue matches this filter.` },
    detail: (row) => <IssueFacts issue={row} />,
    detailTitle: (row) => {
      const ref = refOf(row)
      return row.number === null ? t`Plan row` : t`Issue ${ref}`
    },
    detailState: overview.field.issue,
  })
  return <DataTable table={table} height="auto" />
}

// ---- Page --------------------------------------------------------------------------------------

const OPEN = OVERVIEW_ISSUES.filter((i) => i.state !== 'closed').length
const CLOSED = OVERVIEW_ISSUES.length - OPEN
const AS_OF = new Date(FLOW_NOW).toUTCString()

export function Overview(): ReactElement {
  const { t } = useLingui()
  const [screen] = useControl(overview.field.screen)
  const phase = phaseOf(screen, t)
  // The counts exist only once the data does: in loading and error a real query has none.
  const note =
    screen === 'ready' || screen === 'stale'
      ? t`${OPEN} open, ${CLOSED} closed in the last day`
      : undefined

  if (screen === 'empty')
    return (
      <Page area="cycle-dogfood-5-overview">
        <PageBar title={t`Overview`} />
        <EmptyState
          title={t`Nothing in flight`}
          cause={t`Issues show here as they are filed and while they move.`}
        />
      </Page>
    )

  return (
    <Page area="cycle-dogfood-5-overview">
      <PageBar title={t`Overview`} />
      <PageSummary sentence={note} phase={phase} />
      <StatRow phase={phase} />
      <TrendCard phase={phase} />
      <Section
        title={t`Issues`}
        summary={t`As of ${AS_OF}`}
        controls={filters([
          filter(overview.field.project, t`Project`),
          filter(overview.field.origin, t`Origin`),
          filter(overview.field.state, t`State`),
        ])}
      >
        <IssueTable phase={phase} />
      </Section>
      <PageAside title={t`Issue`} state={overview.field.issue} />
    </Page>
  )
}
