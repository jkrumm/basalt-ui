import { msg, plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import type { MessageDescriptor } from '@lingui/core'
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
import { label } from '../../demo/i18n'
import { FRAME_LITERALS as LIT } from '../../demo/untranslated'
import { useFormat } from 'basalt-ui'

type Translate = ReturnType<typeof useLingui>['t']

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
    phase: field.enum(['ready', 'loading', 'empty', 'error'], 'ready').labels({
      ready: label(msg`Ready`),
      loading: label(msg`Loading`),
      empty: label(msg`Empty`),
      error: label(msg`Error`),
    }),
    status: field.enum(['all', 'exhausted', 'risk', 'healthy'], 'all').labels({
      all: label(msg`All`),
      exhausted: label(msg`Exhausted`),
      risk: label(msg`At risk`),
      healthy: label(msg`Healthy`),
    }),
    region: field
      .enum(['all', 'eu', 'us'], 'all')
      .labels({ all: label(msg`All`), eu: LIT.eu, us: LIT.us }),
    bid: field.boolean(true),
    alertLine: field.boolean(true),
  },
  widgets: {
    slos: {
      q: field.string(''),
      window: field
        .enum(['own', '7d', '28d', '30d'], 'own')
        .labels({ own: label(msg`Own`), '7d': LIT.d7, '28d': LIT.d28, '30d': LIT.d30 }),
    },
    sloTeam: {
      team: field.enum(['all', 'payments', 'platform'], 'all').labels({
        all: label(msg`All teams`),
        payments: LIT.payments,
        platform: LIT.platform,
      }),
    },
    campaigns: {
      q: field.string(''),
      status: field.enum(['any', 'live', 'limited'], 'any').labels({
        any: label(msg`Any status`),
        live: label(msg`Live`),
        limited: label(msg`Limited`),
      }),
    },
    floor: {
      range: field
        .enum(['7d', '30d', '90d', '1y'], '90d')
        .labels({ '7d': LIT.d7, '30d': LIT.d30, '90d': LIT.d90, '1y': LIT.y1 }),
    },
  },
})

/** The page's phase as each frame takes it, with an empty state and a retry where it applies. */
function framePhase(
  phase: 'ready' | 'loading' | 'empty' | 'error',
  t: Translate,
): {
  phase: Phase
  empty: { cause: string } | null
} {
  if (phase === 'error') return { phase: { tag: 'error', retry: () => undefined }, empty: null }
  if (phase === 'empty')
    return { phase: 'ready', empty: { cause: t(msg`Nothing in this range yet.`) } }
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

const slosOf = (t: Translate): Slo[] =>
  SLO_NAMES.map(([name, service, target, window], i) => {
    const budget = BUDGETS[i] ?? 0
    const status = budget < 0 ? 'exhausted' : budget < 25 ? 'risk' : 'healthy'
    const days = Math.round(budget / 1.5)
    return {
      id: `slo-${i}`,
      name,
      service,
      target,
      window,
      budget,
      runsOut:
        budget < 0 ? t(msg`Spent`) : t(msg`${plural(days, { one: '# day', other: '# days' })}`),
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

const countOf = (slos: Slo[], status: Slo['status']): number =>
  slos.filter((s) => s.status === status).length

const sloLegendOf = (t: Translate, slos: Slo[]): LegendEntry[] => [
  {
    key: 'healthy',
    label: t(msg`Healthy`),
    color: SLO_COLOR.healthy,
    swatch: 'dot',
    value: countOf(slos, 'healthy'),
  },
  {
    key: 'risk',
    label: t(msg`At risk`),
    color: SLO_COLOR.risk,
    swatch: 'dot',
    value: countOf(slos, 'risk'),
  },
  {
    key: 'exhausted',
    label: t(msg`Exhausted`),
    color: SLO_COLOR.exhausted,
    swatch: 'dot',
    value: countOf(slos, 'exhausted'),
  },
]

const s = col<Slo>()

function Reliability({ phase }: { phase: 'ready' | 'loading' | 'empty' | 'error' }): ReactElement {
  const { t } = useLingui()
  const slos = slosOf(t)
  const legend = sloLegendOf(t, slos)
  const [status] = useControl(store.field.status)
  const rows = status === 'all' ? slos : slos.filter((slo) => slo.status === status)
  const shown = rows.length
  const total = slos.length
  const focus = useChartFocus(rows, {
    announce: ({ name, budget }) => t`${name}: ${budget}% budget left`,
  })
  const table = useDataTable({
    id: 'kit-frames-slos',
    label: t`SLOs`,
    columns: [
      s.entity('name', {
        header: t`SLO`,
        sub: (slo) => `${slo.service} · ${slo.target} · ${slo.window}`,
      }),
      s.delta('budget', { header: t`Budget left`, polarity: 'up-good', unit: '%' }),
      s.text('runsOut', { header: t`Runs out` }),
      s.status('alert', {
        header: t`Alert`,
        options: ['quiet', 'paging'],
        labels: { quiet: t`Quiet`, paging: t`Paging` },
        tone: (value) => (value === 'paging' ? 'bad' : 'neutral'),
      }),
    ],
    data: rows,
    getRowId: (slo) => slo.id,
    mode: { kind: 'client' },
  })
  const { phase: framed, empty } = framePhase(phase, t)
  return (
    <DataPanel
      title={t`Reliability index`}
      subtitle={[t`18 SLOs`, t`5 exhausted`, t`1 paging`]}
      actions={[
        { id: 'new-slo', label: t`New SLO`, icon: Plus, primary: true, run: () => undefined },
      ]}
      menu={[
        { id: 'thresholds', label: t`Edit thresholds`, run: () => undefined },
        { id: 'mute', label: t`Mute an SLO`, run: () => undefined },
      ]}
      tabs={frameTabs(
        spec(store.field.status, t`SLO status`, {
          facets: [
            { value: 'all', count: total },
            { value: 'exhausted', count: countOf(slos, 'exhausted') },
            { value: 'risk', count: countOf(slos, 'risk') },
            { value: 'healthy', count: countOf(slos, 'healthy') },
          ],
        }),
      )}
      toolbar={filterSlot([
        spec(store.widget.slos.q, t`Search`, { as: 'search' }),
        spec(store.widget.slos.window, t`Window`, { as: 'segmented' }),
        spec(store.widget.sloTeam.team, t`Team`),
      ])}
      phase={framed}
      empty={empty}
      bodySize={{ rows: 10 }}
      body={() => <DataTable table={table} focus={focus} />}
      pane={{
        title: t`Budget index`,
        subtitle: [t`Budget left per SLO`, t`own objective`],
        action: { id: 'details', label: t`Details`, icon: PanelRight, run: () => undefined },
        legend,
        chart: (box) => (
          <CartesianChart
            label={t`Budget left per SLO, lowest first`}
            data={rows}
            x={{ value: (slo) => slo.order, ticks: [] }}
            y={{ format: (v) => `${v}%` }}
            series={(['healthy', 'risk', 'exhausted'] as const).map((key) => ({
              mark: 'dot' as const,
              key,
              label: legend.find((e) => e.key === key)?.label ?? key,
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
        line: [t`Showing ${shown} of ${total} SLOs`, t`2 muted`],
        end: { label: t`Evaluated`, value: 'Sep 29, 14:20 UTC' },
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

const stripOf = (t: Translate): [StripStat, StripStat, ...StripStat[]] => [
  { label: t(msg`Spend`), value: '$643.6K', sub: t(msg`76% of $846K budget`) },
  { label: t(msg`Impressions`), value: '43.6M', sub: t(msg`2.2% CTR`) },
  { label: t(msg`Conversions`), value: '27.8K', delta: { value: '-6%', polarity: 'up-good' } },
  { label: t(msg`Blended CPA`), value: '$23.13', delta: { value: '+3.1%', polarity: 'up-bad' } },
  { label: t(msg`Blended ROAS`), value: '5.0', unit: 'x', sub: t(msg`Target 4.3x`) },
  { label: t(msg`Below target`), value: 21, sub: t(msg`of 30 campaigns`) },
]

const k = col<Campaign>()

function Campaigns({ phase }: { phase: 'ready' | 'loading' | 'empty' | 'error' }): ReactElement {
  const { t } = useLingui()
  const table = useDataTable({
    id: 'kit-frames-campaigns',
    label: t`Campaigns`,
    columns: [
      k.entity('name', { header: t`Campaign`, sub: (c) => `${c.market} · ${c.kind}` }),
      k.status('status', {
        header: t`Status`,
        options: ['live', 'limited'],
        labels: { live: t`Live`, limited: t`Limited` },
        tone: (value) => (value === 'live' ? 'good' : 'warn'),
      }),
      k.money('spend', { header: t`Spend`, currency: 'USD' }),
      k.number('conversions', { header: t`Conversions` }),
      k.delta('cpa', { header: t`CPA change`, polarity: 'up-bad', unit: '%' }),
      k.spark('trend', {
        header: t`Trend, 14 days`,
        points: (c) => c.trend,
        sentence: ({ name }) => t`${name}, conversions per day`,
      }),
      k.progress('newBuyers', { header: t`New buyers` }),
    ],
    data: CAMPAIGNS,
    getRowId: (c) => c.id,
    mode: { kind: 'client' },
  })
  const { phase: framed, empty } = framePhase(phase, t)
  return (
    <DataPanel
      title={t`Campaign performance`}
      subtitle={[t`30 campaigns`, t`17 live in view`, t`Sep 6 to Oct 5`]}
      actions={[
        { id: 'export', label: t`Export`, icon: Download, run: () => undefined },
        {
          id: 'new-campaign',
          label: t`New campaign`,
          icon: Plus,
          primary: true,
          run: () => undefined,
        },
      ]}
      strip={stripOf(t)}
      toolbar={filterSlot([
        spec(store.widget.campaigns.q, t`Search`, { as: 'search' }),
        spec(store.widget.campaigns.status, t`Status`),
      ])}
      phase={framed}
      empty={empty}
      bodySize={{ rows: 9 }}
      body={() => <DataTable table={table} />}
      footer={{ line: [t`1 to 8 of 30 campaigns`, t`sorted by spend`] }}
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
  const { t } = useLingui()
  const f = useFormat()
  const [showBid] = useControl(store.field.bid)
  const [alertLine] = useControl(store.field.alertLine)
  const series = [
    { mark: 'line' as const, key: 'floor', label: t`Floor`, color: FLOOR, y: (d: Tick) => d.floor },
    ...(showBid
      ? [
          {
            mark: 'line' as const,
            key: 'bid',
            label: t`Top bid`,
            color: BID,
            dash: true,
            y: (d: Tick) => d.bid,
          },
        ]
      : []),
  ]
  const { phase: framed, empty } = framePhase(phase, t)
  return (
    <ChartCard
      icon={Image}
      title={t`Floor price`}
      badge={{ label: t`Alert 2.30 ETH`, icon: Bell }}
      subtitle={[LIT.collection, t`8,888 items`]}
      controls={filterSlot([spec(store.widget.floor.range, t`Range`, { as: 'segmented' })])}
      actions={[
        { id: 'alert', label: t`Alert`, icon: Bell, run: () => undefined },
        {
          kind: 'checks',
          id: 'display',
          label: t`Display`,
          icon: SlidersHorizontal,
          items: [
            { label: t`Top bid`, handle: store.field.bid },
            { label: t`Alert line`, handle: store.field.alertLine },
          ],
        },
      ]}
      menu={[
        { id: 'edit-alert', label: t`Edit alert`, run: () => undefined },
        { id: 'copy', label: t`Copy link`, run: () => undefined },
      ]}
      expand
      csv={{
        filename: 'floor-price',
        columns: [
          { label: t`Date`, values: TICKS.map((d) => d.t) },
          ...series.map((line) => {
            const name = line.label
            return { label: t`${name}, ETH`, values: TICKS.map(line.y) }
          }),
        ],
      }}
      phase={framed}
      empty={empty}
      height="tall"
      figure={{
        label: t`Lowest ask`,
        value: '2.418',
        unit: 'ETH',
        delta: { value: '-3.28%', polarity: 'up-good' },
        period: t`-0.082 ETH past 90 days`,
        facts: ['$7,854.63', t`Top bid 2.355 ETH`, t`2.61% spread`],
      }}
      chart={(box) => (
        <CartesianChart
          label={t`Floor price and top bid, 90 days`}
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
        { label: t`Volume`, value: '6,660.1', unit: 'ETH', sub: LIT.volume },
        { label: t`Sales`, value: '2,488', sub: t`Avg 2.677 ETH` },
        { label: t`Avg spread`, value: '4.92%', sub: t`Floor to top bid` },
        { label: t`Off high`, value: '-8.75%', sub: t`High 2.650 ETH on Aug 8` },
      ]}
      footer={[
        { label: t`Lowest ask`, value: t`6 marketplaces` },
        { label: LIT.eth, value: '$3,248.40' },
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
  caption: MessageDescriptor
}

const QUOTAS: readonly Quota[] = [
  {
    id: 'build-eu',
    name: 'Build minutes',
    region: 'eu',
    used: 8640,
    max: 10000,
    caption: msg`of 10,000 min`,
  },
  {
    id: 'storage-eu',
    name: 'Artifact storage',
    region: 'eu',
    used: 212,
    max: 500,
    caption: msg`of 500 GB`,
  },
  { id: 'egress-eu', name: 'Egress', region: 'eu', used: 1.9, max: 2, caption: msg`of 2 TB` },
  {
    id: 'build-us',
    name: 'Build minutes',
    region: 'us',
    used: 3120,
    max: 10000,
    caption: msg`of 10,000 min`,
  },
  {
    id: 'storage-us',
    name: 'Artifact storage',
    region: 'us',
    used: 96,
    max: 500,
    caption: msg`of 500 GB`,
  },
  { id: 'egress-us', name: 'Egress', region: 'us', used: 0.7, max: 2, caption: msg`of 2 TB` },
]

const nearLimit = (q: Quota): boolean => q.used / q.max >= 0.8

function Quotas({ phase }: { phase: 'ready' | 'loading' | 'empty' | 'error' }): ReactElement {
  const { t } = useLingui()
  const [region] = useControl(store.field.region)
  const { phase: framed, empty } = framePhase(phase, t)
  const regionPhase = phase === 'ready' ? 'other' : phase
  const rows = QUOTAS.filter((q) => region === 'all' || q.region === region)
  const countIn = (r: 'eu' | 'us'): number => QUOTAS.filter((q) => q.region === r).length
  return (
    <Card flush>
      <CardBand
        icon={Gauge}
        title={t`Quotas`}
        badge={{ label: t`2 near limit`, tone: 'warn', dot: true }}
        subtitle={[LIT.teamPlan, t`Resets Dec 1`]}
        actions={[{ id: 'raise', label: t`Raise a limit`, run: () => undefined }]}
        menu={[
          { id: 'alerts', label: t`Quota alerts`, run: () => undefined },
          { id: 'usage', label: t`Usage report`, run: () => undefined },
        ]}
      />
      <Inset>
        <CardTabs
          phase={regionPhase}
          tabs={frameTabs(
            spec(store.field.region, t`Region`, {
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
            label: t`Spend this cycle`,
            value: '$1,284',
            delta: { value: '+12.4%', polarity: 'up-bad' },
            period: t`vs last cycle`,
            facts: [t`Budget $2,000`, t`64% used`, t`1 day left`],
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
                caption={t(q.caption)}
              />
            ))}
          </div>
        </CardPhase>
        <CardStrip
          phase={regionPhase}
          stats={[
            {
              label: t`Near limit`,
              value: QUOTAS.filter(nearLimit).length,
              sub: t`At 80% or more`,
            },
            { label: t`Largest`, value: '95%', sub: LIT.largestSub },
            { label: t`Headroom`, value: '6.9', unit: 'TB', sub: t`Across regions` },
          ]}
        />
      </Inset>
      <CardFooter
        phase={regionPhase}
        footer={{
          line: [t`6 quotas`, t`2 near limit`],
          end: { label: t`Updated`, value: '14:20' },
        }}
      />
    </Card>
  )
}

function FramesRoute(): ReactElement {
  const { t } = useLingui()
  const [phase] = useControl(store.field.phase)
  return (
    <Page area="kit-frames">
      <PageBar controls={filterSlot([spec(store.field.phase, t`Phase`, { as: 'segmented' })])} />
      <Reliability phase={phase} />
      <Campaigns phase={phase} />
      <FloorPrice phase={phase} />
      <Quotas phase={phase} />
    </Page>
  )
}

export const Route = createFileRoute('/kit/frames')({
  staticData: { title: label(msg`Frames`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: FramesRoute,
})
