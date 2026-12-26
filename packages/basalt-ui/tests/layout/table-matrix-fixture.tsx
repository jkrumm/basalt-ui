/**
 * The `table-matrix` fixture: a fixed matrix, four grouped rows and one identity column before a run
 * of fourteen meter columns, in a 1500 px box.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { col } from '../../src/table/core/kinds'
import { DataTable } from '../../src/table/parts/data-table'
import { useDataTable } from '../../src/table/use-data-table'

type Row = { id: string; name: string; area: string } & Record<`w${number}`, number>

const WEEKS = Array.from({ length: 14 }, (_, i) => i)
const ROWS: Row[] = ['Checkout', 'Search', 'Billing', 'Reports'].map((name, row) => ({
  id: name,
  name,
  area: row < 2 ? 'Storefront' : 'Backoffice',
  ...Object.fromEntries(WEEKS.map((week) => [`w${week}`, 10 + ((row * 23 + week * 7) % 90)])),
}))

const c = col<Row>()
const COLUMNS = [
  c.entity('name', { header: 'Service' }),
  c.text('area', { header: 'Area' }),
  ...c.run('week', WEEKS, {
    key: (week) => `w${week}`,
    header: (week) => `Week ${week + 1}`,
    column: (id, week) => c.meter(`w${week}`, { id, max: 100 }),
  }),
]

function Matrix(): ReactElement {
  const t = useDataTable<Row>({
    id: 'tw-matrix',
    label: 'Services by week',
    columns: COLUMNS,
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    variant: 'grid',
    group: { by: 'area', fold: true },
  })
  return <DataTable table={t} />
}

function Fixture(): ReactElement {
  return (
    <div data-testid="tw-matrix" style={{ maxWidth: 1500 }}>
      <Matrix />
    </div>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
localStorage.clear()
createRoot(container).render(<Fixture />)
