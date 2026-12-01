/**
 * Who: the paid-media lead, at the start of the week. Question: which campaigns spend their budget without
 * earning it back, and is the account above its ROAS target overall? Figures: spend against budget, blended
 * CPA and ROAS against target with their change, and per campaign ROAS against its own target.
 */
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { createFormat, useControl } from 'basalt-ui'
import { DataPanel } from 'basalt-ui/cards'
import type { FrameStrip } from 'basalt-ui/cards'
import { shotState } from 'basalt-ui/data'
import { Page } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, TableToolbar, tableCodec, useDataTable } from 'basalt-ui/table'
import type { Delta } from 'basalt-ui/cards'
import { AudioLines, Download, Plus, Search, Smartphone, Users, Video } from 'lucide-react'
import type { ReactElement } from 'react'
import { label } from '../../../demo/i18n'
import { CHANNEL_LABELS, OBJECTIVE_LABELS, WINDOW, totalsOf } from '../../../demo/reach-campaigns'
import type { Campaign, CampaignTotals, Channel } from '../../../demo/reach-campaigns'
import { campaignsQuery } from '../../../queries/reach-campaigns'

/** What `useLingui` gives: the message tag of the active language. */
type Translate = ReturnType<typeof useLingui>['t']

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
function changeOf(
  t: Translate,
  now: number,
  before: number | null,
  polarity: Delta['polarity'],
): Delta {
  if (before === null || before === 0) return { value: t(msg`New`), polarity: 'neutral' }
  return { value: signed((now - before) / before), polarity }
}

const CHANNEL_ICONS = {
  search: Search,
  social: Users,
  video: Video,
  audio: AudioLines,
  apps: Smartphone,
} as const satisfies Record<Channel, unknown>

const c = col<Campaign>()

/** The columns, a function of `t`: called once for the codec (which reads no label) and once per render for the table. */
function columnsFor(t: Translate) {
  return [
    c.entity('name', {
      header: t(msg`Campaign`),
      icon: (row) => CHANNEL_ICONS[row.channel],
      stacked: true,
      sub: (row) =>
        t(
          msg`${t(CHANNEL_LABELS[row.channel])} · ${row.market} · ${t(OBJECTIVE_LABELS[row.objective])}`,
        ),
      filter: 'text',
      priority: 1,
    }),
    c.status('status', {
      header: t(msg`Status`),
      options: ['live', 'limited', 'learning'],
      labels: { live: t(msg`Live`), limited: t(msg`Limited`), learning: t(msg`Learning`) },
      tone: (value) => (value === 'live' ? 'good' : value === 'limited' ? 'warn' : 'info'),
      filter: 'multi',
      card: 'badge',
    }),
    c.money('spend', {
      header: t(msg`Spend`),
      currency: 'USD',
      compact: true,
      sub: (row) => t(msg`${share(row.spend / row.budget)} of ${usd(row.budget)}`),
      filter: 'range',
      card: 'value',
    }),
    c.number('conversions', {
      header: t(msg`Conversions`),
      delta: (row) => changeOf(t, row.conversions, row.conversionsBefore, 'up-good'),
      priority: 2,
      card: 'detail',
    }),
    c.spark('daily', {
      header: t(msg`Trend, 30 days`),
      form: 'area',
      points: (row) => row.daily,
      sentence: (row) => t(msg`${row.name}: conversions per day over 30 days`),
      priority: 2,
      card: 'detail',
    }),
    c.money('cpa', {
      header: t(msg`CPA`),
      currency: 'USD',
      delta: (row) => changeOf(t, row.cpa, row.cpaBefore, 'up-bad'),
      priority: 2,
      card: 'detail',
    }),
    c.meter('roas', {
      header: t(msg`ROAS`),
      info: t(
        msg`Revenue per dollar spent, against the campaign’s own target (the tick). Higher is better.`,
      ),
      max: 14,
      target: (row) => row.targetRoas,
      tone: (v, row) => (v < row.targetRoas ? 'warn' : 'neutral'),
      format: times,
      sentence: (row) => t(msg`ROAS ${times(row.roas)} against a ${times(row.targetRoas)} target`),
      filter: 'range',
      priority: 1,
      card: 'meta',
    }),
    c.progress('newBuyers', { header: t(msg`New buyers`), priority: 2, card: 'detail' }),
    c.actions([
      { id: 'pause', label: t(msg`Pause`), run: () => undefined },
      { id: 'duplicate', label: t(msg`Duplicate`), run: () => undefined },
      {
        id: 'copy-id',
        label: t(msg`Copy ID`),
        run: (row) => void navigator.clipboard?.writeText(row.id),
      },
      { id: 'delete', label: t(msg`Delete`), run: () => undefined },
    ]),
  ]
}

const store = defineControls({
  id: 'reach-campaigns',
  scope: 'page',
  fields: {
    table: field.composite(
      tableCodec(
        c.codec(
          columnsFor(() => ''),
          { defaults: { sort: [{ id: 'spend', desc: true }], pageSize: 10 } },
        ),
      ),
    ),
  },
})

/** The six figures over the rows the table keeps: each against its budget, its target or the 30 days before. */
function stripOf(t: Translate, totals: CampaignTotals | undefined): FrameStrip {
  return [
    {
      label: t(msg`Spend`),
      value: totals === undefined ? null : usd(totals.spend),
      sub:
        totals === undefined
          ? ''
          : t(msg`${share(totals.spend / totals.budget)} of ${usd(totals.budget)} budget`),
    },
    {
      label: t(msg`Impressions`),
      value:
        totals === undefined ? null : format.number(totals.impressions, { notation: 'compact' }),
      sub:
        totals === undefined
          ? ''
          : t(
              msg`${format.percent(totals.clicks / totals.impressions, { maximumFractionDigits: 1 })} CTR`,
            ),
    },
    {
      label: t(msg`Conversions`),
      value:
        totals === undefined ? null : format.number(totals.conversions, { notation: 'compact' }),
      delta:
        totals === undefined
          ? { value: '', polarity: 'neutral' }
          : changeOf(t, totals.conversions, totals.conversionsBefore, 'up-good'),
      sub:
        totals === undefined
          ? ''
          : t(msg`was ${format.number(totals.conversionsBefore, { notation: 'compact' })}`),
    },
    {
      label: t(msg`Blended CPA`),
      value: totals === undefined ? null : cents(totals.cpa),
      delta:
        totals === undefined
          ? { value: '', polarity: 'neutral' }
          : changeOf(t, totals.cpa, totals.cpaBefore, 'up-bad'),
      sub: totals === undefined ? '' : t(msg`was ${cents(totals.cpaBefore)}`),
    },
    {
      label: t(msg`Blended ROAS`),
      value: totals === undefined ? null : ratio(totals.roas),
      unit: 'x',
      delta:
        totals === undefined
          ? { value: '', polarity: 'neutral' }
          : {
              value: `${totals.roas >= totals.targetRoas ? '+' : '−'}${times(Math.abs(totals.roas - totals.targetRoas))}`,
              polarity: 'up-good',
            },
      sub: totals === undefined ? '' : t(msg`target ${times(totals.targetRoas)}`),
    },
    {
      label: t(msg`Below target`),
      value: totals === undefined ? null : totals.belowTarget,
      sub: totals === undefined ? '' : t(msg`of ${totals.count} campaigns`),
    },
  ]
}

function CampaignsPanel(): ReactElement {
  const { t } = useLingui()
  const query = shotState(useQuery(campaignsQuery))
  const table = useDataTable({
    id: 'reach-campaigns',
    label: t`Campaigns`,
    columns: columnsFor(t),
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
        { id: 'pause', label: t`Pause`, run: () => undefined },
        { id: 'export', label: t`Export`, run: () => undefined },
        { id: 'delete', label: t`Delete`, run: () => undefined },
      ],
    },
  })
  const [state] = useControl(store.field.table)
  const totals =
    query.data === undefined || query.data.length === 0 ? undefined : totalsOf(table.table.matched)
  return (
    <DataPanel
      title={t`Campaigns`}
      subtitle={[
        t`${WINDOW.from} – ${WINDOW.to} vs prior 30 days`,
        totals === undefined ? '' : t`${totals.live} live in view`,
      ]}
      actions={[
        { id: 'export', label: t`Export`, icon: Download, run: () => undefined },
        { id: 'new', label: t`New campaign`, icon: Plus, primary: true, run: () => undefined },
      ]}
      strip={stripOf(t, totals)}
      phase={query}
      empty={
        query.data?.length === 0
          ? {
              cause: t`No campaign spent between ${WINDOW.from} and ${WINDOW.to}. A campaign shows here once it serves.`,
            }
          : null
      }
      bodySize={{ rows: Math.min(state.request.pageSize ?? 10, 50) + 1 }}
      body={() => (
        <>
          <TableToolbar table={table} views={false} />
          <DataTable table={table} />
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
  staticData: { title: label(msg`Campaign performance`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: CampaignsRoute,
})
