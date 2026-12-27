/**
 * Who: the merchandising lead, every Monday. Question: which products miss their guardrails (weekly sales target,
 * margin floor, discount ceiling) over the range, and did promotions buy revenue at a loss? Figures: revenue against
 * the weeks before, profit, the KPI status per product, and each promo week that lost money.
 */
import { msg } from '@lingui/core/macro'
import type { MessageDescriptor } from '@lingui/core'
import { useLingui } from '@lingui/react/macro'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { BASALT } from 'basalt-ui/tokens'
import { createFormat, useControl } from 'basalt-ui'
import { DataPanel } from 'basalt-ui/cards'
import type { Delta, FrameStrip, LegendEntry } from 'basalt-ui/cards'
import { filters, filter } from 'basalt-ui/controls'
import { shotState } from 'basalt-ui/data'
import { Page } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, TableToolbar, tableCodec, useDataTable } from 'basalt-ui/table'
import type { Tone } from 'basalt-ui/table'
import { Package, Plus } from 'lucide-react'
import type { ReactElement } from 'react'
import { label } from '../../../demo/i18n'
import { RANGE_CODES } from '../../../demo/untranslated'
import { AS_OF, RANGE_WEEKS, score } from '../../../demo/reach-product-kpis'
import type { ScoredProduct, Verdict, WeekMark } from '../../../demo/reach-product-kpis'
import { productKpisQuery } from '../../../queries/reach-product-kpis'
import { unwired } from '../../../demo/unwired'

/** What `useLingui` gives: the message tag of the active language. */
type Translate = ReturnType<typeof useLingui>['t']

const format = createFormat()
const usd = (n: number): string =>
  format.money(n, 'USD', { notation: 'compact', maximumFractionDigits: 1 })
const signed = (n: number): string =>
  format.percent(n, { signDisplay: 'exceptZero', maximumFractionDigits: 1 })
const share = (n: number): string => format.percent(n, { maximumFractionDigits: 1 })
const day = (iso: string): string => format.date(new Date(`${iso}T12:00:00Z`), 'short')
const dayOfYear = (iso: string): string =>
  format.date(new Date(`${iso}T12:00:00Z`), 'short', { year: undefined })

const VERDICT_LABELS: Readonly<Record<Verdict, MessageDescriptor>> = {
  'on-track': msg`On track`,
  'at-risk': msg`At risk`,
  'off-track': msg`Off track`,
}

/** A week's word in a walked reading: short, so it and its day fit the reading's fixed column. */
const MARK_WORDS: Readonly<Record<WeekMark, MessageDescriptor>> = {
  promo: msg`Promo`,
  loss: msg`Loss`,
  target: msg`Met`,
  quiet: msg`Missed`,
}

/** A promo week in the info hue, a promo that lost money in the status red, a full-price week at target in green; the rest quiet. */
const MARK_TONES: Readonly<Record<WeekMark, Tone | undefined>> = {
  promo: 'info',
  loss: 'bad',
  target: 'good',
  quiet: undefined,
}
const MARK_LABELS: Readonly<Record<WeekMark, MessageDescriptor>> = {
  promo: msg`Promo week`,
  loss: msg`Promo at a loss`,
  target: msg`At target, full price`,
  quiet: msg`Under target, full price`,
}

function changeOf(t: Translate, now: number, before: number): Delta {
  if (before === 0) return { value: t(msg`New`), polarity: 'neutral' }
  return { value: signed((now - before) / before), polarity: 'up-good' }
}

const c = col<ScoredProduct>()

/** The columns, a function of `t`: called once for the codec (which reads no label) and once per render for the table. */
function columnsFor(t: Translate) {
  return [
    c.entity('name', {
      header: t(msg`Product`),
      icon: () => Package,
      stacked: true,
      sub: (row) => row.sku,
      subMono: true,
      filter: 'text',
      priority: 1,
    }),
    c.money('revenue', {
      header: t(msg`Revenue`),
      currency: 'USD',
      compact: true,
      delta: (row) => changeOf(t, row.revenue, row.revenueBefore),
      priority: 2,
      card: 'value',
    }),
    c.spark('trend', {
      header: t(msg`Revenue by week`),
      form: 'area',
      points: (row) => row.weekly,
      compare: (row) => row.weeklyBefore,
      format: usd,
      sentence: (row) => t(msg`${row.name}: revenue per week, against the same weeks before`),
      priority: 2,
      card: 'detail',
    }),
    c.cell('profit', {
      header: t(msg`Profit`),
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
      header: t(msg`Promo weeks`),
      info: t(
        msg`One tick per week, oldest first: a promo week, a promo that lost money, a full-price week at the sales target, or a quiet week under it.`,
      ),
      form: 'ticks',
      points: (row) =>
        row.marks.map((w) => ({
          tone: MARK_TONES[w.mark],
          label: dayOfYear(w.ending),
          text: t(MARK_WORDS[w.mark]),
        })),
      sentence: (row) =>
        t(
          msg`${row.name}: ${row.marks.filter((w) => w.mark === 'promo' || w.mark === 'loss').length} promo weeks, ${row.marks.filter((w) => w.mark === 'loss').length} at a loss`,
        ),
      priority: 2,
      card: 'detail',
    }),
    c.meter('met', {
      header: t(msg`KPI status`),
      max: 3,
      segments: (row) =>
        row.checks.map((check) => ({ label: t(check.label), tone: check.met ? 'good' : 'bad' })),
      verdict: (row) => (row.verdict === null ? undefined : t(VERDICT_LABELS[row.verdict])),
      sentence: (row) =>
        row.verdict === null
          ? t(msg`${row.name}: not scored, ${row.met} of 3 guardrails met`)
          : t(msg`${row.name}: ${t(VERDICT_LABELS[row.verdict])}, ${row.met} of 3 guardrails met`),
      priority: 1,
      card: 'meta',
    }),
    c.actions([
      { id: 'promote', label: t(msg`Plan a promotion`), run: unwired },
      {
        id: 'copy-sku',
        label: t(msg`Copy SKU`),
        run: (row) => void navigator.clipboard?.writeText(row.sku),
      },
    ]),
  ]
}

const store = defineControls({
  id: 'reach-product-kpis',
  scope: 'page',
  fields: {
    table: field.composite(
      tableCodec(
        c.codec(
          columnsFor(() => ''),
          { defaults: { pageSize: 10 } },
        ),
      ),
    ),
  },
  widgets: {
    products: {
      range: field.enum(['4w', '13w', '26w'], '13w').labels(RANGE_CODES),
    },
    rails: {
      target: field.number({ fallback: 15_000, min: 2_000, max: 40_000, step: 1_000 }),
      floor: field.number({ fallback: 20, min: 0, max: 60, int: true }),
      ceiling: field.number({ fallback: 20, min: 0, max: 50, int: true }),
    },
  },
})

const swatch = (token: string): { light: string; dark: string } => ({ light: token, dark: token })

const legendOf = (t: Translate): readonly LegendEntry[] => [
  { key: 'promo', label: t(MARK_LABELS.promo), color: swatch('var(--basalt-info)'), swatch: 'bar' },
  { key: 'loss', label: t(MARK_LABELS.loss), color: swatch(BASALT.bad), swatch: 'bar' },
  { key: 'target', label: t(MARK_LABELS.target), color: swatch(BASALT.good), swatch: 'bar' },
  { key: 'now', label: t(msg`This period`), color: swatch(BASALT.ink), swatch: 'solid' },
  { key: 'before', label: t(msg`Weeks before`), color: swatch(BASALT.inkMuted), swatch: 'solid' },
]

/** Four figures over the scored rows: revenue and profit against the weeks before, and the two counts that need a hand. */
function stripOf(t: Translate, rows: readonly ScoredProduct[] | undefined): FrameStrip {
  const selling = rows?.filter((r) => r.state === 'selling') ?? []
  const revenue = selling.reduce((total, r) => total + r.revenue, 0)
  const before = selling.reduce((total, r) => total + r.revenueBefore, 0)
  const profit = selling.reduce((total, r) => total + r.profit, 0)
  const marks = selling.flatMap((r) => r.marks)
  const promos = marks.filter((w) => w.mark === 'promo' || w.mark === 'loss').length
  const ready = rows !== undefined
  return [
    {
      label: t(msg`Revenue`),
      value: ready ? usd(revenue) : null,
      delta: ready ? changeOf(t, revenue, before) : { value: '', polarity: 'neutral' },
      sub: ready ? t(msg`was ${usd(before)}`) : '',
    },
    {
      label: t(msg`Profit`),
      value: ready ? usd(profit) : null,
      sub: ready ? t(msg`${share(revenue === 0 ? 0 : profit / revenue)} margin`) : '',
    },
    {
      label: t(msg`Off track`),
      value: ready ? selling.filter((r) => r.verdict === 'off-track').length : null,
      sub: ready ? t(msg`of ${selling.length} selling products`) : '',
    },
    {
      label: t(msg`Promo weeks at a loss`),
      value: ready ? marks.filter((w) => w.mark === 'loss').length : null,
      sub: ready ? t(msg`of ${promos} promo weeks`) : '',
    },
  ]
}

function ProductsPanel(): ReactElement {
  const { t } = useLingui()
  const [range] = useControl(store.widget.products.range)
  const [target] = useControl(store.widget.rails.target)
  const [floor] = useControl(store.widget.rails.floor)
  const [ceiling] = useControl(store.widget.rails.ceiling)
  const [state] = useControl(store.field.table)
  const query = shotState(useQuery(productKpisQuery(range)))
  const rows = query.data?.map((p) => score(p, { target, floor, ceiling }))
  const table = useDataTable({
    id: 'reach-product-kpis',
    label: t`Products`,
    columns: columnsFor(t),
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
        : { state: 'muted', text: row.state === 'returned' ? t`Returned` : t`No sales` },
    selection: {
      bulk: [{ id: 'promote', label: t`Plan a promotion`, run: unwired }],
    },
  })
  const weeks = RANGE_WEEKS[range]
  const scored = rows !== undefined && rows.length > 0 ? rows : undefined
  const count = (verdict: Verdict): string =>
    scored === undefined ? '' : String(scored.filter((r) => r.verdict === verdict).length)
  return (
    <DataPanel
      title={t`Products`}
      subtitle={t`${weeks} weeks to ${day(AS_OF)}, vs the ${weeks} before`}
      controls={filters([filter(store.widget.products.range, t`Range`, { as: 'segmented' })])}
      actions={[{ id: 'add', label: t`Add product`, icon: Plus, primary: true, run: unwired }]}
      strip={stripOf(t, scored)}
      toolbar={filters([
        filter(store.widget.rails.target, t`Sales target, $ a week`, { as: 'slider' }),
        filter(store.widget.rails.floor, t`Margin floor, %`, { as: 'slider' }),
        filter(store.widget.rails.ceiling, t`Discount ceiling, %`, { as: 'slider' }),
      ])}
      phase={query}
      empty={
        query.data?.length === 0
          ? { cause: t`The catalog holds no products yet. Add one to start scoring it.` }
          : null
      }
      bodySize={{ rows: Math.min(state.request.pageSize ?? 10, 50) + 1 }}
      body={() => (
        <>
          <TableToolbar table={table} views={false} />
          <DataTable table={table} />
        </>
      )}
      legend={legendOf(t)}
      legendAt="foot"
      footer={{
        line: [t`${count('on-track')} on track`, t`${count('at-risk')} at risk`],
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
  staticData: { title: label(msg`Product KPIs`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: ProductKpisRoute,
})
