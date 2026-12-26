/**
 * The `table-toolbar` fixture (docs/v3/issues/g3/v3-table-t3-toolbar.json): `TableToolbar` over a
 * `DataTable` with long labels everywhere a label can be long: column headers, status options,
 * filter values on the chips, view names. No shell. Each probe is a `data-testid` box:
 * - `tt-main`: toolbar, two active filters (long values), the table.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { col } from '../../src/table/core/kinds'
import { useMemoryHandle } from '../../src/table/core/state'
import { DataTable } from '../../src/table/parts/data-table'
import { TableToolbar } from '../../src/table/parts/toolbar'
import { useDataTable } from '../../src/table/use-data-table'

type Row = { id: string; payee: string; note: string; state: string; amount: number }

const LONG_PAYEE = 'Counterparty Holdings International Limited (Registered Office)'
const STATES = ['Awaiting', 'Settled', 'Disputed'] as const

const ROWS: Row[] = Array.from({ length: 8 }, (_, i) => ({
  id: `r${i}`,
  payee: i % 2 === 0 ? LONG_PAYEE : `Acme ${i}`,
  note: `Note ${i}`,
  state: STATES[i % STATES.length] ?? STATES[0],
  amount: 100 + i * 17,
}))

const c = col<Row>()
function Probe({ id }: { id: string }): ReactElement {
  const state = useMemoryHandle({
    filters: [
      { id: 'payee', op: 'contains', values: ['Counterparty Holdings International'] },
      { id: 'state', op: 'anyOf', values: [...STATES] },
    ],
  })
  const t = useDataTable<Row>({
    id,
    label: `${id} rows`,
    state,
    columns: [
      c.entity('payee', { header: 'Counterparty with a long header label', filter: 'text' }),
      c.status('state', {
        header: 'Settlement state of the booking',
        options: [...STATES],
        filter: 'multi',
      }),
      c.money('amount', { currency: 'EUR', header: 'Amount' }),
      c.text('note', { header: 'Note', priority: 3 }),
    ],
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  return (
    <>
      <TableToolbar table={t} />
      <DataTable table={t} />
    </>
  )
}

function Fixture(): ReactElement {
  return (
    // theme-allow -- the wrappers are the probe's payload (tables in a column)
    <main lang="en" className="flex flex-col gap-8 p-4 text-foreground">
      <div data-testid="tt-main" className="min-w-0">
        <Probe id="tt-main" />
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
