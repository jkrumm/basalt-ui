/**
 * Who: the merchandising lead, every Monday. Question: which products miss their guardrails (weekly sales target,
 * margin floor, discount ceiling) over the range, and did promotions buy revenue at a loss? Figures: revenue against
 * the weeks before, profit, the KPI status per product, and each promo week that lost money.
 */
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { BASALT } from 'basalt-ui/tokens'
import { createFormat, useControl } from 'basalt-ui'
import { DataPanel } from 'basalt-ui/cards'
import type { Delta, FrameStrip, LegendEntry } from 'basalt-ui/cards'
import { filterSlot, spec } from 'basalt-ui/controls'
import { shotState } from 'basalt-ui/data'
import { Page } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, TableToolbar, tableCodec, useDataTable } from 'basalt-ui/table'
import type { Tone } from 'basalt-ui/table'
import { DeltaBadge } from 'basalt-ui/ui/badge'
import { Plus } from 'lucide-react'
import type { ReactElement } from 'react'
import { AS_OF, RANGE_WEEKS, score } from '../../../demo/reach-product-kpis'
import type { ScoredProduct, Verdict, WeekMark } from '../../../demo/reach-product-kpis'
import { productKpisQuery } from '../../../queries/reach-product-kpis'

const format = createFormat()
const usd = (n: number): string =>
  format.money(n, 'USD', { notation: 'compact', maximumFractionDigits: 1 })
const signed = (n: number): string =>
  format.percent(n, { signDisplay: 'exceptZero', maximumFractionDigits: 1 })
const share = (n: number): string => format.percent(n, { maximumFractionDigits: 1 })
const day = (iso: string): string => format.date(new Date(`${iso}T12:00:00Z`), 'short')
const dayOfYear = (iso: string): string =>
  format.date(new Date(`${iso}T12:00:00Z`), 'short', { year: undefined })

const VERDICT_LABELS: Readonly<Record<Verdict, string>> = {
  'on-track': 'On track',
  'at-risk': 'At risk',
  'off-track': 'Off track',
}

/** A week's word in a walked reading: short, so it and its day fit the reading's fixed column. */
const MARK_WORDS: Readonly<Record<WeekMark, string>> = {
  promo: 'Promo',
  loss: 'Loss',
  target: 'Met',
  quiet: 'Missed',
}

/** A promo week in the info hue, a promo that lost money in the status red, a full-price week at target in green; the rest quiet. */
const MARK_TONES: Readonly<Record<WeekMark, Tone | undefined>> = {
  promo: 'info',
  loss: 'bad',
  target: 'good',
  quiet: undefined,
}
const MARK_LABELS: Readonly<Record<WeekMark, string>> = {
  promo: 'Promo week',
  loss: 'Promo at a loss',
  target: 'At target, full price',
  quiet: 'Under target, full price',
}

function changeOf(now: number, before: number): Delta {
  if (before === 0) return { value: 'New', polarity: 'neutral' }
  return { value: signed((now - before) / before), polarity: 'up-good' }
}

const c = col<ScoredProduct>()

const COLUMNS = [
  c.entity('name', {
    header: 'Product',
    sub: (row) => row.sku,
    subMono: true,
    filter: 'text',
    priority: 1,
  }),
  c.cell('revenue', {
    header: 'Revenue',
    value: (row) => row.revenue,
    text: (v) => usd(v),
    render: (v, row) => (
      <span className="inline-flex items-center gap-2">
        <span className="tabular-nums">{usd(v)}</span>
        <DeltaBadge {...changeOf(v, row.revenueBefore)} />
      </span>
    ),
    align: 'end',
    width: 19,
    priority: 2,
    card: 'value',
  }),
  c.spark('trend', {
    header: 'Revenue by week',
    form: 'area',
    points: (row) => row.weekly,
    compare: (row) => row.weeklyBefore,
    format: usd,
    sentence: (row) => `${row.name}: revenue per week, against the same weeks before`,
    priority: 2,
    card: 'detail',
  }),
  c.cell('profit', {
    header: 'Profit',
    value: (row) => row.profit,
    text: (v) => usd(v),
    render: (v) => <span className="tabular-nums">{usd(v)}</span>,
    tint: (v) => (v < 0 ? 'bad' : undefined),
    align: 'end',
    width: 10,
    priority: 2,
    card: 'detail',
  }),
  c.spark('promo', {
    header: 'Promo weeks',
    info: 'One tick per week, oldest first: a promo week, a promo that lost money, a full-price week at the sales target, or a quiet week under it.',
    form: 'ticks',
    points: (row) =>
      row.marks.map((w) => ({
        tone: MARK_TONES[w.mark],
        label: dayOfYear(w.ending),
        text: MARK_WORDS[w.mark],
      })),
    sentence: (row) =>
      `${row.name}: ${row.marks.filter((w) => w.mark === 'promo' || w.mark === 'loss').length} promo weeks, ${row.marks.filter((w) => w.mark === 'loss').length} at a loss`,
    priority: 2,
    card: 'detail',
  }),
  c.meter('met', {
    header: 'KPI status',
    max: 3,
    segments: (row) =>
      row.checks.map((check) => ({ label: check.label, tone: check.met ? 'good' : 'bad' })),
    verdict: (row) => (row.verdict === null ? undefined : VERDICT_LABELS[row.verdict]),
    sentence: (row) =>
      `${row.name}: ${row.verdict === null ? 'not scored' : VERDICT_LABELS[row.verdict]}, ${row.met} of 3 guardrails met`,
    priority: 1,
    card: 'meta',
  }),
  c.actions([
    { id: 'promote', label: 'Plan a promotion', run: () => undefined },
    {
      id: 'copy-sku',
      label: 'Copy SKU',
      run: (row) => void navigator.clipboard?.writeText(row.sku),
    },
  ]),
]

const store = defineControls({
  id: 'reach-product-kpis',
  scope: 'page',
  fields: {
    table: field.composite(tableCodec(c.codec(COLUMNS, { defaults: { pageSize: 10 } }))),
  },
  widgets: {
    products: {
      range: field
        .enum(['4w', '13w', '26w'], '13w')
        .labels({ '4w': '4W', '13w': '13W', '26w': '26W' }),
    },
    rails: {
      target: field.number({ fallback: 15_000, min: 2_000, max: 40_000, step: 1_000 }),
      floor: field.number({ fallback: 20, min: 0, max: 60, int: true }),
    },
    discount: {
      ceiling: field.number({ fallback: 20, min: 0, max: 50, int: true }),
    },
  },
})

const swatch = (token: string): { light: string; dark: string } => ({ light: token, dark: token })

const LEGEND: readonly LegendEntry[] = [
  { key: 'promo', label: MARK_LABELS.promo, color: swatch('var(--basalt-info)'), swatch: 'bar' },
  { key: 'loss', label: MARK_LABELS.loss, color: swatch(BASALT.bad), swatch: 'bar' },
  { key: 'target', label: MARK_LABELS.target, color: swatch(BASALT.good), swatch: 'bar' },
  { key: 'now', label: 'This period', color: swatch(BASALT.ink), swatch: 'solid' },
  { key: 'before', label: 'Weeks before', color: swatch(BASALT.inkMuted), swatch: 'solid' },
]

/** Four figures over the scored rows: revenue and profit against the weeks before, and the two counts that need a hand. */
function stripOf(rows: readonly ScoredProduct[] | undefined): FrameStrip {
  const selling = rows?.filter((r) => r.state === 'selling') ?? []
  const revenue = selling.reduce((t, r) => t + r.revenue, 0)
  const before = selling.reduce((t, r) => t + r.revenueBefore, 0)
  const profit = selling.reduce((t, r) => t + r.profit, 0)
  const marks = selling.flatMap((r) => r.marks)
  const promos = marks.filter((w) => w.mark === 'promo' || w.mark === 'loss').length
  const ready = rows !== undefined
  return [
    {
      label: 'Revenue',
      value: ready ? usd(revenue) : null,
      delta: ready ? changeOf(revenue, before) : { value: '', polarity: 'neutral' },
      sub: ready ? `was ${usd(before)}` : '',
    },
    {
      label: 'Profit',
      value: ready ? usd(profit) : null,
      sub: ready ? `${share(revenue === 0 ? 0 : profit / revenue)} margin` : '',
    },
    {
      label: 'Off track',
      value: ready ? selling.filter((r) => r.verdict === 'off-track').length : null,
      sub: ready ? `of ${selling.length} selling products` : '',
    },
    {
      label: 'Promo weeks at a loss',
      value: ready ? marks.filter((w) => w.mark === 'loss').length : null,
      sub: ready ? `of ${promos} promo weeks` : '',
    },
  ]
}

function ProductsPanel(): ReactElement {
  const [range] = useControl(store.widget.products.range)
  const [target] = useControl(store.widget.rails.target)
  const [floor] = useControl(store.widget.rails.floor)
  const [ceiling] = useControl(store.widget.discount.ceiling)
  const [state] = useControl(store.field.table)
  const query = shotState(useQuery(productKpisQuery(range)))
  const rows = query.data?.map((p) => score(p, { target, floor, ceiling }))
  const t = useDataTable({
    id: 'reach-product-kpis',
    label: 'Products',
    columns: COLUMNS,
    data: rows,
    phase: query,
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
    state: store.field.table,
    pager: 'pages',
    pageSizes: [10, 25, 50],
    bodyRows: 10,
    rowState: (row) =>
      row.state === 'selling'
        ? undefined
        : { state: 'muted', text: row.state === 'returned' ? 'Returned' : 'No sales' },
    selection: {
      bulk: [{ id: 'promote', label: 'Plan a promotion', run: () => undefined }],
    },
  })
  const weeks = RANGE_WEEKS[range]
  const scored = rows !== undefined && rows.length > 0 ? rows : undefined
  const count = (verdict: Verdict): string =>
    scored === undefined ? '' : String(scored.filter((r) => r.verdict === verdict).length)
  return (
    <DataPanel
      title="Products"
      subtitle={`${weeks} weeks to ${day(AS_OF)}, vs the ${weeks} before`}
      controls={filterSlot([spec(store.widget.products.range, 'Range', { as: 'segmented' })])}
      actions={[
        { id: 'add', label: 'Add product', icon: Plus, primary: true, run: () => undefined },
      ]}
      strip={stripOf(scored)}
      toolbar={filterSlot([
        spec(store.widget.rails.target, 'Sales target, $ a week', { as: 'slider' }),
        spec(store.widget.rails.floor, 'Margin floor, %', { as: 'slider' }),
        spec(store.widget.discount.ceiling, 'Discount ceiling, %', { as: 'slider' }),
      ])}
      phase={query}
      empty={
        query.data?.length === 0
          ? { cause: 'The catalog holds no products yet. Add one to start scoring it.' }
          : null
      }
      bodySize={{ rows: Math.min(state.request.pageSize ?? 10, 50) + 1 }}
      body={() => (
        <>
          <TableToolbar table={t} views={false} />
          <DataTable table={t} />
        </>
      )}
      legend={LEGEND}
      legendAt="foot"
      footer={{
        line: [`${count('on-track')} on track`, `${count('at-risk')} at risk`],
      }}
    />
  )
}

function ProductKpisRoute(): ReactElement {
  return (
    <Page area="reach-product-kpis">
      <ProductsPanel />
    </Page>
  )
}

export const Route = createFileRoute('/kit/reach/product-kpis')({
  staticData: { title: 'Product KPIs' },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: ProductKpisRoute,
})
