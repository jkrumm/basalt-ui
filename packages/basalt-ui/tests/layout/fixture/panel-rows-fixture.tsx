/**
 * The `panel-rows` fixture: a `DataPanel` sized by rows over a `DataTable` of thirty rows and ten
 * columns, so the body runs past its height and a phone card has more values than it keeps. Entry
 * of `panel-rows.layout.test.ts`, which bundles it in memory.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { DataPanel } from '../../../src/cards/data-panel'
import { col } from '../../../src/table/core/kinds'
import { DataTable } from '../../../src/table/parts/data-table'
import { TableToolbar } from '../../../src/table/parts/toolbar'
import { useDataTable } from '../../../src/table/use-data-table'

type Row = {
  id: string
  name: string
  a: string
  b: string
  c: string
  d: string
  e: string
  f: string
  g: string
  h: string
}
const ROWS: readonly Row[] = Array.from({ length: 30 }, (_, i) => {
  const v = (k: string): string => `${k}${i}`
  return {
    id: `r${i}`,
    name: `Row ${i}`,
    a: v('a'),
    b: v('b'),
    c: v('c'),
    d: v('d'),
    e: v('e'),
    f: v('f'),
    g: v('g'),
    h: v('h'),
  }
})
const c = col<Row>()

const SHORT: readonly Row[] = ROWS.slice(0, 3)

/** A `bodyInset="none"` panel over a paged table with its toolbar, as phone cards, columns or empty. */
function FlushPanel({ kind }: { kind: 'cards' | 'columns' | 'empty' }): ReactElement {
  const table = useDataTable<Row>({
    id: `panel-flush-${kind}`,
    label: `Flush ${kind}`,
    columns: [c.entity('name'), c.text('a'), c.text('b')],
    data: kind === 'empty' ? [] : ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    pageSize: 3,
    pager: 'pages',
    ...(kind === 'columns' && { phone: 'columns' as const }),
  })
  return (
    <DataPanel
      title="Flush"
      bodyInset="none"
      phase="ready"
      empty={kind === 'empty' ? { cause: 'Nothing open' } : null}
      bodySize={{ rows: 4 }}
      body={() => (
        <>
          <TableToolbar table={table} />
          <DataTable table={table} />
        </>
      )}
    />
  )
}

function Fixture(): ReactElement {
  const table = useDataTable<Row>({
    id: 'panel-rows',
    label: 'Rows',
    columns: [
      c.entity('name'),
      c.text('a'),
      c.text('b'),
      c.text('c'),
      c.text('d'),
      c.text('e'),
      c.text('f'),
      c.text('g'),
      c.text('h'),
    ],
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  const short = useDataTable<Row>({
    id: 'panel-rows-short',
    label: 'Short rows',
    columns: [c.entity('name'), c.text('a')],
    data: SHORT,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  return (
    <main data-testid="pr-root" className="p-4">
      <div data-testid="pr-panel">
        <DataPanel
          title="Rows"
          phase="ready"
          bodySize={{ rows: 6 }}
          body={() => <DataTable table={table} />}
        />
      </div>
      <div data-testid="pr-chart-panel" className="mt-4">
        <DataPanel
          title="Result"
          phase="ready"
          bodySize={{ rows: 6 }}
          chart={{
            label: 'Votes',
            chart: (box) => <div data-testid="pr-chart" style={{ height: box.height }} />,
          }}
          footer={{ line: 'Everyone voted' }}
          footerEnterDelay={600}
          body={() => <DataTable table={short} />}
        />
      </div>
      {(['cards', 'columns', 'empty'] as const).map((kind) => (
        <div key={kind} data-testid={`pr-flush-${kind}`} className="mt-4 max-w-150">
          <FlushPanel kind={kind} />
        </div>
      ))}
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
