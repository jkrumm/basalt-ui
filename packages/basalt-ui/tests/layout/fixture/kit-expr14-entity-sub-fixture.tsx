/**
 * A bank merchant whose sub line is a 90-character descriptor, at 390 px in both list forms: `phone: 'fields'`
 * and `phone: 'cards'`. `subLines: 'all'` wraps the sub whole; the control table keeps the one truncating line.
 * `data-testid="sub-fields"`, `"sub-cards"`, `"sub-always"` (cards at every width) and `"sub-control"`. At a desktop
 * width the first two are the table again, one line a row. Entry of `table-entity-sub-wrap.layout.test.ts`.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { col } from '../../../src/table/core/kinds'
import { DataTable } from '../../../src/table/parts/data-table'
import { useDataTable } from '../../../src/table/use-data-table'

type Booking = { id: string; name: string; sub: string; a: number; load: number }
const BOOKINGS: readonly Booking[] = [
  {
    id: 'b1',
    name: 'Merchant Berlin',
    sub: 'POS 4711 ALDI SUED FILIALE 0815 BERLIN-MITTE TRANSAKTION 2026-12-08 KARTENZAHLUNG Ref 88213',
    a: 1204,
    load: 40,
  },
]
/** Long enough to need a second line on a list row at a desktop width too. */
const LONG: readonly Booking[] = BOOKINGS.map((b) => ({ ...b, sub: `${b.sub} ${b.sub}` }))
const c = col<Booking>()

function Table({
  id,
  phone,
  wrap,
  cardsBelow,
}: {
  id: string
  phone: 'cards' | 'fields'
  wrap: boolean
  cardsBelow?: 'always'
}): ReactElement {
  const table = useDataTable<Booking>({
    id,
    label: 'Bookings',
    columns: [
      c.entity('name', {
        header: 'Merchant',
        sub: (r) => r.sub,
        ...(wrap && { subLines: 'all' as const }),
      }),
      c.number('a', { header: 'Alpha', digits: 0 }),
      c.meter('load', { header: 'Load', max: 100, card: 'value' }),
    ],
    data: cardsBelow === undefined ? BOOKINGS : LONG,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    phone,
    ...(cardsBelow !== undefined && { cardsBelow }),
  })
  return <DataTable table={table} />
}

function Fixture(): ReactElement {
  return (
    <main className="flex flex-col gap-8 p-4 text-foreground">
      <div data-testid="sub-fields" className="min-w-0">
        <Table id="sub-fields" phone="fields" wrap />
      </div>
      <div data-testid="sub-cards" className="min-w-0">
        <Table id="sub-cards" phone="cards" wrap />
      </div>
      <div data-testid="sub-always" className="min-w-0">
        <Table id="sub-always" phone="cards" cardsBelow="always" wrap />
      </div>
      <div data-testid="sub-control" className="min-w-0">
        <Table id="sub-control" phone="fields" wrap={false} />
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
