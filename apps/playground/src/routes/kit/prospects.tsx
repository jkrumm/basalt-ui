import { createFileRoute } from '@tanstack/react-router'
import { DataPanel, frameTabs, frameTiles } from 'basalt-ui/cards'
import { CartesianChart, ChartCard } from 'basalt-ui/charts'
import { defineControlKind, facetCounts, filterSlot, spec } from 'basalt-ui/controls'
import { Page, PageBar } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, tableCodec, useDataTable } from 'basalt-ui/table'
import { SwatchPicker } from 'basalt-ui/ui/swatch-picker'
import type { SwatchToken } from 'basalt-ui/ui/swatch-picker'
import type { ReactElement } from 'react'
import { useFormat } from 'basalt-ui'

/**
 * The control tier in one card over a table of companies: counted tiles (the intent) and counted tabs (the owner)
 * that filter the table and recompute from the rows the other filters keep, a toolbar with a search and a select,
 * a window the card owns in the URL, a table with numbered pages, a date stepper on the page bar and another in a
 * second card's head beside a declared control kind (a swatch picker that colors the chart's line).
 */

type Intent = 'high' | 'medium' | 'low'
type Industry = 'saas' | 'fintech' | 'health' | 'retail' | 'logistics'
type Group = 'mine' | 'team' | 'unassigned'

type Prospect = {
  id: string
  company: string
  industry: Industry
  intent: Intent
  owner: string
  group: Group
  size: number
  touched: number
}

const ME = 'Mara Voss'

const SOURCE = [
  ['Northwind Logistics', 'logistics', 'high', 'Mara Voss', 1200, 2],
  ['Brightpath Health', 'health', 'medium', 'Mara Voss', 340, 5],
  ['Halcyon Payments', 'fintech', 'high', null, 860, 1],
  ['Orchard Retail Group', 'retail', 'low', 'Jonas Eke', 5400, 41],
  ['Lumen Analytics', 'saas', 'high', 'Mara Voss', 95, 3],
  ['Tidewater Freight', 'logistics', 'medium', null, 2100, 12],
  ['Cedar Clinics', 'health', 'low', 'Priya Nair', 410, 64],
  ['Quillon Bank', 'fintech', 'medium', 'Jonas Eke', 3300, 9],
  ['Fernhill Grocers', 'retail', 'medium', 'Mara Voss', 780, 18],
  ['Pylon Software', 'saas', 'low', null, 48, 77],
  ['Meridian Cargo', 'logistics', 'high', 'Priya Nair', 1650, 4],
  ['Solace Care Network', 'health', 'high', 'Jonas Eke', 2900, 6],
  ['Ledgerly', 'fintech', 'low', 'Mara Voss', 62, 53],
  ['Kestrel Outfitters', 'retail', 'high', null, 230, 2],
  ['Ironbark Systems', 'saas', 'medium', 'Priya Nair', 150, 15],
  ['Harbor & Pine', 'retail', 'low', 'Jonas Eke', 90, 88],
  ['Vantage Rail', 'logistics', 'medium', 'Mara Voss', 4100, 21],
  ['Aster Diagnostics', 'health', 'medium', null, 520, 27],
  ['Copperline Credit', 'fintech', 'high', 'Priya Nair', 700, 5],
  ['Loomwork', 'saas', 'high', 'Jonas Eke', 210, 8],
  ['Bluegate Shipping', 'logistics', 'low', null, 330, 59],
  ['Primrose Pharmacies', 'health', 'low', 'Mara Voss', 1900, 45],
  ['Stackwell', 'saas', 'medium', 'Mara Voss', 77, 11],
  ['Ardent Capital', 'fintech', 'medium', null, 140, 33],
  ['Marlow Home Goods', 'retail', 'medium', 'Priya Nair', 1020, 14],
  ['Switchyard Freight', 'logistics', 'high', 'Jonas Eke', 2600, 7],
  ['Nimbus Forms', 'saas', 'low', 'Priya Nair', 33, 72],
  ['Wellspring Dental', 'health', 'high', 'Mara Voss', 180, 1],
  ['Taproot Finance', 'fintech', 'low', 'Jonas Eke', 410, 38],
  ['Foxglove Boutiques', 'retail', 'high', 'Mara Voss', 260, 10],
] as const satisfies readonly (readonly [string, Industry, Intent, string | null, number, number])[]

const PROSPECTS: readonly Prospect[] = SOURCE.map(
  ([company, industry, intent, owner, size, touched], i) => ({
    id: `prospect-${i}`,
    company,
    industry,
    intent,
    owner: owner ?? 'Unassigned',
    group: owner === null ? 'unassigned' : owner === ME ? 'mine' : 'team',
    size,
    touched,
  }),
)

const INDUSTRY_LABELS = {
  saas: 'SaaS',
  fintech: 'Fintech',
  health: 'Health',
  retail: 'Retail',
  logistics: 'Logistics',
} as const

const WINDOW_DAYS = { '7d': 7, '30d': 30, '90d': 90 } as const

const store = defineControls({
  id: 'kit-prospects',
  scope: 'page',
  fields: {
    intent: field
      .enum(['any', 'high', 'medium', 'low'], 'any')
      .labels({ any: 'Any intent', high: 'High', medium: 'Medium', low: 'Low' }),
    owner: field
      .enum(['all', 'mine', 'unassigned'], 'all')
      .labels({ all: 'All', mine: 'Mine', unassigned: 'Unassigned' }),
    day: field.string(''),
    table: field.composite(
      tableCodec(
        col<Prospect>().codec(
          { company: 'entity', industry: 'text', intent: 'status', owner: 'text', size: 'number' },
          { defaults: { pageSize: 10 } },
        ),
      ),
    ),
  },
  widgets: {
    prospects: {
      q: field.string(''),
      industry: field
        .enum(['any', 'saas', 'fintech', 'health', 'retail', 'logistics'], 'any')
        .labels({ any: 'Any industry', ...INDUSTRY_LABELS }),
    },
    reach: {
      window: field
        .range({ presets: ['7d', '30d', '90d'], fallback: '90d' })
        .labels({ '7d': '7D', '30d': '30D', '90d': '90D' }),
    },
    visits: {
      day: field.string(''),
      tone: field
        .enum(['chart-1', 'chart-2', 'chart-3'], 'chart-1')
        .labels({ 'chart-1': 'Blue', 'chart-2': 'Orange', 'chart-3': 'Teal' }),
    },
  },
})

/** A control no built-in form draws: the swatch picker, bound to the home's state and named by its label. */
const swatch = defineControlKind<SwatchToken>({
  id: 'swatch',
  render: (bind, { label, options }) => (
    <SwatchPicker {...bind} aria-label={label} display="menu" options={options} />
  ),
})

type Filters = {
  q: string
  industry: 'any' | Industry
  window: keyof typeof WINDOW_DAYS
  intent: 'any' | Intent
  owner: 'all' | 'mine' | 'unassigned'
}

/** The rows every filter keeps but `skip`: what a counted tile or tab counts, so it never counts its own choice away. */
function keep(filters: Filters, skip?: 'intent' | 'owner'): Prospect[] {
  const needle = filters.q.trim().toLowerCase()
  return PROSPECTS.filter(
    (row) =>
      row.company.toLowerCase().includes(needle) &&
      (filters.industry === 'any' || row.industry === filters.industry) &&
      row.touched <= WINDOW_DAYS[filters.window] &&
      (skip === 'intent' || filters.intent === 'any' || row.intent === filters.intent) &&
      (skip === 'owner' || filters.owner === 'all' || row.group === filters.owner),
  )
}

const p = col<Prospect>()

function ProspectsPanel(): ReactElement {
  const format = useFormat()
  const [q] = store.widget.prospects.q.use()
  const [industry] = store.widget.prospects.industry.use()
  const [span] = store.widget.reach.window.use()
  const [intent] = store.field.intent.use()
  const [owner] = store.field.owner.use()
  const [day] = store.field.day.use()
  const filters: Filters = {
    q,
    industry,
    window: span.preset,
    intent,
    owner,
  }
  const rows = keep(filters)
  const ownerFacets = [
    { value: 'all' as const, count: keep(filters, 'owner').length },
    ...facetCounts(keep(filters, 'owner'), (row) => (row.group === 'team' ? undefined : row.group)),
  ]
  const intentRows = keep(filters, 'intent')
  const unassigned = (level: Intent): number =>
    intentRows.filter((row) => row.intent === level && row.group === 'unassigned').length
  const table = useDataTable({
    id: 'kit-prospects-companies',
    label: 'Prospects',
    columns: [
      p.entity('company', {
        header: 'Company',
        sub: (row) => `${format.number(row.size)} people`,
      }),
      p.text('industry', { header: 'Industry', priority: 2 }),
      p.status('intent', {
        header: 'Intent',
        options: ['high', 'medium', 'low'],
        labels: { high: 'High', medium: 'Medium', low: 'Low' },
        tone: (value) => (value === 'high' ? 'good' : value === 'medium' ? 'warn' : 'bad'),
      }),
      p.text('owner', { header: 'Owner', priority: 2 }),
      p.number('size', { header: 'Size', priority: 3 }),
    ],
    data: rows,
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
    state: store.field.table,
    pager: 'pages',
    pageSizes: [10, 20, 50],
  })
  return (
    <DataPanel
      title="Prospects"
      subtitle={[`${PROSPECTS.length} companies`, `${rows.length} in view`]}
      controls={filterSlot([spec(store.widget.reach.window, 'Window', { as: 'segmented' })])}
      tiles={frameTiles(
        spec(store.field.intent, 'Intent', {
          options: [
            { value: 'high', label: 'High' },
            { value: 'medium', label: 'Medium' },
            { value: 'low', label: 'Low' },
          ],
          facets: facetCounts(intentRows, (row) => row.intent),
        }),
        {
          tones: { high: 'good', medium: 'warn', low: 'bad' },
          notes: {
            high: `${unassigned('high')} unassigned`,
            medium: `${unassigned('medium')} unassigned`,
            low: `${unassigned('low')} unassigned`,
          },
        },
      )}
      tabs={frameTabs(spec(store.field.owner, 'Owner', { facets: ownerFacets }))}
      toolbar={filterSlot([
        spec(store.widget.prospects.q, 'Search', { as: 'search' }),
        spec(store.widget.prospects.industry, 'Industry'),
      ])}
      phase="ready"
      empty={rows.length === 0 ? { cause: 'No company matches these filters.' } : null}
      bodySize={{ rows: 10 }}
      body={() => <DataTable table={table} />}
      footer={{
        line: [`${rows.length} of ${PROSPECTS.length} companies`, 'last touch in the window'],
        end: { label: 'Report', value: day === '' ? 'today' : day },
      }}
    />
  )
}

type Visit = { at: Date; visits: number }

const DAY_MS = 86_400_000

/** Fourteen days ending on `day` (an ISO day; '' is today), a deterministic series so a step shows a different shape. */
function visitsEnding(day: string): Visit[] {
  const end = day === '' ? new Date() : new Date(`${day}T12:00:00Z`)
  const base = Math.floor(end.getTime() / DAY_MS)
  return Array.from({ length: 14 }, (_, i) => {
    const n = base - 13 + i
    return {
      at: new Date(n * DAY_MS),
      visits: 400 + Math.round(Math.sin(n / 2.3) * 90) + (n % 7) * 12,
    }
  })
}

function VisitsCard(): ReactElement {
  const [day] = store.widget.visits.day.use()
  const [tone] = store.widget.visits.tone.use()
  const data = visitsEnding(day)
  const last = data.at(-1)
  return (
    <ChartCard
      title="Site visits"
      height="short"
      controls={filterSlot([
        spec(store.widget.visits.day, 'Day', { as: 'date-stepper' }),
        spec(store.widget.visits.tone, 'Color', { as: swatch }),
      ])}
      phase="ready"
      figure={{ value: last?.visits ?? null, unit: 'visits', period: 'on the last day' }}
      chart={(box) => (
        <CartesianChart
          label="Site visits per day"
          height={box.height}
          data={data}
          x={{ value: (d) => d.at }}
          series={[
            {
              mark: 'line',
              key: 'visits',
              label: 'Visits',
              color: { light: `var(--basalt-${tone})`, dark: `var(--basalt-${tone})` },
              y: (d) => d.visits,
            },
          ]}
        />
      )}
    />
  )
}

function ProspectsRoute(): ReactElement {
  return (
    <Page area="kit-prospects">
      <PageBar
        controls={filterSlot([spec(store.field.day, 'Day', { as: 'date-stepper', unit: 'week' })])}
      />
      <ProspectsPanel />
      <VisitsCard />
    </Page>
  )
}

export const Route = createFileRoute('/kit/prospects')({
  staticData: { title: 'Prospects' },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: ProspectsRoute,
})
