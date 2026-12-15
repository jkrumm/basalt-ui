/**
 * The `table-display` fixture: a `TableToolbar` over a `DataTable` with three layouts and eight
 * columns, in the middle of a page that scrolls (a tall block above and below it), the way the table
 * of a long page sits. No shell. `td-table` boxes the toolbar and the table.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { col } from '../../src/table/core/kinds'
import { DataTable } from '../../src/table/parts/data-table'
import { TableToolbar } from '../../src/table/parts/toolbar'
import { useDataTable } from '../../src/table/use-data-table'

type Row = {
  id: string
  name: string
  stage: string
  amount: number
  owner: string
  region: string
  source: string
  note: string
  size: string
}

const STAGES = ['new', 'won', 'lost']
const ROWS: Row[] = Array.from({ length: 12 }, (_, i) => ({
  id: `r${i}`,
  name: `Deal ${i}`,
  stage: STAGES[i % STAGES.length] ?? 'new',
  amount: 100 + i * 17,
  owner: `Owner ${i}`,
  region: `Region ${i}`,
  source: `Source ${i}`,
  note: `Note ${i}`,
  size: `Size ${i}`,
}))

const c = col<Row>()

function Probe(): ReactElement {
  const t = useDataTable<Row>({
    id: 'td',
    label: 'Deals',
    columns: [
      c.entity('name', { header: 'Deal' }),
      c.select('stage', {
        header: 'Stage',
        label: (row) => `Stage of ${row.name}`,
        options: STAGES,
        commit: () => undefined,
      }),
      c.money('amount', { currency: 'EUR', header: 'Amount' }),
      c.text('owner', { header: 'Owner' }),
      c.text('region', { header: 'Region' }),
      c.text('source', { header: 'Source' }),
      c.text('note', { header: 'Note' }),
      c.text('size', { header: 'Size' }),
    ],
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    layouts: ['table', 'board', 'gallery'],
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
    // theme-allow -- the spacers are the probe's payload (a table in the middle of a long page)
    <main lang="en" className="flex flex-col p-4 text-foreground">
      <div aria-hidden="true" className="h-[1200px] shrink-0" />
      <div data-testid="td-table" className="min-w-0">
        <Probe />
      </div>
      <div aria-hidden="true" className="h-[1200px] shrink-0" />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
