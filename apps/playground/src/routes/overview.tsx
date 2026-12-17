import { useControl } from 'basalt-ui'
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { CardGrid, Page, PageBar } from 'basalt-ui/page'
import { BarList, EventList, StatCard, StatCell, StatGroup } from 'basalt-ui/cards'
import type { Empty, QueryStateLike } from 'basalt-ui/cards'
import { ChartCard, Lines } from 'basalt-ui/charts'
import { FilterSet, ViewTabs, filterSlot, spec } from 'basalt-ui/controls'
import { defineControls, field } from 'basalt-ui/router'
import type { ComponentProps, ReactElement } from 'react'
import { BASALT } from 'basalt-ui/tokens'
import { useFixture } from '../demo/fixture'
import { label } from '../demo/i18n'

type Translate = ReturnType<typeof useLingui>['t']

const globals = defineControls({
  id: 'overview-globals',
  scope: 'global',
  fields: {
    range: field.enum(['24h', '7d', '30d'], '7d').labels({
      '24h': label(msg`Last 24 h`),
      '7d': label(msg`Last 7 days`),
      '30d': label(msg`Last 30 days`),
    }),
  },
})

/** Two widgets follow the global range; `errors` is the one a visitor overrides. */
const overview = defineControls({
  id: 'overview',
  scope: 'page',
  fields: {
    region: field.enum(['all', 'eu', 'us'], 'all').labels({
      all: label(msg`All regions`),
      eu: label(msg`EU`),
      us: label(msg`US`),
    }),
    env: field.enum(['prod', 'staging'], 'prod').labels({
      prod: label(msg`Production`),
      staging: label(msg`Staging`),
    }),
    tab: field
      .enum(['overview', 'activity'], 'overview', { history: 'push' })
      .labels({ overview: label(msg`Overview`), activity: label(msg`Activity`) }),
  },
  widgets: {
    requests: { range: globals.field.range },
    errors: { range: globals.field.range },
  },
})

const ACCENT = { light: BASALT.brand, dark: BASALT.brand }

const NOW = Date.UTC(2026, 10, 12, 12, 0)

type Day = { day: Date; requests: number; errors: number }

const DAYS: Day[] = Array.from({ length: 30 }, (_, i) => ({
  day: new Date(Date.UTC(2026, 9, 14 + i)),
  requests: 400 + Math.round(Math.sin(i / 3) * 120) + i * 8,
  errors: 12 + Math.round(Math.cos(i / 4) * 5),
}))

const PROJECTS = [
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { label: 'checkout', value: 2400, secondary: '34%' },
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { label: 'search', value: 1900, secondary: '27%' },
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { label: 'billing', value: 1200, secondary: '17%' },
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { label: 'auth', value: 900, secondary: '13%' },
]

const EVENTS = [
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { id: 'e1', at: NOW - 3_600_000, actor: 'Ada', title: 'merged pull request 412' },
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { id: 'e2', at: NOW - 9_000_000, actor: 'Lin', title: 'opened pull request 98', chips: ['ci'] },
  // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
  { id: 'e3', at: NOW - 40_000_000, title: 'deploy to production finished' },
]

type Overview = { days: readonly Day[]; projects: typeof PROJECTS; events: typeof EVENTS }

const OVERVIEW: Overview = { days: DAYS, projects: PROJECTS, events: EVENTS }
const NO_OVERVIEW: Overview = { days: [], projects: [], events: [] }

/** A frame's phase and its empty state: the stat frames count the range's requests, so no traffic is empty. */
type Frame = { phase: QueryStateLike; empty: Empty }

/** The query answers an object, so the stat frames say what empty means for it. */
const noTrafficOf = (t: Translate): Empty => ({
  cause: t(msg`No traffic in this range yet.`),
  when: (data) => (data as Overview).days.length === 0,
})

// #region stat-group
const health = ({ phase, empty }: Frame, t: Translate) => (
  <StatGroup variant="strip" label={t(msg`Service health`)}>
    <StatCell
      phase={phase}
      empty={empty}
      title={t(msg`Uptime`)}
      subtitle={t(msg`30 days`)}
      value="99.98"
      unit="%"
      status={{ tone: 'good', label: t(msg`Above the 99.9 % target`) }}
    />
    <StatCell
      phase={phase}
      empty={empty}
      title={t(msg`p95`)}
      value={182}
      unit="ms"
      delta={{ value: '-4%', polarity: 'up-bad', label: t(msg`vs prior 7 days`) }}
    />
    <StatCell
      phase={phase}
      empty={empty}
      title={t(msg`Open incidents`)}
      value={0}
      status={{ tone: 'good', label: t(msg`None open`) }}
    />
  </StatGroup>
)
// #endregion

// #region stat-card
// A StatCard reads `empty` as given (no `when`), so it takes the settled answer.
const requests = ({ phase }: Frame, empty: Empty | null, t: Translate) => (
  <StatCard
    phase={phase}
    empty={empty}
    title={t(msg`Requests`)}
    subtitle={t(msg`follows the page range`)}
    value={12840}
    unit="req"
    controls={filterSlot([spec(overview.widget.requests.range, t(msg`Range`))])}
  />
)
const errors = ({ phase }: Frame, empty: Empty | null, t: Translate) => (
  <StatCard
    phase={phase}
    empty={empty}
    title={t(msg`Errors`)}
    subtitle={t(msg`own range`)}
    value={212}
    delta={{ value: '+3%', polarity: 'up-bad' }}
    controls={filterSlot([spec(overview.widget.errors.range, t(msg`Range`))])}
  />
)
// #endregion

// #region chart-card
const trend = ({ phase }: Frame, days: readonly Day[] | undefined, t: Translate) => {
  const perDay =
    days === undefined || days.length === 0
      ? 0
      : Math.round(days.reduce((sum, d) => sum + d.requests, 0) / days.length)
  return (
    <ChartCard
      phase={phase}
      empty={days?.length === 0 ? { cause: t(msg`No requests served in the last 30 days.`) } : null}
      title={t(msg`Requests`)}
      subtitle={t(msg`per day, last 30 days`)}
      info={t(msg`Requests served per day.`)}
      figure={
        days === undefined || days.length === 0 ? undefined : { value: t(msg`${perDay} / day`) }
      }
      chart={() =>
        days === undefined ? null : (
          <Lines
            label={t(msg`Requests per day, 30 days`)}
            data={days}
            x={{ value: (d) => d.day }}
            series={[
              {
                mark: 'line',
                key: 'requests',
                label: t(msg`Requests`),
                color: ACCENT,
                y: (d) => d.requests,
              },
            ]}
          />
        )
      }
    />
  )
}
// #endregion

// #region bar-list
const projects = ({ phase }: Frame, items: Overview['projects'] | undefined, t: Translate) => (
  <BarList
    title={t(msg`Top projects`)}
    phase={phase}
    empty={items?.length === 0 ? { cause: t(msg`No project served a request yet.`) } : null}
    items={items ?? []}
  />
)
// #endregion

// #region data-panel
const activity = ({ phase }: Frame, items: Overview['events'] | undefined, t: Translate) => (
  <EventList
    title={t(msg`Activity`)}
    now={NOW}
    phase={phase}
    empty={items?.length === 0 ? { cause: t(msg`Nothing happened in the last 7 days.`) } : null}
    items={items ?? []}
  />
)
// #endregion

// #region filter-set
const filtersOf = (t: Translate) => (
  <FilterSet
    specs={[
      spec(overview.field.region, t(msg`Region`)),
      spec(overview.field.env, t(msg`Environment`)),
    ]}
  />
)
// #endregion

// #region view-tabs
const tabsOf = (t: Translate): NonNullable<ComponentProps<typeof PageBar>['tabs']> => ({
  kind: 'controls-slot',
  count: 1,
  render: () => <ViewTabs state={overview.field.tab} label={t(msg`Overview view`)} />,
})
// #endregion

function OverviewRoute(): ReactElement {
  const { t } = useLingui()
  const [tab] = useControl(overview.field.tab)
  const query = useFixture(['overview'], OVERVIEW, NO_OVERVIEW)
  const empty = noTrafficOf(t)
  const frame: Frame = { phase: query, empty }
  const noTraffic = query.data?.days.length === 0 ? empty : null
  return (
    <Page area="overview">
      <PageBar tabs={tabsOf(t)} controls={filterSlot([spec(globals.field.range, t`Range`)])} />
      <div data-testid="ov-filters">{filtersOf(t)}</div>
      {tab === 'overview' ? (
        <>
          {health(frame, t)}
          <CardGrid min="regular">
            <div data-testid="ov-bound">{requests(frame, noTraffic, t)}</div>
            <div data-testid="ov-override">{errors(frame, noTraffic, t)}</div>
          </CardGrid>
          {trend(frame, query.data?.days, t)}
        </>
      ) : null}
      <CardGrid min="regular">
        {projects(frame, query.data?.projects, t)}
        {activity(frame, query.data?.events, t)}
      </CardGrid>
    </Page>
  )
}

export const Route = createFileRoute('/overview')({
  staticData: { title: label(msg`Overview`) },
  validateSearch: overview.validateSearch,
  search: { middlewares: overview.middlewares },
  component: OverviewRoute,
})
