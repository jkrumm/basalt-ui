/**
 * A day matrix (reach-table-types): 21 generated day columns under their month, each header the date
 * over its weekday, today marked, a visit as a tinted cell (done good, booked info, due warn, missed
 * bad; a day without one stays plain) and a paused or closed kitchen as a muted row. A second table
 * replaces a product's value cells with one word while it has no sales. The columns are one module-scope list: the codec of the URL state
 * is read off it, so `group.by`, the sort and the filters name only these columns. Narrow, the table
 * is a list of kitchens with their days behind the tap.
 */
import { createFileRoute } from '@tanstack/react-router'
import { Page, PageBar } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, TableToolbar, tableCodec, useDataTable } from 'basalt-ui/table'
import type { Tone } from 'basalt-ui/table'
import type { IconComponent } from 'basalt-ui'
import { CalendarCheck, Check, CircleAlert, Clock } from 'lucide-react'
import type { ReactElement } from 'react'

type Visit = 'done' | 'booked' | 'due' | 'missed'
type Coverage = 'on-track' | 'due' | 'missed'

type Kitchen = {
  id: string
  kitchen: string
  manager: string
  days: Readonly<Record<string, Visit>>
  booked: number
  coverage: Coverage
  /** Paused: no service while the kitchen is shut for the season. Closed: gone for good. */
  status: 'open' | 'paused' | 'closed'
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const
const MONTHS = ['October', 'November'] as const

/** One generated column per day: 26 October to 15 November 2026. */
type Day = { iso: string; date: string; weekday: string; month: string }
const DAYS: readonly Day[] = Array.from({ length: 21 }, (_, i) => {
  const at = new Date(Date.UTC(2026, 9, 26 + i))
  return {
    iso: at.toISOString().slice(0, 10),
    date: String(at.getUTCDate()),
    weekday: WEEKDAYS[at.getUTCDay()] ?? '',
    month: MONTHS[at.getUTCMonth() - 9] ?? '',
  }
})
const TODAY = '2026-11-06'

const VISIT: Readonly<Record<Visit, { label: string; tone: Tone; icon: IconComponent }>> = {
  done: { label: 'Done', tone: 'good', icon: Check },
  booked: { label: 'Booked', tone: 'info', icon: CalendarCheck },
  due: { label: 'Due', tone: 'warn', icon: Clock },
  missed: { label: 'Missed', tone: 'bad', icon: CircleAlert },
}

const COVERAGE_TONE: Readonly<Record<Coverage, Tone>> = {
  'on-track': 'good',
  due: 'warn',
  missed: 'bad',
}

const NAMES = [
  ['River North Grill', 'Grace Okoye'],
  ['Edgewater Taqueria', 'Victor Hale'],
  ['Lakeview Grill', 'Marcus Bell'],
  ['Loop Café', 'Grace Okoye'],
  ['Hyde Park Café', 'Elena Ruiz'],
  ['Pilsen Taqueria', 'Elena Ruiz'],
  ['Avondale Pizzeria', 'Andre Lewis'],
  ['Fulton Market Grill', 'Dana Whitfield'],
  ['Wicker Park Grill', 'Andre Lewis'],
  ['Andersonville Café', 'Victor Hale'],
  ['Logan Square Deli', 'Dana Whitfield'],
  ['Bridgeport Diner', 'Marcus Bell'],
] as const

/** A kitchen's visits, about one a week, deterministic: past ones done or missed, later ones booked or due. */
function visitsOf(seed: number): Record<string, Visit> {
  const days: Record<string, Visit> = {}
  for (const [index, day] of DAYS.entries()) {
    if ((index * 3 + seed * 5) % 7 !== 0) continue
    const past = day.iso < TODAY
    const turn = (index + seed) % 4
    days[day.iso] = past ? (turn === 0 ? 'missed' : 'done') : turn % 2 === 0 ? 'booked' : 'due'
  }
  return days
}

const KITCHENS: readonly Kitchen[] = NAMES.map(([kitchen, manager], i) => {
  const days = visitsOf(i)
  const visits = Object.values(days)
  const status = i === 5 ? 'paused' : i === 9 ? 'closed' : 'open'
  return {
    id: `k${i + 1}`,
    kitchen,
    manager,
    days: status === 'open' ? days : {},
    booked: status === 'open' ? visits.filter((v) => v === 'booked').length : 0,
    coverage: visits.includes('missed') ? 'missed' : visits.includes('due') ? 'due' : 'on-track',
    status,
  }
})

const c = col<Kitchen>()

/** The one column list: the table draws it and the codec reads its ids, kinds and options off it. */
const columns = [
  c.entity('kitchen', {
    header: 'Kitchen',
    sub: (k) => k.manager,
    filter: 'text',
    width: 'content',
  }),
  ...c.run('day', DAYS, {
    key: (d) => d.iso,
    group: (d) => d.month,
    header: (d) => ({ label: d.date, sub: d.weekday }),
    current: (d) => d.iso === TODAY,
    column: (id, d) =>
      c.cell(id, {
        value: (k) => k.days[d.iso],
        text: (visit) => VISIT[visit].label,
        render: (visit) => {
          const Icon = VISIT[visit].icon
          return (
            // `relative` holds the sr-only label inside the cell; positioned from the shell, it would widen the document.
            <span className="relative inline-flex justify-center" title={VISIT[visit].label}>
              <Icon aria-hidden="true" size={16} />
              <span className="sr-only">{VISIT[visit].label}</span>
            </span>
          )
        },
        tint: (visit) => VISIT[visit].tone,
        align: 'center',
        width: 3,
        card: 'detail',
        priority: 3,
      }),
  }),
  c.number('booked', { header: 'Booked', footer: 'sum', card: 'meta' }),
  c.status('coverage', {
    header: 'Coverage',
    options: ['on-track', 'due', 'missed'],
    labels: { 'on-track': 'On track', due: 'Due soon', missed: 'Missed' },
    tone: (value) => COVERAGE_TONE[value],
    filter: 'multi',
    card: 'value',
  }),
]

const store = defineControls({
  id: 'kit-day-matrix',
  scope: 'page',
  fields: {
    table: field.composite(
      tableCodec(c.codec(columns, { defaults: { sort: [{ id: 'kitchen', desc: false }] } })),
    ),
  },
})

type Product = { id: string; product: string; revenue: number; orders: number; returned: boolean }

const PRODUCTS: readonly Product[] = [
  { id: 'p1', product: 'Cast iron skillet', revenue: 48_200, orders: 412, returned: false },
  { id: 'p2', product: 'Chef knife', revenue: 0, orders: 0, returned: false },
  { id: 'p3', product: 'Stock pot', revenue: 21_900, orders: 158, returned: false },
  { id: 'p4', product: 'Pasta roller', revenue: 0, orders: 0, returned: true },
  { id: 'p5', product: 'Mandoline', revenue: 9_400, orders: 97, returned: false },
]

const p = col<Product>()
const productColumns = [
  p.entity('product', { header: 'Product' }),
  p.money('revenue', { header: 'Revenue', currency: 'EUR', digits: 0, footer: 'sum' }),
  p.number('orders', { header: 'Orders', footer: 'sum' }),
]

/** A product without sales keeps its name; its figures give way to the one word that explains them. */
function Products(): ReactElement {
  const t = useDataTable({
    id: 'kit-day-matrix-products',
    label: 'Products',
    columns: productColumns,
    data: PRODUCTS,
    getRowId: (product) => product.id,
    mode: { kind: 'client' },
    rowState: (product) =>
      product.revenue > 0
        ? undefined
        : { state: 'muted', text: product.returned ? 'Returned' : 'No sales' },
  })
  return (
    <div data-shot="products">
      <DataTable table={t} />
    </div>
  )
}

function DayMatrixRoute(): ReactElement {
  const t = useDataTable({
    id: 'kit-day-matrix',
    label: 'Service visits',
    columns,
    data: KITCHENS,
    getRowId: (k) => k.id,
    mode: { kind: 'client' },
    state: store.field.table,
    variant: 'grid',
    phone: 'cards',
    rowState: (k) => (k.status === 'open' ? undefined : 'muted'),
    selection: {
      bulk: [{ id: 'remind', label: 'Send reminder', run: () => undefined }],
    },
  })
  return (
    <Page area="kit-day-matrix">
      <PageBar title="Service visits" />
      <TableToolbar table={t} views={false} />
      <div data-shot="day-matrix">
        <DataTable table={t} />
      </div>
      <Products />
    </Page>
  )
}

export const Route = createFileRoute('/kit/day-matrix')({
  staticData: { title: 'Day matrix' },
  component: DayMatrixRoute,
})
