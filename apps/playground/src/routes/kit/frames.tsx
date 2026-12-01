import { useControl } from 'basalt-ui'
import { createFileRoute } from '@tanstack/react-router'
import { CardFigure, CardFooter, CardStrip, CardTabs, DataPanel, frameTabs } from 'basalt-ui/cards'
import type { LegendEntry, Phase, StripStat } from 'basalt-ui/cards'
import { CartesianChart, ChartCard, useChartFocus } from 'basalt-ui/charts'
import { filterSlot, spec } from 'basalt-ui/controls'
import { Page, PageBar } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import { Card, CardBand, CardPhase, Inset } from 'basalt-ui/ui/card'
import { Meter } from 'basalt-ui/ui/meter'
import { Bell, Download, Gauge, Image, PanelRight, Plus, SlidersHorizontal } from 'lucide-react'
import type { ReactElement } from 'react'
import { DEMO_SERIES, SERVED_SERIES } from '../../demo/series'
import { useFormat } from 'basalt-ui'

/**
 * The frame anatomy, rebuilt from public exports: three reference frames and one built by hand from
 * the card kit, with every region (head with
 * badge, actions and controls; counted tabs; a stat strip; the toolbar; the body beside a chart pane;
 * a footer with a status line or facts). `phase` switches every frame through its loading, empty and
 * error frames, so their geometry can be compared.
 */

const store = defineControls({
  id: 'kit-frames',
  scope: 'page',
  fields: {
    phase: field
      .enum(['ready', 'loading', 'empty', 'error'], 'ready')
      .labels({ ready: 'Ready', loading: 'Loading', empty: 'Empty', error: 'Error' }),
    status: field
      .enum(['all', 'exhausted', 'risk', 'healthy'], 'all')
      .labels({ all: 'All', exhausted: 'Exhausted', risk: 'At risk', healthy: 'Healthy' }),
    region: field.enum(['all', 'eu', 'us'], 'all').labels({ all: 'All', eu: 'EU', us: 'US' }),
    bid: field.boolean(true),
    alertLine: field.boolean(true),
  },
  widgets: {
    slos: {
      q: field.string(''),
      window: field
        .enum(['own', '7d', '28d', '30d'], 'own')
        .labels({ own: 'Own', '7d': '7D', '28d': '28D', '30d': '30D' }),
    },
    sloTeam: {
      team: field
        .enum(['all', 'payments', 'platform'], 'all')
        .labels({ all: 'All teams', payments: 'Payments', platform: 'Platform' }),
    },
    campaigns: {
      q: field.string(''),
      status: field
        .enum(['any', 'live', 'limited'], 'any')
        .labels({ any: 'Any status', live: 'Live', limited: 'Limited' }),
    },
    floor: {
      range: field
        .enum(['7d', '30d', '90d', '1y'], '90d')
        .labels({ '7d': '7D', '30d': '30D', '90d': '90D', '1y': '1Y' }),
    },
  },
})

/** The page's phase as each frame takes it, with an empty state and a retry where it applies. */
function framePhase(phase: 'ready' | 'loading' | 'empty' | 'error'): {
  phase: Phase
  empty: { cause: string } | null
} {
  if (phase === 'error') return { phase: { tag: 'error', retry: () => undefined }, empty: null }
  if (phase === 'empty') return { phase: 'ready', empty: { cause: 'Nothing in this range yet.' } }
  return { phase, empty: null }
}

// ── Reference 11: reliability index ────────────────────────────────────────────────────────────

type Slo = {
  id: string
  name: string
  service: string
  target: string
  window: string
  budget: number
  runsOut: string
  alert: 'quiet' | 'paging'
  status: 'exhausted' | 'risk' | 'healthy'
  order: number
}

const SLO_NAMES = [
  ['Ledger write success', 'ledger-worker', '99.99%', '30d'],
  ['SMS provider availability', 'notifications', '99.5%', '28d'],
  ['Index freshness', 'search-indexer', '99%', '7d'],
  ['Payout batch on time', 'payouts-scheduler', '99.5%', '30d'],
  ['Fraud score latency', 'fraud-scorer', '99.9%', '28d'],
  ['Ledger posting freshness', 'ledger-worker', '99.5%', '28d'],
  ['Payout API availability', 'payouts-scheduler', '99.9%', '28d'],
  ['Charge API latency', 'payments-api', '99%', '28d'],
  ['Webhook delivery success', 'webhook-dispatcher', '99.9%', '28d'],
  ['Checkout availability', 'checkout-web', '99.95%', '30d'],
  ['Refund processing time', 'refunds-worker', '99%', '7d'],
  ['Card auth latency', 'payments-api', '99.9%', '28d'],
  ['Statement export success', 'statements', '99.5%', '30d'],
  ['Login availability', 'auth-gateway', '99.99%', '30d'],
  ['Search latency', 'search-api', '99%', '7d'],
  ['Payout reconciliation', 'payouts-recon', '99.5%', '28d'],
  ['Email delivery success', 'notifications', '99%', '28d'],
  ['Dispute intake', 'disputes', '99.5%', '30d'],
] as const

const BUDGETS = [
  -82.3, -56.7, -36.9, -16.5, -8.9, 8.0, 17.5, 20.6, 36.4, 48.2, 52.1, 57.9, 63.0, 66.4, 71.8, 79.5,
  86.1, 90.2,
]

const SLOS: Slo[] = SLO_NAMES.map(([name, service, target, window], i) => {
  const budget = BUDGETS[i] ?? 0
  const status = budget < 0 ? 'exhausted' : budget < 25 ? 'risk' : 'healthy'
  return {
    id: `slo-${i}`,
    name,
    service,
    target,
    window,
    budget,
    runsOut: budget < 0 ? 'Spent' : `${Math.round(budget / 1.5)} days`,
    alert: i === 8 ? 'paging' : 'quiet',
    status,
    order: i,
  }
})

const SLO_COLOR = {
  healthy: DEMO_SERIES.signups,
  risk: DEMO_SERIES.revenue,
  exhausted: DEMO_SERIES.churn,
} as const

const countOf = (status: Slo['status']): number => SLOS.filter((s) => s.status === status).length

const sloLegend: LegendEntry[] = [
  {
    key: 'healthy',
    label: 'Healthy',
    color: SLO_COLOR.healthy,
    swatch: 'dot',
    value: countOf('healthy'),
  },
  { key: 'risk', label: 'At risk', color: SLO_COLOR.risk, swatch: 'dot', value: countOf('risk') },
  {
    key: 'exhausted',
    label: 'Exhausted',
    color: SLO_COLOR.exhausted,
    swatch: 'dot',
    value: countOf('exhausted'),
  },
]

const s = col<Slo>()

function Reliability({ phase }: { phase: 'ready' | 'loading' | 'empty' | 'error' }): ReactElement {
  const [status] = useControl(store.field.status)
  const rows = status === 'all' ? SLOS : SLOS.filter((slo) => slo.status === status)
  const focus = useChartFocus(rows, {
    announce: (slo) => `${slo.name}: ${slo.budget}% budget left`,
  })
  const table = useDataTable({
    id: 'kit-frames-slos',
    label: 'SLOs',
    columns: [
      s.entity('name', {
        header: 'SLO',
        sub: (slo) => `${slo.service} · ${slo.target} · ${slo.window}`,
      }),
      s.delta('budget', { header: 'Budget left', polarity: 'up-good', unit: '%' }),
      s.text('runsOut', { header: 'Runs out' }),
      s.status('alert', {
        header: 'Alert',
        options: ['quiet', 'paging'],
        labels: { quiet: 'Quiet', paging: 'Paging' },
        tone: (value) => (value === 'paging' ? 'bad' : 'neutral'),
      }),
    ],
    data: rows,
    getRowId: (slo) => slo.id,
    mode: { kind: 'client' },
  })
  const { phase: framed, empty } = framePhase(phase)
  return (
    <DataPanel
      title="Reliability index"
      subtitle={['18 SLOs', '5 exhausted', '1 paging']}
      actions={[
        { id: 'new-slo', label: 'New SLO', icon: Plus, primary: true, run: () => undefined },
      ]}
      menu={[
        { id: 'thresholds', label: 'Edit thresholds', run: () => undefined },
        { id: 'mute', label: 'Mute an SLO', run: () => undefined },
      ]}
      tabs={frameTabs(
        spec(store.field.status, 'SLO status', {
          facets: [
            { value: 'all', count: SLOS.length },
            { value: 'exhausted', count: countOf('exhausted') },
            { value: 'risk', count: countOf('risk') },
            { value: 'healthy', count: countOf('healthy') },
          ],
        }),
      )}
      toolbar={filterSlot([
        spec(store.widget.slos.q, 'Search', { as: 'search' }),
        spec(store.widget.slos.window, 'Window', { as: 'segmented' }),
        spec(store.widget.sloTeam.team, 'Team'),
      ])}
      phase={framed}
      empty={empty}
      bodySize={{ rows: 10 }}
      body={() => <DataTable table={table} focus={focus} />}
      pane={{
        title: 'Budget index',
        subtitle: ['Budget left per SLO', 'own objective'],
        action: { id: 'details', label: 'Details', icon: PanelRight, run: () => undefined },
        legend: sloLegend,
        chart: (box) => (
          <CartesianChart
            label="Budget left per SLO, lowest first"
            data={rows}
            x={{ value: (slo) => slo.order, ticks: [] }}
            y={{ format: (v) => `${v}%` }}
            series={(['healthy', 'risk', 'exhausted'] as const).map((key) => ({
              mark: 'dot' as const,
              key,
              label: sloLegend.find((e) => e.key === key)?.label ?? key,
              color: SLO_COLOR[key],
              y: (slo: Slo) => (slo.status === key ? slo.budget : null),
              legend: false,
            }))}
            refLines={[{ value: 0, color: SERVED_SERIES.atlasFast }]}
            focus={focus}
            height={box.height}
          />
        ),
      }}
      footer={{
        line: [`Showing ${rows.length} of ${SLOS.length} SLOs`, '2 muted'],
        end: { label: 'Evaluated', value: 'Sep 29, 14:20 UTC' },
      }}
    />
  )
}

// ── Reference 12: campaign performance ─────────────────────────────────────────────────────────

type Campaign = {
  id: string
  name: string
  market: string
  kind: string
  status: 'live' | 'limited'
  spend: number
  conversions: number
  cpa: number
  trend: number[]
  newBuyers: number
}

const CAMPAIGN_NAMES = [
  'Glacier gloves price drop',
  'Ember stove creator cut',
  'Meadow hammock evergreen',
  'Harbor duffel creator cut',
  'Coastline shell creator',
  'Alpine fleece launch',
  'Meadow hammock creator',
  'Glacier gloves brand',
]
const MARKETS = ['BR', 'MX', 'FR', 'BR', 'US', 'BR', 'GB', 'US']
const KINDS = [
  'Prospecting',
  'Prospecting',
  'Retargeting',
  'Prospecting',
  'Retargeting',
  'Prospecting',
  'Winback',
  'Brand search',
]

const CAMPAIGNS: Campaign[] = CAMPAIGN_NAMES.map((name, i) => ({
  id: `c-${i}`,
  name,
  market: MARKETS[i] ?? 'US',
  kind: KINDS[i] ?? 'Prospecting',
  status: i === 2 ? 'limited' : 'live',
  spend: 66100 - i * 4800,
  conversions: 2443 + ((i * 977) % 3100),
  cpa: [-11.3, 36.1, -37.9, 25.8, -6.2, 37.9, 42.9, 17.2][i] ?? 0,
  trend: Array.from({ length: 14 }, (_, d) => 40 + Math.round(Math.sin((d + i) / 2) * 12) + d),
  newBuyers: [0.88, 0.73, 0.15, 0.71, 0.11, 0.87, 0.14, 0.48][i] ?? 0,
}))

const STRIP: [StripStat, StripStat, ...StripStat[]] = [
  { label: 'Spend', value: '$643.6K', sub: '76% of $846K budget' },
  { label: 'Impressions', value: '43.6M', sub: '2.2% CTR' },
  { label: 'Conversions', value: '27.8K', delta: { value: '-6%', polarity: 'up-good' } },
  { label: 'Blended CPA', value: '$23.13', delta: { value: '+3.1%', polarity: 'up-bad' } },
  { label: 'Blended ROAS', value: '5.0', unit: 'x', sub: 'Target 4.3x' },
  { label: 'Below target', value: 21, sub: 'of 30 campaigns' },
]

const k = col<Campaign>()

function Campaigns({ phase }: { phase: 'ready' | 'loading' | 'empty' | 'error' }): ReactElement {
  const table = useDataTable({
    id: 'kit-frames-campaigns',
    label: 'Campaigns',
    columns: [
      k.entity('name', { header: 'Campaign', sub: (c) => `${c.market} · ${c.kind}` }),
      k.status('status', {
        header: 'Status',
        options: ['live', 'limited'],
        labels: { live: 'Live', limited: 'Limited' },
        tone: (value) => (value === 'live' ? 'good' : 'warn'),
      }),
      k.money('spend', { header: 'Spend', currency: 'USD' }),
      k.number('conversions', { header: 'Conversions' }),
      k.delta('cpa', { header: 'CPA change', polarity: 'up-bad', unit: '%' }),
      k.spark('trend', {
        header: 'Trend, 14 days',
        points: (c) => c.trend,
        sentence: (c) => `${c.name}, conversions per day`,
      }),
      k.progress('newBuyers', { header: 'New buyers' }),
    ],
    data: CAMPAIGNS,
    getRowId: (c) => c.id,
    mode: { kind: 'client' },
  })
  const { phase: framed, empty } = framePhase(phase)
  return (
    <DataPanel
      title="Campaign performance"
      subtitle={['30 campaigns', '17 live in view', 'Sep 6 to Oct 5']}
      actions={[
        { id: 'export', label: 'Export', icon: Download, run: () => undefined },
        {
          id: 'new-campaign',
          label: 'New campaign',
          icon: Plus,
          primary: true,
          run: () => undefined,
        },
      ]}
      strip={STRIP}
      toolbar={filterSlot([
        spec(store.widget.campaigns.q, 'Search', { as: 'search' }),
        spec(store.widget.campaigns.status, 'Status'),
      ])}
      phase={framed}
      empty={empty}
      bodySize={{ rows: 9 }}
      body={() => <DataTable table={table} />}
      footer={{ line: ['1 to 8 of 30 campaigns', 'sorted by spend'] }}
    />
  )
}

// ── Reference 17: floor price ──────────────────────────────────────────────────────────────────

type Tick = { t: Date; floor: number; bid: number }

const TICKS: Tick[] = Array.from({ length: 90 }, (_, i) => {
  const floor = 2.45 + Math.sin(i / 9) * 0.16 - (i > 40 && i < 70 ? 0.18 : 0) + (i > 80 ? 0.05 : 0)
  return {
    t: new Date(Date.UTC(2026, 6, 19 + i)),
    floor: Math.round(floor * 1000) / 1000,
    bid: Math.round((floor - 0.07 - Math.abs(Math.sin(i / 2)) * 0.08) * 1000) / 1000,
  }
})

const FLOOR = DEMO_SERIES.sessions
const BID = SERVED_SERIES.atlasFast

function FloorPrice({ phase }: { phase: 'ready' | 'loading' | 'empty' | 'error' }): ReactElement {
  const f = useFormat()
  const [showBid] = useControl(store.field.bid)
  const [alertLine] = useControl(store.field.alertLine)
  const series = [
    { mark: 'line' as const, key: 'floor', label: 'Floor', color: FLOOR, y: (d: Tick) => d.floor },
    ...(showBid
      ? [
          {
            mark: 'line' as const,
            key: 'bid',
            label: 'Top bid',
            color: BID,
            dash: true,
            y: (d: Tick) => d.bid,
          },
        ]
      : []),
  ]
  const { phase: framed, empty } = framePhase(phase)
  return (
    <ChartCard
      icon={Image}
      title="Floor price"
      badge={{ label: 'Alert 2.30 ETH', tone: 'info', icon: Bell }}
      subtitle={['Lumen Keys', '8,888 items']}
      controls={filterSlot([spec(store.widget.floor.range, 'Range', { as: 'segmented' })])}
      actions={[
        { id: 'alert', label: 'Alert', icon: Bell, run: () => undefined },
        {
          kind: 'checks',
          id: 'display',
          label: 'Display',
          icon: SlidersHorizontal,
          items: [
            { label: 'Top bid', handle: store.field.bid },
            { label: 'Alert line', handle: store.field.alertLine },
          ],
        },
      ]}
      menu={[
        { id: 'edit-alert', label: 'Edit alert', run: () => undefined },
        { id: 'copy', label: 'Copy link', run: () => undefined },
      ]}
      expand
      csv={{
        filename: 'floor-price',
        columns: [
          { label: 'Date', values: TICKS.map((d) => d.t) },
          ...series.map((s) => ({ label: `${s.label}, ETH`, values: TICKS.map(s.y) })),
        ],
      }}
      phase={framed}
      empty={empty}
      height="tall"
      figure={{
        label: 'Lowest ask',
        value: '2.418',
        unit: 'ETH',
        delta: { value: '-3.28%', polarity: 'up-good' },
        period: '-0.082 ETH past 90 days',
        facts: ['$7,854.63', 'Top bid 2.355 ETH', '2.61% spread'],
      }}
      chart={(box) => (
        <CartesianChart
          label="Floor price and top bid, 90 days"
          data={TICKS}
          x={{ value: (d) => d.t }}
          y={{ domain: [1.9, 2.8], format: (v) => f.number(v, { digits: 2 }) }}
          series={series}
          refLines={
            alertLine ? [{ value: 2.3, color: DEMO_SERIES.churn, dashed: true, label: '2.30' }] : []
          }
          height={box.height}
        />
      )}
      strip={[
        { label: 'Volume', value: '6,660.1', unit: 'ETH', sub: '$21.46M' },
        { label: 'Sales', value: '2,488', sub: 'Avg 2.677 ETH' },
        { label: 'Avg spread', value: '4.92%', sub: 'Floor to top bid' },
        { label: 'Off high', value: '-8.75%', sub: 'High 2.650 ETH on Aug 8' },
      ]}
      footer={[
        { label: 'Lowest ask', value: '6 marketplaces' },
        { label: 'ETH', value: '$3,248.40' },
      ]}
    />
  )
}

// ── A frame built by hand from the kit: quotas as meters ──────────────────────────────────────

type Quota = {
  id: string
  name: string
  region: 'eu' | 'us'
  used: number
  max: number
  /** The words after the value: the scale it sits on. */
  caption: string
}

const QUOTAS: readonly Quota[] = [
  {
    id: 'build-eu',
    name: 'Build minutes',
    region: 'eu',
    used: 8640,
    max: 10000,
    caption: 'of 10,000 min',
  },
  {
    id: 'storage-eu',
    name: 'Artifact storage',
    region: 'eu',
    used: 212,
    max: 500,
    caption: 'of 500 GB',
  },
  { id: 'egress-eu', name: 'Egress', region: 'eu', used: 1.9, max: 2, caption: 'of 2 TB' },
  {
    id: 'build-us',
    name: 'Build minutes',
    region: 'us',
    used: 3120,
    max: 10000,
    caption: 'of 10,000 min',
  },
  {
    id: 'storage-us',
    name: 'Artifact storage',
    region: 'us',
    used: 96,
    max: 500,
    caption: 'of 500 GB',
  },
  { id: 'egress-us', name: 'Egress', region: 'us', used: 0.7, max: 2, caption: 'of 2 TB' },
]

const nearLimit = (q: Quota): boolean => q.used / q.max >= 0.8

function Quotas({ phase }: { phase: 'ready' | 'loading' | 'empty' | 'error' }): ReactElement {
  const [region] = useControl(store.field.region)
  const { phase: framed, empty } = framePhase(phase)
  const regionPhase = phase === 'ready' ? 'other' : phase
  const rows = QUOTAS.filter((q) => region === 'all' || q.region === region)
  const countIn = (r: 'eu' | 'us'): number => QUOTAS.filter((q) => q.region === r).length
  return (
    <Card flush>
      <CardBand
        icon={Gauge}
        title="Quotas"
        badge={{ label: '2 near limit', tone: 'warn', dot: true }}
        subtitle={['Team plan', 'Resets Dec 1']}
        actions={[{ id: 'raise', label: 'Raise a limit', run: () => undefined }]}
        menu={[
          { id: 'alerts', label: 'Quota alerts', run: () => undefined },
          { id: 'usage', label: 'Usage report', run: () => undefined },
        ]}
      />
      <Inset>
        <CardTabs
          phase={regionPhase}
          tabs={frameTabs(
            spec(store.field.region, 'Region', {
              facets: [
                { value: 'all', count: QUOTAS.length },
                { value: 'eu', count: countIn('eu') },
                { value: 'us', count: countIn('us') },
              ],
            }),
          )}
        />
        <CardFigure
          phase={regionPhase}
          figure={{
            label: 'Spend this cycle',
            value: '$1,284',
            delta: { value: '+12.4%', polarity: 'up-bad' },
            period: 'vs last cycle',
            facts: ['Budget $2,000', '64% used', '1 day left'],
          }}
        />
        <CardPhase phase={framed} empty={empty} height={rows.length * 44} skeleton={{ rows: 6 }}>
          <div className="flex flex-col gap-4 pt-3">
            {rows.map((q) => (
              <Meter
                key={q.id}
                sentence={`${q.name}, ${q.region.toUpperCase()}`}
                value={q.used}
                max={q.max}
                tone={nearLimit(q) ? 'warn' : 'neutral'}
                caption={q.caption}
              />
            ))}
          </div>
        </CardPhase>
        <CardStrip
          phase={regionPhase}
          stats={[
            { label: 'Near limit', value: QUOTAS.filter(nearLimit).length, sub: 'At 80% or more' },
            { label: 'Largest', value: '95%', sub: 'Egress, EU' },
            { label: 'Headroom', value: '6.9', unit: 'TB', sub: 'Across regions' },
          ]}
        />
      </Inset>
      <CardFooter
        phase={regionPhase}
        footer={{ line: ['6 quotas', '2 near limit'], end: { label: 'Updated', value: '14:20' } }}
      />
    </Card>
  )
}

function FramesRoute(): ReactElement {
  const [phase] = useControl(store.field.phase)
  return (
    <Page area="kit-frames">
      <PageBar controls={filterSlot([spec(store.field.phase, 'Phase', { as: 'segmented' })])} />
      <Reliability phase={phase} />
      <Campaigns phase={phase} />
      <FloorPrice phase={phase} />
      <Quotas phase={phase} />
    </Page>
  )
}

export const Route = createFileRoute('/kit/frames')({
  staticData: { title: 'Frames' },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: FramesRoute,
})
