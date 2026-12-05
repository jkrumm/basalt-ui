/**
 * The start page's body: the demo company at a glance, built from the kit. A part links to the page
 * that shows it in full, where one does.
 */
import { plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { Link, linkOptions } from '@tanstack/react-router'
import { useFormat } from 'basalt-ui'
import {
  applyMove,
  BarList,
  Board,
  DataPanel,
  EventList,
  KanbanCard,
  StatCell,
  StatGroup,
} from 'basalt-ui/cards'
import { Bars, ChartCard, useChartFocus } from 'basalt-ui/charts'
import { CardGrid, Section } from 'basalt-ui/page'
import { navTarget } from 'basalt-ui/router'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import { BASALT } from 'basalt-ui/tokens'
import { buttonVariants } from 'basalt-ui/ui/button'
import { drag } from 'basalt-ui/ui/sortable-list'
import { ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { useFixture } from '../fixture'
import {
  BASELINE,
  NOTES,
  ORDER_LABELS,
  ORDER_STATES,
  ORDER_TONE,
  ORDERS,
  PARTS,
  SUPPLIERS,
  supplierOf,
  TODAY,
} from '../ref-inventory'
import type { Order, Part, Plan } from '../ref-inventory'

const DAY = 86_400_000
const WEEK = 7 * DAY

const NEUTRAL = { light: BASALT.inkMuted, dark: BASALT.inkMuted }
const ACCENT = { light: BASALT.brand, dark: BASALT.brand }

const partsHref = navTarget(linkOptions({ to: '/ref/parts' }))
const chartsHref = navTarget(linkOptions({ to: '/charts' }))
const ledgerHref = navTarget(linkOptions({ to: '/table' }))
const boardLink = linkOptions({ to: '/kit/board' })
const supplierHref = (id: string) =>
  navTarget(linkOptions({ to: '/ref/suppliers/$id', params: { id } }))

type Week = { start: Date; received: number; open: number }

/** Order value by the week it was placed in, oldest first; the last week ends today. */
const WEEKS: readonly Week[] = Array.from({ length: 10 }, (_, i) => {
  const from = TODAY - (10 - i) * WEEK
  const placed = ORDERS.filter((o) => weekHolds(from, o))
  const sum = (list: readonly Order[]): number => list.reduce((total, o) => total + o.total, 0)
  return {
    start: new Date(from),
    received: sum(placed.filter((o) => o.state === 'received')),
    open: sum(placed.filter((o) => o.state !== 'received')),
  }
})

function weekHolds(from: number, order: Order): boolean {
  const at = Date.parse(order.ordered)
  return at >= from - DAY / 2 && at < from + WEEK - DAY / 2
}

const OPEN_ORDERS: readonly Order[] = ORDERS.filter((o) => o.state !== 'received').toSorted(
  (a, b) => a.due.localeCompare(b.due),
)

const total = (list: readonly { total: number }[]): number =>
  list.reduce((sum, item) => sum + item.total, 0)

const weekTotal = (week: Week): number => week.received + week.open

type Company = {
  parts: readonly Part[]
  orders: readonly Order[]
  weeks: readonly Week[]
}

const COMPANY: Company = { parts: PARTS, orders: OPEN_ORDERS, weeks: WEEKS }

const order = col<Order>()

type Stage = Exclude<Plan, 'No action'>
type Replenishment = { id: string; title: string; sku: string; supplier: string }

const stagesOf = (parts: readonly Part[]): Record<Stage, Replenishment[]> => {
  const at = (plan: Stage): Replenishment[] =>
    parts
      .filter((p) => p.plan === plan)
      .map((p) => ({ id: p.id, title: p.name, sku: p.sku, supplier: p.supplier }))
  return { Reorder: at('Reorder'), 'On order': at('On order'), 'On hold': at('On hold') }
}

export function StartCompany(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const query = useFixture<Company>(['start'], COMPANY, { parts: [], orders: [], weeks: [] })
  const data = query.data
  const eur = (value: number): string => f.money(value, 'EUR', { maximumFractionDigits: 0 })

  const focus = useChartFocus(data?.weeks, {
    announce: (w) => `${f.date(w.start)}: ${eur(weekTotal(w))}`,
  })

  const stockValue = data?.parts.reduce((sum, p) => sum + p.value, 0) ?? null
  const short = data?.parts.filter((p) => p.stock !== 'in-stock').length ?? null
  const out = data?.parts.filter((p) => p.stock === 'out').length ?? 0
  const openValue = data === undefined ? null : total(data.orders)
  const onTime = SUPPLIERS.reduce((sum, s) => sum + s.onTime, 0) / SUPPLIERS.length
  const worst = SUPPLIERS.reduce((low, s) => (s.onTime < low.onTime ? s : low))
  const worstName = worst.name
  const worstShare = f.percent(worst.onTime, { digits: 0 })
  const partCount = data?.parts.length ?? 0
  const orderCount = data?.orders.length ?? 0
  const late = data?.orders.filter((o) => Date.parse(o.due) < TODAY - DAY / 2).length ?? 0
  // A supplier under four deliveries in five on time is weak.
  const weak = SUPPLIERS.filter((s) => s.onTime < 0.8).length
  const stockChange = stockValue === null ? 0 : stockValue / BASELINE.stockValue - 1

  const recent = data?.weeks.slice(-5).reduce((sum, w) => sum + weekTotal(w), 0) ?? 0
  const before = data?.weeks.slice(0, 5).reduce((sum, w) => sum + weekTotal(w), 0) ?? 0

  const table = useDataTable<Order>({
    id: 'start-orders',
    label: t`Open orders`,
    columns: [
      order.entity('number', {
        header: t`Order`,
        href: (o) => supplierHref(o.supplierId),
        mono: true,
      }),
      order.text('supplierId', {
        header: t`Supplier`,
        labels: Object.fromEntries(SUPPLIERS.map((s) => [s.id, s.name])),
      }),
      order.status('state', {
        header: t`State`,
        options: ORDER_STATES,
        labels: Object.fromEntries(ORDER_STATES.map((s) => [s, ORDER_LABELS[s]])) as Record<
          Order['state'],
          string
        >,
        tone: (s) => ORDER_TONE[s],
      }),
      order.countdown('due', { header: t`Due` }),
      order.money('total', { header: t`Total`, currency: 'EUR', footer: 'sum' }),
    ],
    data: data?.orders,
    phase: query,
    getRowId: (o) => o.id,
    mode: { kind: 'client' },
    now: TODAY,
    phone: 'cards',
    empty: { cause: t`No order is open.` },
  })

  const [moved, setMoved] = useState<Record<Stage, Replenishment[]> | null>(null)
  const stages = moved ?? stagesOf(data?.parts ?? PARTS)

  const open = (label: string, href: typeof partsHref) =>
    [{ id: 'open', label, icon: ArrowUpRight, href }] as const

  return (
    <>
      <StatGroup variant="strip" label={t`Company figures`}>
        <StatCell
          phase={query}
          href={partsHref}
          title={t`Stock value`}
          value={stockValue === null ? null : eur(stockValue)}
          delta={{
            value: f.percent(stockChange, { digits: 1, signed: true }),
            polarity: 'neutral',
            label: t`vs 30 days ago`,
          }}
        />
        <StatCell
          phase={query}
          href={partsHref}
          title={t`Parts short`}
          value={short}
          status={{ tone: 'bad', label: plural(out, { one: '# out', other: '# out' }) }}
          sub={t`of ${partCount} parts`}
        />
        <StatCell
          phase={query}
          title={t`Open order value`}
          value={
            openValue === null
              ? null
              : f.money(openValue, 'EUR', { notation: 'compact', maximumFractionDigits: 1 })
          }
          status={{
            tone: 'bad',
            label: plural(late, { one: '# late', other: '# late' }),
          }}
          sub={t`in ${orderCount} orders`}
        />
        <StatCell
          phase={query}
          href={supplierHref(worst.id)}
          title={t`On-time deliveries`}
          value={f.percent(onTime, { digits: 0 })}
          status={{ tone: 'warn', label: plural(weak, { one: '# weak', other: '# weak' }) }}
          sub={t`${worstName} at ${worstShare}`}
        />
      </StatGroup>
      <CardGrid min="regular">
        <ChartCard
          phase={query}
          title={t`Purchase orders`}
          subtitle={t`value by week placed`}
          actions={open(t`Charts`, chartsHref)}
          figure={
            data === undefined
              ? undefined
              : {
                  value: eur(recent),
                  period: t`last 5 weeks`,
                  delta: {
                    value: f.percent(before === 0 ? 0 : recent / before - 1, {
                      digits: 0,
                      signed: true,
                    }),
                    polarity: 'neutral',
                    label: t`vs prior 5 weeks`,
                  },
                }
          }
          chart={(box) =>
            data === undefined ? null : (
              <Bars
                label={t`Order value by week, received and open`}
                data={data.weeks}
                focus={focus}
                x={{ value: (w) => w.start }}
                series={[
                  {
                    mark: 'bar',
                    key: 'received',
                    label: t`Received`,
                    color: NEUTRAL,
                    y: (w) => w.received,
                    format: eur,
                  },
                  {
                    mark: 'bar',
                    key: 'open',
                    label: t({ message: 'Open', context: 'purchase order' }),
                    color: ACCENT,
                    y: (w) => w.open,
                    format: eur,
                  },
                ]}
                height={box.height}
              />
            )
          }
        />
        <BarList
          title={t`Supplier punctuality`}
          subtitle={t`on time, last 12 months`}
          phase={query}
          max={100}
          bodyRows={SUPPLIERS.length}
          format={(v) => f.percent(v / 100, { digits: 0 })}
          items={SUPPLIERS.toSorted((a, b) => a.onTime - b.onTime).map((s) => ({
            key: s.id,
            label: s.name,
            value: Math.round(s.onTime * 100),
            secondary: plural(s.leadDays, { one: '# day lead', other: '# days lead' }),
            href: supplierHref(s.id),
          }))}
        />
      </CardGrid>
      <CardGrid min="regular">
        <DataPanel
          title={t`Open orders`}
          subtitle={t`soonest due first`}
          phase={query}
          actions={open(t`Ledger`, ledgerHref)}
          bodySize={{ rows: 9 }}
          body={() => (
            <DataTable
              table={table}
              height="fill"
              focus={{
                focus,
                holds: (row: Order, week: Week) => weekHolds(week.start.getTime(), row),
              }}
            />
          )}
        />
        <EventList
          title={t`Latest notes`}
          now={TODAY}
          phase={query}
          bodyRows={10}
          pageSize={10}
          items={NOTES.slice(0, 10).map((n) => ({
            id: n.id,
            at: Date.parse(n.updated),
            actor: n.author,
            title: n.title,
            chips: [supplierOf(n.supplierId)?.name ?? n.supplier],
            href: supplierHref(n.supplierId),
          }))}
        />
      </CardGrid>
      <Section
        title={t`Replenishment`}
        summary={t`drag a part to change its plan`}
        controls={{
          kind: 'controls-slot',
          count: 1,
          render: () => (
            <Link {...boardLink} className={buttonVariants({ size: 'sm' })}>
              <ArrowUpRight />
              {t`Board`}
            </Link>
          ),
        }}
      >
        <Board
          label={t`Parts by replenishment plan`}
          columns={[
            { id: 'Reorder', label: t`Reorder`, tone: 'warn' },
            { id: 'On order', label: t`On order`, tone: 'info' },
            { id: 'On hold', label: t`On hold`, tone: 'neutral' },
          ]}
          items={stages}
          drag={drag}
          onMove={(m) => setMoved(applyMove(stages, m))}
          card={(part, move) => (
            <KanbanCard
              id={part.id}
              title={part.title}
              href={partsHref}
              meta={[`${part.sku} · ${part.supplier}`]}
              move={move}
            />
          )}
        />
      </Section>
    </>
  )
}
