/**
 * A work list whose titles are longer than 40ch, at 1550 and at 700 px: the name column takes the free
 * width, `restColumn` hands the rest to a column it names, and a loading table keeps the columns of the
 * ready one. `data-testid="named"`, `"rest"`, `"loading"`. Entry of `table-free-width.layout.test.ts`.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { col } from '../../../src/table/core/kinds'
import { DataTable } from '../../../src/table/parts/data-table'
import { useDataTable } from '../../../src/table/use-data-table'

type Work = { id: string; title: string; n: number; cost: number }
const ROWS: readonly Work[] = [
  {
    id: 'w1',
    title: "A table's name column takes the free width instead of cutting titles at 40 characters",
    n: 4,
    cost: 3,
  },
  { id: 'w2', title: 'Run Dialog and Lightbox on the shared kit', n: 12, cost: 7 },
]
const c = col<Work>()

function Table({
  id,
  loading,
}: {
  id: 'named' | 'rest' | 'loading'
  loading?: true
}): ReactElement {
  const table = useDataTable<Work>({
    id,
    label: 'Work',
    columns: [
      c.entity('title', { header: 'Title', width: 'content', wrap: false }),
      c.number('n', { header: 'Turns', digits: 0 }),
      c.number('cost', { header: 'Cost', digits: 0 }),
    ],
    data: loading ? undefined : ROWS,
    ...(loading && { phase: 'loading' as const }),
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    ...(id === 'rest' && { restColumn: 'n' }),
  })
  return <DataTable table={table} />
}

function Fixture(): ReactElement {
  return (
    <main className="flex flex-col gap-8 text-foreground">
      <div data-testid="named" className="min-w-0">
        <Table id="named" />
      </div>
      <div data-testid="rest" className="min-w-0">
        <Table id="rest" />
      </div>
      <div data-testid="loading" className="min-w-0">
        <Table id="loading" loading />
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
