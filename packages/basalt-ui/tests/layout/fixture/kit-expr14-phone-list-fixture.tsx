/**
 * The phone list row (`phone: 'cards'`) and the label-and-value grid (`phone: 'fields'`) at 390 px: a
 * room, three figures and a load meter that answers. `data-testid="pl-list"` and `"pl-fields"` are the
 * three tables (`"pl-activate"` is the list row with `onRowActivate`, whose tap navigates) and `"pl-money"`, a money
 * meta value with a long change; `"pl-two-changes"` and `"pl-long-first"` put a second change beside a first meta value,
 * `"pl-long-text"` a plain second value beside a long first one, `"pl-first-change"` a first change beside a plain one. Entry of `table-phone-list.layout.test.ts`.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { col } from '../../../src/table/core/kinds'
import { DataTable } from '../../../src/table/parts/data-table'
import { useDataTable } from '../../../src/table/use-data-table'

type Room = {
  id: string
  name: string
  a: number
  b: number
  c: number
  load: number
  amount: number
}
const ROOMS: readonly Room[] = [
  {
    id: 'r1',
    name: 'Kitchen on the second floor of the annex',
    a: 1204,
    b: 36,
    c: 7,
    load: 40,
    amount: 1250000.5,
  },
  { id: 'r2', name: 'Hall', a: 980, b: 12, c: 3, load: 85, amount: 980.5 },
  { id: 'r3', name: 'Cellar', a: 410, b: 9, c: 1, load: 10, amount: 40.5 },
]
const c = col<Room>()

type Work = { id: string; name: string; state: string; why: string; repo: string; age: number }
const WORK: readonly Work[] = [
  {
    id: 'w1',
    name: 'Retry the failed deploy',
    state: 'run',
    why: 'lead',
    repo: 'basalt-ui',
    age: 4,
  },
]
const w = col<Work>()

/** A work list whose three phone values all named `meta`, the reason written without a dot. */
function WorkTable(): ReactElement {
  const table = useDataTable<Work>({
    id: 'pl-work',
    label: 'Work',
    columns: [
      w.entity('name', { header: 'Work' }),
      w.status('state', {
        header: 'State',
        options: ['run'],
        labels: { run: 'Running' },
        card: 'meta',
      }),
      w.status('why', {
        header: 'Reason',
        options: ['lead'],
        labels: { lead: 'A lead works on it' },
        filter: 'multi',
        dot: false,
        card: 'meta',
      }),
      w.text('repo', { header: 'Project', card: 'meta' }),
      w.number('age', { header: 'Hours', digits: 0, card: 'value' }),
    ],
    data: WORK,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  return <DataTable table={table} />
}

function Table({
  phone,
  id,
  activate,
}: {
  phone: 'cards' | 'fields'
  id: string
  activate?: boolean
}): ReactElement {
  // The activating table holds every figure at priority 2: only the list row, not a tier, leaves one out.
  const pri = activate === true ? ({ priority: 2 } as const) : {}
  const table = useDataTable<Room>({
    id,
    label: 'Rooms',
    columns: [
      c.entity('name', { header: 'Room' }),
      c.number('a', { header: 'Alpha', digits: 0, ...pri }),
      c.number('b', { header: 'Beta', digits: 0, ...pri }),
      c.number('c', { header: 'Gamma', digits: 0, ...pri }),
      c.meter('load', { header: 'Load', max: 100, card: 'value', ...pri }),
    ],
    data: ROOMS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    phone,
    ...(activate === true && { onRowActivate: () => {} }),
  })
  return <DataTable table={table} />
}

/** A money value on the meta line whose change is a long figure. */
function MoneyTable(): ReactElement {
  const table = useDataTable<Room>({
    id: 'pl-money',
    label: 'Amounts',
    columns: [
      c.entity('name', { header: 'Room' }),
      c.money('amount', {
        header: 'Amount',
        currency: 'EUR',
        card: 'meta',
        delta: () => ({ value: '+€12,480.00', polarity: 'up-good' }),
      }),
    ],
    data: ROOMS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    phone: 'cards',
  })
  return <DataTable table={table} />
}

/** Two money meta values that both carry a long change, and a money figure that answers. */
function TwoChangesTable(): ReactElement {
  const table = useDataTable<Room>({
    id: 'pl-two-changes',
    label: 'Two changes',
    columns: [
      c.entity('name', { header: 'Room' }),
      c.money('amount', {
        header: 'Amount',
        currency: 'EUR',
        card: 'meta',
        delta: () => ({ value: '+€12,480.00', polarity: 'up-good' }),
      }),
      c.money('a', {
        header: 'Booked',
        currency: 'EUR',
        card: 'meta',
        delta: () => ({ value: '+€12,480.00', polarity: 'up-good' }),
      }),
      c.money('b', { header: 'Open', currency: 'EUR', card: 'value' }),
    ],
    data: ROOMS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    phone: 'cards',
  })
  return <DataTable table={table} />
}

/** A long first meta value beside a money meta value that carries a long change. */
function LongFirstTable(): ReactElement {
  const table = useDataTable<Room>({
    id: 'pl-long-first',
    label: 'Long first',
    columns: [
      c.entity('id', { header: 'Id' }),
      c.text('name', { header: 'Room', card: 'meta' }),
      c.money('amount', {
        header: 'Amount',
        currency: 'EUR',
        card: 'meta',
        delta: () => ({ value: '+€12,480.00', polarity: 'up-good' }),
      }),
      c.money('b', { header: 'Open', currency: 'EUR', card: 'value' }),
    ],
    data: ROOMS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    phone: 'cards',
  })
  return <DataTable table={table} />
}

/** A long first meta text beside a second value with no change. */
function LongTextTable(): ReactElement {
  const table = useDataTable<Room>({
    id: 'pl-long-text',
    label: 'Long text',
    columns: [
      c.entity('id', { header: 'Id' }),
      c.text('name', { header: 'Room', card: 'meta' }),
      c.money('amount', { header: 'Amount', currency: 'EUR', card: 'meta' }),
      c.number('a', { header: 'Alpha', digits: 0, card: 'value' }),
    ],
    data: ROOMS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    phone: 'cards',
  })
  return <DataTable table={table} />
}

/** A first money value with a change beside a plain second one. */
function FirstChangeTable(): ReactElement {
  const table = useDataTable<Room>({
    id: 'pl-first-change',
    label: 'First change',
    columns: [
      c.entity('id', { header: 'Id' }),
      c.money('amount', {
        header: 'Amount',
        currency: 'EUR',
        card: 'meta',
        delta: () => ({ value: '+€12,480.00', polarity: 'up-good' }),
      }),
      c.text('name', { header: 'Room', card: 'meta' }),
      c.money('b', { header: 'Open', currency: 'EUR', card: 'value' }),
    ],
    data: ROOMS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    phone: 'cards',
  })
  return <DataTable table={table} />
}

/** A second money value whose change is wider than the row has room for. */
function HugeChangeTable(): ReactElement {
  const table = useDataTable<Room>({
    id: 'pl-huge-change',
    label: 'Huge change',
    columns: [
      c.entity('id', { header: 'Id' }),
      c.text('name', { header: 'Room', card: 'meta' }),
      c.money('amount', {
        header: 'Amount',
        currency: 'EUR',
        card: 'meta',
        delta: () => ({
          value: '+€1,234,567,890.00 against the quarter before',
          polarity: 'up-good',
        }),
      }),
      c.money('b', { header: 'Open', currency: 'EUR', card: 'value' }),
    ],
    data: ROOMS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    phone: 'cards',
  })
  return <DataTable table={table} />
}

/** The marketing page's account columns: the name, a stage, the revenue as the answer, and its change on a line of its own. */
type Account = {
  id: string
  name: string
  domain: string
  stage: 'active' | 'risk' | 'trial'
  mrr: number
  change: number | null
}
const ACCOUNTS: readonly Account[] = [
  {
    id: 'a1',
    name: 'Northwind Logistics',
    domain: 'northwind.example',
    stage: 'active',
    mrr: 12480,
    change: 13,
  },
  {
    id: 'a2',
    name: 'Contoso Retail',
    domain: 'contoso.example',
    stage: 'risk',
    mrr: 4210,
    change: -4,
  },
  {
    id: 'a3',
    name: 'Fabrikam',
    domain: 'fabrikam.example',
    stage: 'trial',
    mrr: 980,
    change: null,
  },
  {
    id: 'a4',
    name: 'Adventure Works Germany GmbH',
    domain: 'adventure.example',
    stage: 'active',
    mrr: 26990,
    change: 7,
  },
]
const TONE: Record<Account['stage'], 'good' | 'warn' | 'info'> = {
  active: 'good',
  risk: 'warn',
  trial: 'info',
}
const k = col<Account>()

function MarketTable({ id, meta }: { id: string; meta?: boolean }): ReactElement {
  const card = meta === true ? ({ card: 'meta' } as const) : {}
  const table = useDataTable<Account>({
    id,
    label: 'Accounts',
    columns: [
      k.entity('name', { header: 'Account', sub: (row) => row.domain, stacked: true }),
      k.status('stage', {
        header: 'Stage',
        options: ['active', 'risk', 'trial'],
        labels: { active: 'Active', risk: 'At risk', trial: 'Trial' },
        tone: (value) => TONE[value],
        board: true,
        ...card,
      }),
      k.money('mrr', {
        header: 'Revenue',
        currency: 'EUR',
        per: 'mo',
        digits: 0,
        ...(meta === true && ({ card: 'value' } as const)),
      }),
      k.delta('change', { header: 'vs last month', polarity: 'up-good', unit: '%', ...card }),
      k.actions([{ id: 'risk', label: 'Flag as at risk', enabled: () => true, run: () => {} }]),
    ],
    data: ACCOUNTS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    phone: 'cards',
    selection: { bulk: [{ id: 'active', label: 'Mark active', run: () => {} }] },
  })
  return <DataTable table={table} />
}

function Fixture(): ReactElement {
  return (
    <main className="flex flex-col gap-8 p-4 text-foreground">
      <div data-testid="pl-list" className="min-w-0">
        <Table id="pl-list" phone="cards" />
      </div>
      <div data-testid="pl-activate" className="min-w-0">
        <Table id="pl-activate" phone="cards" activate />
      </div>
      <div data-testid="pl-work" className="min-w-0">
        <WorkTable />
      </div>
      <div data-testid="pl-fields" className="min-w-0">
        <Table id="pl-fields" phone="fields" />
      </div>
      <div data-testid="pl-money" className="min-w-0">
        <MoneyTable />
      </div>
      <div data-testid="pl-two-changes" className="min-w-0">
        <TwoChangesTable />
      </div>
      <div data-testid="pl-long-first" className="min-w-0">
        <LongFirstTable />
      </div>
      <div data-testid="pl-long-text" className="min-w-0">
        <LongTextTable />
      </div>
      <div data-testid="pl-first-change" className="min-w-0">
        <FirstChangeTable />
      </div>
      <div data-testid="pl-huge-change" className="min-w-0">
        <HugeChangeTable />
      </div>
      <div data-testid="pl-market" className="min-w-0 px-5">
        <MarketTable id="pl-market" />
      </div>
      <div data-testid="pl-accounts" className="min-w-0 px-5">
        <MarketTable id="pl-accounts" meta />
      </div>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
