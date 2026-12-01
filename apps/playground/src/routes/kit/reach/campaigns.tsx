/**
 * Who: the paid-media lead, at the start of the week. Question: which campaigns spend their budget without
 * earning it back, and is the account above its ROAS target overall? Figures: spend against budget, blended
 * CPA and ROAS against target with their change, and per campaign ROAS against its own target.
 */
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { createFormat, useControl } from 'basalt-ui'
import { DataPanel } from 'basalt-ui/cards'
import type { FrameStrip } from 'basalt-ui/cards'
import { shotState } from 'basalt-ui/data'
import { Page } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { CellStack, col, DataTable, TableToolbar, tableCodec, useDataTable } from 'basalt-ui/table'
import { DeltaBadge } from 'basalt-ui/ui/badge'
import type { Delta } from 'basalt-ui/cards'
import { Download, Plus } from 'lucide-react'
import type { ReactElement } from 'react'
import { CHANNEL_LABELS, WINDOW, totalsOf } from '../../../demo/reach-campaigns'
import type { Campaign, CampaignTotals } from '../../../demo/reach-campaigns'
import { campaignsQuery } from '../../../queries/reach-campaigns'

const format = createFormat()
const usd = (n: number): string =>
  format.money(n, 'USD', { notation: 'compact', maximumFractionDigits: 1 })
const cents = (n: number): string => format.money(n, 'USD', { maximumFractionDigits: 2 })
const share = (n: number): string => format.percent(n, { maximumFractionDigits: 0 })
const signed = (n: number): string =>
  format.percent(n, { signDisplay: 'exceptZero', maximumFractionDigits: 1 })
const ratio = (n: number): string => format.number(n, { digits: 1 })
const times = (n: number): string => `${ratio(n)}x`

/** A change against the 30 days before, or `New` for a campaign that did not run then. */
function changeOf(now: number, before: number | null, polarity: Delta['polarity']): Delta {
  if (before === null || before === 0) return { value: 'New', polarity: 'neutral' }
  return { value: signed((now - before) / before), polarity }
}

/** A figure over its toned change: the toned pill keeps the verdict a muted sub line would drop. */
function FigureOverChange({ text, delta }: { text: string; delta: Delta }): ReactElement {
  return (
    <div className="flex flex-col items-end gap-0.5">
      <span className="tabular-nums">{text}</span>
      <DeltaBadge value={delta.value} polarity={delta.polarity} />
    </div>
  )
}

const c = col<Campaign>()

const COLUMNS = [
  c.entity('name', {
    header: 'Campaign',
    sub: (row) => `${CHANNEL_LABELS[row.channel]} · ${row.market} · ${row.objective}`,
    filter: 'text',
    priority: 1,
  }),
  c.status('status', {
    header: 'Status',
    options: ['live', 'limited', 'learning'],
    labels: { live: 'Live', limited: 'Limited', learning: 'Learning' },
    tone: (value) => (value === 'live' ? 'good' : value === 'limited' ? 'warn' : 'info'),
    filter: 'multi',
    card: 'badge',
  }),
  c.cell('spend', {
    header: 'Spend',
    value: (row) => row.spend,
    text: (v) => usd(v),
    render: (v, row) => (
      <CellStack text={usd(v)} sub={`${share(v / row.budget)} of ${usd(row.budget)}`} />
    ),
    filter: 'range',
    align: 'end',
    width: 11,
    card: 'value',
  }),
  c.cell('conversions', {
    header: 'Conversions',
    value: (row) => row.conversions,
    text: (v) => format.number(v),
    render: (v, row) => (
      <FigureOverChange
        text={format.number(v)}
        delta={changeOf(v, row.conversionsBefore, 'up-good')}
      />
    ),
    align: 'end',
    width: 12,
    priority: 2,
    card: 'detail',
  }),
  c.spark('daily', {
    header: 'Trend, 30 days',
    form: 'area',
    points: (row) => row.daily,
    sentence: (row) => `${row.name}: conversions per day over 30 days`,
    priority: 2,
    card: 'detail',
  }),
  c.cell('cpa', {
    header: 'CPA',
    value: (row) => row.cpa,
    text: (v) => cents(v),
    render: (v, row) => (
      <FigureOverChange text={cents(v)} delta={changeOf(v, row.cpaBefore, 'up-bad')} />
    ),
    align: 'end',
    width: 11,
    priority: 2,
    card: 'detail',
  }),
  c.meter('roas', {
    header: 'ROAS',
    info: 'Revenue per dollar spent, against the campaign’s own target (the tick). Higher is better.',
    max: 14,
    target: (row) => row.targetRoas,
    tone: (v, row) => (v < row.targetRoas ? 'warn' : 'neutral'),
    format: times,
    sentence: (row) => `ROAS ${times(row.roas)} against a ${times(row.targetRoas)} target`,
    filter: 'range',
    priority: 1,
    card: 'meta',
  }),
  c.progress('newBuyers', { header: 'New buyers', priority: 2, card: 'detail' }),
  c.actions([
    { id: 'pause', label: 'Pause', run: () => undefined },
    { id: 'duplicate', label: 'Duplicate', run: () => undefined },
    { id: 'copy-id', label: 'Copy ID', run: (row) => void navigator.clipboard?.writeText(row.id) },
    { id: 'delete', label: 'Delete', run: () => undefined },
  ]),
]

const store = defineControls({
  id: 'reach-campaigns',
  scope: 'page',
  fields: {
    table: field.composite(
      tableCodec(
        c.codec(COLUMNS, { defaults: { sort: [{ id: 'spend', desc: true }], pageSize: 10 } }),
      ),
    ),
  },
})

/** The six figures over the rows the table keeps: each against its budget, its target or the 30 days before. */
function stripOf(t: CampaignTotals | undefined): FrameStrip {
  return [
    {
      label: 'Spend',
      value: t === undefined ? null : usd(t.spend),
      sub: t === undefined ? '' : `${share(t.spend / t.budget)} of ${usd(t.budget)} budget`,
    },
    {
      label: 'Impressions',
      value: t === undefined ? null : format.number(t.impressions, { notation: 'compact' }),
      sub:
        t === undefined
          ? ''
          : `${format.percent(t.clicks / t.impressions, { maximumFractionDigits: 1 })} CTR`,
    },
    {
      label: 'Conversions',
      value: t === undefined ? null : format.number(t.conversions, { notation: 'compact' }),
      delta:
        t === undefined
          ? { value: '', polarity: 'neutral' }
          : changeOf(t.conversions, t.conversionsBefore, 'up-good'),
      sub:
        t === undefined ? '' : `was ${format.number(t.conversionsBefore, { notation: 'compact' })}`,
    },
    {
      label: 'Blended CPA',
      value: t === undefined ? null : cents(t.cpa),
      delta:
        t === undefined
          ? { value: '', polarity: 'neutral' }
          : changeOf(t.cpa, t.cpaBefore, 'up-bad'),
      sub: t === undefined ? '' : `was ${cents(t.cpaBefore)}`,
    },
    {
      label: 'Blended ROAS',
      value: t === undefined ? null : ratio(t.roas),
      unit: 'x',
      delta:
        t === undefined
          ? { value: '', polarity: 'neutral' }
          : {
              value: `${t.roas >= t.targetRoas ? '+' : '−'}${times(Math.abs(t.roas - t.targetRoas))}`,
              polarity: 'up-good',
            },
      sub: t === undefined ? '' : `target ${times(t.targetRoas)}`,
    },
    {
      label: 'Below target',
      value: t === undefined ? null : t.belowTarget,
      sub: t === undefined ? '' : `of ${t.count} campaigns`,
    },
  ]
}

function CampaignsPanel(): ReactElement {
  const query = shotState(useQuery(campaignsQuery))
  const t = useDataTable({
    id: 'reach-campaigns',
    label: 'Campaigns',
    columns: COLUMNS,
    data: query.data,
    phase: query,
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
    state: store.field.table,
    pager: 'pages',
    pageSizes: [10, 25, 50],
    bodyRows: 10,
    selection: {
      bulk: [
        { id: 'pause', label: 'Pause', run: () => undefined },
        { id: 'export', label: 'Export', run: () => undefined },
        { id: 'delete', label: 'Delete', run: () => undefined },
      ],
    },
  })
  const [state] = useControl(store.field.table)
  const totals =
    query.data === undefined || query.data.length === 0 ? undefined : totalsOf(t.table.matched)
  return (
    <DataPanel
      title="Campaigns"
      subtitle={[
        `${WINDOW.from} – ${WINDOW.to} vs prior 30 days`,
        totals === undefined ? '' : `${totals.live} live in view`,
      ]}
      actions={[
        { id: 'export', label: 'Export', icon: Download, run: () => undefined },
        { id: 'new', label: 'New campaign', icon: Plus, primary: true, run: () => undefined },
      ]}
      strip={stripOf(totals)}
      phase={query}
      empty={
        query.data?.length === 0
          ? {
              cause: `No campaign spent between ${WINDOW.from} and ${WINDOW.to}. A campaign shows here once it serves.`,
            }
          : null
      }
      bodySize={{ rows: Math.min(state.request.pageSize ?? 10, 50) + 1 }}
      body={() => (
        <>
          <TableToolbar table={t} views={false} />
          <DataTable table={t} />
        </>
      )}
    />
  )
}

function CampaignsRoute(): ReactElement {
  return (
    <Page area="reach-campaigns">
      <CampaignsPanel />
    </Page>
  )
}

export const Route = createFileRoute('/kit/reach/campaigns')({
  staticData: { title: 'Campaign performance' },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: CampaignsRoute,
})
