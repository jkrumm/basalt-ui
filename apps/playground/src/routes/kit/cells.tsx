/**
 * Own cells (`c.cell`): values no kind draws, each a full column. Revenue is a figure over its change,
 * the account a name over a meta line, the channel a meta line, spend a figure over its share of
 * budget. Each sorts, filters (spend and revenue by range, the account and the channel by a checklist
 * of their names), groups with a reduce, prints a footer, exports what it shows and reads the same in
 * the phone card.
 */
import { i18n } from '@lingui/core'
import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { createFormat } from 'basalt-ui'
import type { IconComponent } from 'basalt-ui'
import { Page, PageBar } from 'basalt-ui/page'
import { CellMeta, CellStack, col, DataTable, useDataTable, useTableViews } from 'basalt-ui/table'
import type { DataTableInstance } from 'basalt-ui/table'
import { CalendarDays, Flag, Mail, Search, Share2 } from 'lucide-react'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'

type Account = { name: string; country: string; stage: MessageDescriptor }

/** Where a campaign runs: the medium (with its icon) and the market. */
type Channel = { medium: MessageDescriptor; icon: IconComponent; market: string }

type Campaign = {
  id: string
  name: string
  channel: Channel
  account: Account
  revenue: number
  before: number
  spend: number
  budget: number
  conversions: number
  clicks: number
}

const SEARCH: Channel = {
  medium: msg({ message: 'Search', context: 'marketing channel' }),
  icon: Search,
  market: 'EU',
}
const SOCIAL: Channel = { medium: msg`Social`, icon: Share2, market: 'DACH' }
const EMAIL: Channel = { medium: msg`Email`, icon: Mail, market: 'EU' }
const EVENTS: Channel = { medium: msg`Events`, icon: CalendarDays, market: 'Benelux' }

const NORTHWIND: Account = { name: 'Northwind', country: 'DE', stage: msg`Renewal` }
const HALDEN: Account = { name: 'Halden Labs', country: 'NO', stage: msg`Expansion` }
const ORCHARD: Account = { name: 'Orchard & Co', country: 'NL', stage: msg`Prospecting` }

const CAMPAIGNS: readonly Campaign[] = [
  {
    id: 'c1',
    name: 'Spring launch',
    channel: SOCIAL,
    account: NORTHWIND,
    revenue: 48_200,
    before: 41_700,
    spend: 12_400,
    budget: 15_000,
    conversions: 412,
    clicks: 9_800,
  },
  {
    id: 'c2',
    name: 'Partner webinar',
    channel: EVENTS,
    account: NORTHWIND,
    revenue: 9_600,
    before: 11_300,
    spend: 3_100,
    budget: 4_000,
    conversions: 88,
    clicks: 2_450,
  },
  {
    id: 'c3',
    name: 'Retargeting, EU',
    channel: SEARCH,
    account: HALDEN,
    revenue: 27_900,
    before: 22_100,
    spend: 8_900,
    budget: 9_000,
    conversions: 301,
    clicks: 7_200,
  },
  {
    id: 'c4',
    name: 'Field guide',
    channel: EMAIL,
    account: HALDEN,
    revenue: 6_100,
    before: 6_050,
    spend: 2_200,
    budget: 5_000,
    conversions: 54,
    clicks: 1_900,
  },
  {
    id: 'c5',
    name: 'Trade fair',
    channel: EVENTS,
    account: ORCHARD,
    revenue: 15_400,
    before: 18_900,
    spend: 9_700,
    budget: 10_000,
    conversions: 129,
    clicks: 3_300,
  },
  {
    id: 'c6',
    name: 'Search, brand',
    channel: SEARCH,
    account: ORCHARD,
    revenue: 33_800,
    before: 29_400,
    spend: 6_800,
    budget: 8_000,
    conversions: 506,
    clicks: 12_600,
  },
  {
    id: 'c7',
    name: 'Newsletter',
    channel: EMAIL,
    account: NORTHWIND,
    revenue: 4_300,
    before: 3_900,
    spend: 600,
    budget: 1_000,
    conversions: 71,
    clicks: 1_400,
  },
]

const format = createFormat()
const usd = (n: number): string => format.money(n, 'USD', { maximumFractionDigits: 0 })
const change = (now: number, before: number): string => {
  const delta = format.percent((now - before) / before, {
    signDisplay: 'exceptZero',
    maximumFractionDigits: 1,
  })
  return i18n._(msg`${delta} vs last period`)
}

const c = col<Campaign>()
const COLUMNS = [
  c.entity('name', { header: label(msg`Campaign`), priority: 1 }),
  c.cell('account', {
    header: label(msg`Account`),
    value: (r) => r.account,
    text: (a) => a.name,
    render: (a) => (
      <CellStack text={a.name} sub={[{ icon: Flag, label: a.country }, i18n._(a.stage)]} />
    ),
    sort: (a, b) => a.name.localeCompare(b.name),
    filter: 'multi',
    group: true,
    card: 'subtitle',
    width: 18,
  }),
  c.cell('channel', {
    header: label(msg`Channel`),
    value: (r) => r.channel,
    text: (ch) => i18n._(ch.medium),
    render: (ch) => <CellMeta items={[{ icon: ch.icon, label: i18n._(ch.medium) }, ch.market]} />,
    filter: 'multi',
    group: true,
    priority: 2,
    width: 16,
  }),
  c.cell('revenue', {
    header: label(msg`Revenue`),
    value: (r) => r.revenue,
    text: usd,
    render: (v, r) => <CellStack text={usd(v)} sub={change(v, r.before)} />,
    filter: 'range',
    aggregate: { fn: 'sum', draw: usd },
    align: 'end',
    card: 'value',
    priority: 1,
    width: 18,
  }),
  c.cell('spend', {
    header: label(msg`Spend`),
    value: (r) => r.spend,
    text: usd,
    render: (v, r) => {
      const share = format.percent(v / r.budget)
      const budget = usd(r.budget)
      return <CellStack text={usd(v)} sub={i18n._(msg`${share} of ${budget}`)} />
    },
    filter: 'range',
    bounds: [0, 15_000],
    aggregate: { fn: 'sum', draw: usd },
    align: 'end',
    width: 16,
  }),
  c.number('conversions', {
    header: label(msg`Conversions`),
    footer: 'sum',
    sub: (r) => {
      const rate = format.percent(r.conversions / r.clicks, { maximumFractionDigits: 1 })
      return i18n._(msg`${rate} of clicks`)
    },
  }),
]

const quote = (value: string): string =>
  /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value

/** The rows the table matched and the columns it shows, each as its cell writes it. */
function toCsv({ table }: DataTableInstance<Campaign>): string {
  const { columns, matched } = table
  const line = (row: Campaign) => columns.map((column) => quote(column.text(row))).join(',')
  return [columns.map((column) => quote(column.header)).join(','), ...matched.map(line)].join('\n')
}

function CellsRoute(): ReactElement {
  const { t } = useLingui()
  const table = useDataTable<Campaign>({
    id: 'kit-cells',
    label: t`Campaigns`,
    columns: COLUMNS,
    data: CAMPAIGNS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    group: { by: 'account' },
  })
  const views = useTableViews(table)
  const [exported, setExported] = useState<string | null>(null)
  return (
    <Page area="kit-cells">
      <PageBar
        title={t`Campaigns`}
        search={views.search}
        controls={views.controls}
        settings={views.settings}
        actions={[{ id: 'export', label: t`Export CSV`, onClick: () => setExported(toCsv(table)) }]}
      />
      {views.chips}
      <div data-shot="campaigns">
        <DataTable table={table} />
      </div>
      {exported !== null && (
        <output data-shot="export" className="text-xs whitespace-pre-wrap text-muted-foreground">
          {exported}
        </output>
      )}
      {views.panel}
    </Page>
  )
}

export const Route = createFileRoute('/kit/cells')({
  staticData: { title: label(msg`Own cells`) },
  component: CellsRoute,
})
