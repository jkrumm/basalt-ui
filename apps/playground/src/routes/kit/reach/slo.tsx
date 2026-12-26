// Who: the on-call lead of a clinic-booking platform, at the start of a shift.
// Question: which SLOs have spent their error budget, and how far past it is the worst?
// Figures: budget left per SLO ranked worst first, the median against the window before, the newly exhausted.
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import type { MessageDescriptor } from '@lingui/core'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { createFormat, useControl, useFormat } from 'basalt-ui'
import { DataPanel, frameTabs } from 'basalt-ui/cards'
import type { Empty, LegendEntry } from 'basalt-ui/cards'
import { CartesianChart, link, useChartFocus } from 'basalt-ui/charts'
import type { Series } from 'basalt-ui/charts'
import { filterSlot, spec } from 'basalt-ui/controls'
import { shotState } from 'basalt-ui/data'
import { Facts, Page, PageBar } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import { BASALT } from 'basalt-ui/tokens'
import {
  Activity,
  Bell,
  Calendar,
  CreditCard,
  Database,
  FileText,
  Globe,
  Layers,
  Lock,
  Mail,
  PanelRight,
  Plus,
  Receipt,
  Scale,
  Search,
  Shield,
  Video,
  Wallet,
  Webhook,
} from 'lucide-react'
import type { ReactElement } from 'react'
import tokens from '../../../basalt.tokens'
import { label } from '../../../demo/i18n'
import { readSlos, SLO_AS_OF, SLO_NOW, SLO_TEAMS } from '../../../demo/reach-slo'
import type { SloReading, SloService, SloState } from '../../../demo/reach-slo'
import { slosQuery } from '../../../queries/reach-slo'
import { unwired } from '../../../demo/unwired'

const COLOR = tokens.series.reachSlo

const ICONS = {
  database: Database,
  bell: Bell,
  layers: Layers,
  receipt: Receipt,
  shield: Shield,
  calendar: Calendar,
  wallet: Wallet,
  video: Video,
  webhook: Webhook,
  globe: Globe,
  card: CreditCard,
  file: FileText,
  lock: Lock,
  search: Search,
  scale: Scale,
  mail: Mail,
  activity: Activity,
} as const satisfies Record<SloService, unknown>

const TEAM_FIELD = field
  .enum(['all', 'platform', 'payments', 'growth', 'data', 'sre'], 'all')
  .labels({
    all: label(msg`All teams`),
    platform: label(SLO_TEAMS.platform),
    payments: label(SLO_TEAMS.payments),
    growth: label(SLO_TEAMS.growth),
    data: label(SLO_TEAMS.data),
    sre: label(SLO_TEAMS.sre),
  })

const store = defineControls({
  id: 'reach-slo',
  scope: 'page',
  fields: {
    state: field.enum(['all', 'exhausted', 'risk', 'healthy'], 'all').labels({
      all: label(msg`All`),
      exhausted: label(msg`Exhausted`),
      risk: label(msg`At risk`),
      healthy: label(msg`Healthy`),
    }),
    open: field.string(''),
  },
  widgets: {
    toolbar: {
      q: field.string(''),
      objective: field.enum(['own', '99', '99.5', '99.9'], 'own').labels({
        own: label(msg`Own objective`),
        '99': label(msg`At 99%`),
        '99.5': label(msg`At 99.5%`),
        '99.9': label(msg`At 99.9%`),
      }),
      window: field.enum(['own', '7d', '28d', '30d'], 'own').labels({
        own: label(msg`Own`),
        '7d': label(msg`7D`),
        '28d': label(msg`28D`),
        '30d': label(msg`30D`),
      }),
      team: TEAM_FIELD,
    },
  },
})

const STATE_LABEL = {
  exhausted: msg`Exhausted`,
  risk: msg`At risk`,
  healthy: msg`Healthy`,
} as const satisfies Record<SloState, MessageDescriptor>

/** A state as a readout names it, mid-line: lowercase. */
const STATE_PHRASE: Readonly<Record<SloState, MessageDescriptor>> = {
  exhausted: msg`exhausted`,
  risk: msg`at risk`,
  healthy: msg`healthy`,
}

type Translate = ReturnType<typeof useLingui>['t']

const s = col<SloReading>()
const format = createFormat()

/** The index's columns, in the reader's language. */
const columnsOf = (t: Translate) => [
  s.entity('name', {
    header: label(msg`SLO`),
    icon: (r) => ICONS[r.kind],
    sub: (r) => `${(r.objective * 100).toString()}%`,
    priority: 1,
  }),
  s.delta('leftPct', {
    header: label(msg`Budget left`),
    polarity: 'up-good',
    unit: '%',
    priority: 1,
    card: 'value',
  }),
  s.spark('history', {
    header: label(msg`90 days`),
    info: label(msg`Budget left at the SLO’s own objective, one reading every 3 days.`),
    points: (r) =>
      r.history.map((value, k) => {
        const day = k * 3 + 3
        return { value: value * 100, label: t(msg`day ${day}`) }
      }),
    format: (v) => `${format.number(v, { digits: 0 })}%`,
    threshold: { value: 0, label: t(msg`Spent`), breach: 'below', tone: 'bad' },
    sentence: (r) => {
      const name = r.name
      return t(msg`${name}, budget left over the last 90 days`)
    },
    priority: 3,
  }),
  s.countdown('runsOut', {
    header: label(msg`Runs out`),
    warn: 7,
    label: (_days, r) => (r.state === 'exhausted' ? t(msg`Spent`) : undefined),
    priority: 2,
  }),
  s.status('alert', {
    header: label(msg`Alert`),
    options: ['quiet', 'ticket', 'paging'],
    labels: { quiet: t(msg`Quiet`), ticket: t(msg`Ticket`), paging: t(msg`Paging`) },
    tone: (v) => (v === 'paging' ? 'bad' : v === 'ticket' ? 'warn' : 'neutral'),
    priority: 2,
  }),
]

const LEGEND_COLOR = {
  healthy: COLOR.healthy,
  risk: { light: BASALT.warn, dark: BASALT.warn },
  exhausted: { light: BASALT.bad, dark: BASALT.bad },
} as const

/** Stems from the zero rule to each dot, then the dots in their state: the common one quiet, the two that need a hand in their tone. */
function lollipop(percent: (v: number) => string, t: Translate): Series<SloReading>[] {
  return [
    {
      mark: 'custom',
      key: 'stems',
      label: t(msg`Stems`),
      color: COLOR.stem,
      swatch: 'line',
      legend: false,
      tooltip: false,
      y: (r) => r.left,
      draw: ({ rows, ink }) => [
        link(rows, {
          x1: (r) => r.id,
          x2: (r) => r.id,
          y1: () => 0,
          y2: (r) => Math.max(-1, r.left),
          stroke: (r) => ink(r),
        }),
      ],
    },
    {
      mark: 'dot',
      key: 'left',
      label: t(msg`Budget left`),
      color: COLOR.healthy,
      legend: false,
      y: (r) => r.left,
      format: percent,
      paint: (r) =>
        r.state === 'healthy'
          ? undefined
          : { tone: r.state === 'risk' ? 'warn' : 'bad', label: t(STATE_LABEL[r.state]) },
    },
  ]
}

function ReliabilityIndex(): ReactElement {
  const { t } = useLingui()
  const query = shotState(useQuery(slosQuery))
  const f = useFormat()
  const { q: search, objective: measure, window: span, team: group } = store.widget.toolbar
  const [q] = useControl(search)
  const [objective] = useControl(measure)
  const [window] = useControl(span)
  const [team] = useControl(group)
  const [state] = useControl(store.field.state)
  const [, setOpen] = useControl(store.field.open)
  const toolbar = filterSlot([
    spec(search, t`Search SLOs`, { as: 'search' }),
    spec(measure, t`Measure at`),
    spec(span, t`Window`, { as: 'segmented' }),
    spec(group, t`Team`),
  ])
  const reset = store.useReset({ only: [search, measure, span, group, store.field.state] })
  const percent = (v: number): string =>
    f.percent(v, { signDisplay: 'exceptZero', maximumFractionDigits: 0 })
  const target = (v: number): string => f.percent(v, { maximumFractionDigits: 2 })

  const needle = q.trim().toLowerCase()
  const read = query.data === undefined ? undefined : readSlos(query.data, objective, window)
  const scoped = read?.filter(
    (r) =>
      (team === 'all' || r.team === team) &&
      (needle === '' || r.name.toLowerCase().includes(needle) || r.service.includes(needle)),
  )
  const rows = scoped?.filter((r) => state === 'all' || r.state === state)
  const count = (key: SloState): number => scoped?.filter((r) => r.state === key).length ?? 0

  const focus = useChartFocus(rows, {
    announce: (r) => {
      const name = r.name
      const left = percent(r.left)
      const state = t(STATE_LABEL[r.state])
      return t`${name}: ${left} budget left, ${state}`
    },
  })
  const empty: Empty | null =
    query.data !== undefined && query.data.length === 0
      ? { cause: t`No SLOs are defined yet. Create the first with New SLO.` }
      : rows !== undefined && rows.length === 0
        ? { cause: t`No SLO matches this search, team and tab.`, filtered: { reset } }
        : null

  const table = useDataTable({
    id: 'reach-slo-index',
    label: t`SLOs`,
    columns: columnsOf(t),
    data: rows,
    phase: query,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    bodyRows: 18,
    now: SLO_NOW.getTime(),
    rowState: (r) => (r.muted ? 'muted' : undefined),
    detailState: store.field.open,
    detailTitle: (r) => r.name,
    detail: (r) => {
      const objective = target(r.objective)
      const days = r.days
      const attainment = f.percent(1 - r.bad[r.days], { maximumFractionDigits: 3 })
      const allowance = f.duration((1 - r.objective) * r.days * 86_400_000, 'words')
      return (
        <Facts
          rows={[
            { label: t`Budget left`, value: percent(r.left) },
            { label: t`Objective`, value: t`${objective} over ${days} days` },
            { label: t`Attainment`, value: attainment },
            { label: t`Allowance`, value: allowance },
            { label: t`Service`, value: r.service },
            { label: t`Team`, value: t(SLO_TEAMS[r.team]) },
          ]}
        />
      )
    },
  })

  const ready = rows !== undefined && read !== undefined
  const median = ready ? medianOf(read.map((r) => r.left)) : null
  const medianBefore = ready ? medianOf(read.map((r) => r.leftBefore)) : null
  const shift =
    median !== null && medianBefore !== null
      ? Math.round((median - medianBefore) * 1000) / 10
      : null
  const newly = read?.filter((r) => r.left < 0 && r.leftBefore >= 0) ?? []
  const paging = read?.filter((r) => r.alert === 'paging').length
  const muted = read?.filter((r) => r.muted).length
  const offScale = rows?.filter((r) => r.left < -1).length ?? 0

  const shiftSign = shift !== null && shift > 0 ? '+' : ''
  const shownCount = rows?.length ?? 0
  const readCount = read?.length ?? 0
  const mutedCount = muted ?? 0
  const legend: LegendEntry[] = [
    {
      key: 'healthy',
      label: t`Healthy`,
      color: LEGEND_COLOR.healthy,
      swatch: 'dot',
      value: count('healthy'),
    },
    {
      key: 'risk',
      label: t`At risk`,
      color: LEGEND_COLOR.risk,
      swatch: 'dot',
      value: count('risk'),
    },
    {
      key: 'exhausted',
      label: t`Exhausted`,
      color: LEGEND_COLOR.exhausted,
      swatch: 'dot',
      value: count('exhausted'),
    },
    ...(offScale > 0
      ? [
          {
            key: 'off',
            label: t`Past −100%`,
            color: LEGEND_COLOR.exhausted,
            swatch: 'ring' as const,
            value: offScale,
          },
        ]
      : []),
  ]

  const copyCsv = (): void => {
    const lines = (rows ?? []).map((r) => [r.name, r.service, r.leftPct, r.alert].join(','))
    void navigator.clipboard?.writeText([t`SLO,Service,Budget left %,Alert`, ...lines].join('\n'))
  }

  return (
    <DataPanel
      title={t`Reliability index`}
      subtitle={paging === undefined ? '' : t`${paging} paging`}
      phase={query}
      empty={empty}
      actions={[{ id: 'new-slo', label: t`New SLO`, icon: Plus, primary: true, run: unwired }]}
      menu={[
        { id: 'copy-csv', label: t`Copy as CSV`, run: copyCsv },
        { id: 'mute-all', label: t`Mute all alerts`, run: unwired },
      ]}
      tabs={frameTabs(
        spec(store.field.state, t`SLO state`, {
          facets: [
            { value: 'all', count: scoped?.length ?? 0 },
            { value: 'exhausted', count: count('exhausted') },
            { value: 'risk', count: count('risk') },
            { value: 'healthy', count: count('healthy') },
          ],
        }),
      )}
      strip={[
        {
          label: t`Median budget left`,
          value: median === null ? null : percent(median),
          delta:
            shift === null
              ? undefined
              : { value: t`${shiftSign}${shift} pts`, polarity: 'up-good' },
          sub: shift === null ? '' : t`against the window before`,
        },
        {
          label: t`Newly exhausted`,
          value: ready ? newly.length : null,
          unit: t`SLOs`,
          sub: ready
            ? newly.length === 0
              ? t`none since the window before`
              : newly.map((r) => r.name).join(', ')
            : '',
        },
      ]}
      toolbar={toolbar}
      bodySize={{ rows: 11 }}
      body={() => <DataTable table={table} focus={focus} height="fill" />}
      pane={{
        title: t`Budget index`,
        subtitle: t`Worst first`,
        readout: focus.readout('', (r) => {
          const name = r.name
          const left = percent(r.left)
          const state = t(STATE_PHRASE[r.state])
          return t`${name}: ${left} left, ${state}`
        }),
        action: {
          id: 'details',
          label: t`Details`,
          icon: PanelRight,
          run: () => setOpen(focus.datum?.id ?? rows?.[0]?.id ?? ''),
        },
        legend,
        chart: (box) => (
          <CartesianChart
            label={t`Error budget left per SLO, worst first, each dot in its state`}
            data={focus.items}
            x={{ value: (r) => r.id, ticks: [] }}
            y={{
              format: (v) => f.percent(v, { signDisplay: 'exceptZero' }),
              domain: [-1.2, 1],
              ticks: [-1, 0, 1],
            }}
            refLines={[
              { value: 0, color: COLOR.stem, label: t`Spent below`, labelAt: 'end-below' },
            ]}
            series={lollipop(percent, t)}
            tooltip={false}
            focus={focus}
            height={box.height}
          />
        ),
      }}
      footer={{
        line: ready ? [t`Showing ${shownCount} of ${readCount} SLOs`, t`${mutedCount} muted`] : '',
        end: {
          label: t`Evaluated`,
          value: ready ? f.relative(SLO_AS_OF, SLO_NOW) : '',
          mono: true,
        },
      }}
    />
  )
}

function medianOf(values: readonly number[]): number | null {
  const sorted = values.toSorted((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const at = (i: number): number => sorted[i] ?? 0
  if (sorted.length === 0) return null
  return sorted.length % 2 === 1 ? at(mid) : (at(mid - 1) + at(mid)) / 2
}

function SloRoute(): ReactElement {
  return (
    <Page area="reach-slo">
      <PageBar />
      <ReliabilityIndex />
    </Page>
  )
}

export const Route = createFileRoute('/kit/reach/slo')({
  staticData: { title: label(msg`Reliability index`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: SloRoute,
})
