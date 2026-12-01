/**
 * Who: the on-call lead of a platform team, at the start of a shift.
 * Question: which service objectives have spent their error budget, and which run out next?
 * Figures: each SLO's budget left over its window, ranked; the median against the window before; the newly exhausted.
 */
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useControl, useFormat } from 'basalt-ui'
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
import { readSlos, SLO_AS_OF, SLO_NOW, SLO_TEAMS } from '../../../demo/reach-slo'
import type { SloReading, SloService, SloState } from '../../../demo/reach-slo'
import { slosQuery } from '../../../queries/reach-slo'

// Who: the on-call lead of a clinic-booking platform, at the start of a shift.
// Question: which SLOs have spent their error budget, and how far past it is the worst?
// Figures: budget left per SLO ranked worst first, the median against the window before, the newly exhausted.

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
  .labels({ all: 'All teams', ...SLO_TEAMS })

const store = defineControls({
  id: 'reach-slo',
  scope: 'page',
  fields: {
    state: field
      .enum(['all', 'exhausted', 'risk', 'healthy'], 'all')
      .labels({ all: 'All', exhausted: 'Exhausted', risk: 'At risk', healthy: 'Healthy' }),
    open: field.string(''),
  },
  widgets: {
    search: {
      q: field.string(''),
      team: TEAM_FIELD,
    },
    measure: {
      objective: field
        .enum(['own', '99', '99.5', '99.9'], 'own')
        .labels({ own: 'Own objective', '99': 'At 99%', '99.5': 'At 99.5%', '99.9': 'At 99.9%' }),
      window: field
        .enum(['own', '7d', '28d', '30d'], 'own')
        .labels({ own: 'Own', '7d': '7D', '28d': '28D', '30d': '30D' }),
    },
  },
})

const STATE_LABEL = {
  exhausted: 'Exhausted',
  risk: 'At risk',
  healthy: 'Healthy',
} as const satisfies Record<SloState, string>

const s = col<SloReading>()

const COLUMNS = [
  s.entity('name', {
    header: 'SLO',
    icon: (r) => ICONS[r.kind],
    sub: (r) => `${(r.objective * 100).toString()}%`,
    priority: 1,
  }),
  s.delta('leftPct', {
    header: 'Budget left',
    polarity: 'up-good',
    unit: '%',
    priority: 1,
    card: 'value',
  }),
  s.spark('history', {
    header: '90 days',
    info: 'Budget left at the SLO’s own objective, one reading every 3 days.',
    points: (r) => r.history.map((value, k) => ({ value: value * 100, label: `day ${k * 3 + 3}` })),
    format: (v) => `${v.toFixed(0)}%`,
    threshold: { value: 0, label: 'Spent', breach: 'below', tone: 'bad' },
    sentence: (r) => `${r.name}, budget left over the last 90 days`,
    priority: 3,
  }),
  s.countdown('runsOut', { header: 'Runs out', warn: 7, priority: 2 }),
  s.status('alert', {
    header: 'Alert',
    options: ['quiet', 'ticket', 'paging'],
    labels: { quiet: 'Quiet', ticket: 'Ticket', paging: 'Paging' },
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
function lollipop(percent: (v: number) => string): Series<SloReading>[] {
  return [
    {
      mark: 'custom',
      key: 'stems',
      label: 'Stems',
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
      label: 'Budget left',
      color: COLOR.healthy,
      legend: false,
      y: (r) => r.left,
      format: percent,
      paint: (r) =>
        r.state === 'healthy'
          ? undefined
          : { tone: r.state === 'risk' ? 'warn' : 'bad', label: STATE_LABEL[r.state] },
    },
  ]
}

function ReliabilityIndex(): ReactElement {
  const query = shotState(useQuery(slosQuery))
  const f = useFormat()
  const [q] = useControl(store.widget.search.q)
  const [objective] = useControl(store.widget.measure.objective)
  const [window] = useControl(store.widget.measure.window)
  const [team] = useControl(store.widget.search.team)
  const [state] = useControl(store.field.state)
  const [, setOpen] = useControl(store.field.open)
  const toolbar = filterSlot([
    spec(store.widget.search.q, 'Search SLOs', { as: 'search' }),
    spec(store.widget.measure.objective, 'Measure at'),
    spec(store.widget.measure.window, 'Window', { as: 'segmented' }),
    spec(store.widget.search.team, 'Team'),
  ])
  const overrides = store.useOverrides()
  const reset = (): void => {
    overrides.clearAll()
    store.field.state.clear()
  }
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
    announce: (r) => `${r.name}: ${percent(r.left)} budget left, ${STATE_LABEL[r.state]}`,
  })
  const empty: Empty | null =
    query.data !== undefined && query.data.length === 0
      ? { cause: 'No SLOs are defined yet. Create the first with New SLO.' }
      : rows !== undefined && rows.length === 0
        ? { cause: 'No SLO matches this search, team and tab.', filtered: { reset } }
        : null

  const table = useDataTable({
    id: 'reach-slo-index',
    label: 'SLOs',
    columns: COLUMNS,
    data: rows,
    phase: query,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    bodyRows: 18,
    now: SLO_NOW.getTime(),
    empty,
    rowState: (r) => (r.muted ? 'muted' : undefined),
    detailState: store.field.open,
    detailTitle: (r) => r.name,
    detail: (r) => (
      <Facts
        rows={[
          { label: 'Budget left', value: percent(r.left) },
          { label: 'Objective', value: `${target(r.objective)} over ${r.days} days` },
          {
            label: 'Attainment',
            value: f.percent(1 - r.bad[r.days], { maximumFractionDigits: 3 }),
          },
          {
            label: 'Allowance',
            value: f.duration((1 - r.objective) * r.days * 86_400_000, 'words'),
          },
          { label: 'Service', value: r.service },
          { label: 'Team', value: SLO_TEAMS[r.team] },
        ]}
      />
    ),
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

  const legend: LegendEntry[] = [
    {
      key: 'healthy',
      label: 'Healthy',
      color: LEGEND_COLOR.healthy,
      swatch: 'dot',
      value: count('healthy'),
    },
    {
      key: 'risk',
      label: 'At risk',
      color: LEGEND_COLOR.risk,
      swatch: 'dot',
      value: count('risk'),
    },
    {
      key: 'exhausted',
      label: 'Exhausted',
      color: LEGEND_COLOR.exhausted,
      swatch: 'dot',
      value: count('exhausted'),
    },
    ...(offScale > 0
      ? [
          {
            key: 'off',
            label: 'Past −100%',
            color: LEGEND_COLOR.exhausted,
            swatch: 'ring' as const,
            value: offScale,
          },
        ]
      : []),
  ]

  const copyCsv = (): void => {
    const lines = (rows ?? []).map((r) => [r.name, r.service, r.leftPct, r.alert].join(','))
    void navigator.clipboard?.writeText(['SLO,Service,Budget left %,Alert', ...lines].join('\n'))
  }

  return (
    <DataPanel
      title="Reliability index"
      subtitle={paging === undefined ? '' : `${paging} paging`}
      phase={query}
      actions={[
        { id: 'new-slo', label: 'New SLO', icon: Plus, primary: true, run: () => undefined },
      ]}
      menu={[
        { id: 'copy-csv', label: 'Copy as CSV', run: copyCsv },
        { id: 'mute-all', label: 'Mute all alerts', run: () => undefined },
      ]}
      tabs={frameTabs(
        spec(store.field.state, 'SLO state', {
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
          label: 'Median budget left',
          value: median === null ? null : percent(median),
          delta:
            shift === null
              ? undefined
              : { value: `${shift > 0 ? '+' : ''}${shift} pts`, polarity: 'up-good' },
          sub: shift === null ? '' : 'against the window before',
        },
        {
          label: 'Newly exhausted',
          value: ready ? newly.length : null,
          unit: 'SLOs',
          sub: ready
            ? newly.length === 0
              ? 'none since the window before'
              : newly.map((r) => r.name).join(', ')
            : '',
        },
      ]}
      toolbar={toolbar}
      bodySize={{ rows: 11 }}
      body={() => <DataTable table={table} focus={focus} height="fill" />}
      pane={{
        title: 'Budget index',
        subtitle: 'Worst first',
        action: {
          id: 'details',
          label: 'Details',
          icon: PanelRight,
          run: () => setOpen(focus.datum?.id ?? rows?.[0]?.id ?? ''),
        },
        legend,
        chart: (box) => (
          <CartesianChart
            label="Error budget left per SLO, worst first, each dot in its state"
            data={focus.items}
            x={{ value: (r) => r.id, ticks: [] }}
            y={{
              format: (v) => f.percent(v, { signDisplay: 'exceptZero' }),
              domain: [-1.2, 1],
              ticks: [-1, 0, 1],
            }}
            refLines={[{ value: 0, color: COLOR.stem, label: 'Spent below', labelAt: 'end-below' }]}
            series={lollipop(percent)}
            tooltip={{
              formatHeader: (r) => r.name,
              rows: (r) => [
                { label: 'Objective', value: `${target(r.objective)} over ${r.days} days` },
                { label: 'State', value: STATE_LABEL[r.state] },
              ],
            }}
            focus={focus}
            height={box.height}
          />
        ),
      }}
      footer={{
        line: ready ? [`Showing ${rows.length} of ${read.length} SLOs`, `${muted ?? 0} muted`] : '',
        end: { label: 'Evaluated', value: ready ? f.relative(SLO_AS_OF, SLO_NOW) : '', mono: true },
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
  staticData: { title: 'Reliability index' },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: SloRoute,
})
