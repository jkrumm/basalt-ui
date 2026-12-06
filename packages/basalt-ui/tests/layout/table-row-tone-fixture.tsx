/**
 * The `table-row-tone` fixture (Issue 5133): a result table whose rows carry a tone as a bar at
 * their start edge, with names that wrap onto one to four lines. No shell. Probe: `tt-main`.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { col } from '../../src/table/core/kinds'
import { DataTable } from '../../src/table/parts/data-table'
import { useDataTable } from '../../src/table/use-data-table'
import type { RowTone } from '../../src/table/contract'

type Row = { id: string; card: string; names: string; tone: RowTone | undefined }

const SHORT = 'Ada'
const PAIR = 'Ada, Grace'
const LONG =
  'Ada Lovelace, Grace Hopper, Linus Torvalds, Margaret Hamilton, Dennis Ritchie, Barbara Liskov, Ken Thompson, Frances Allen, Donald Knuth'

const ROWS: Row[] = [
  { id: 'a', card: '3', names: SHORT, tone: 'warn' },
  { id: 'b', card: '5', names: LONG, tone: { tone: 'accent', label: 'Suggested' } },
  { id: 'c', card: '8', names: PAIR, tone: 'neutral' },
  { id: 'd', card: '13', names: LONG, tone: 'warn' },
  { id: 'e', card: '21', names: PAIR, tone: undefined },
]

const c = col<Row>()

function Fixture(): ReactElement {
  const t = useDataTable<Row>({
    id: 'tt-main',
    label: 'Votes',
    columns: [
      c.entity('card', { header: 'Card', priority: 1 }),
      c.text('names', { header: 'Voters', priority: 1 }),
    ],
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    rowTone: (r) => r.tone,
  })
  return (
    // theme-allow -- the wrapper is the probe's payload
    <main lang="en" className="flex flex-col gap-8 p-4 text-foreground">
      <div data-testid="tt-main" className="min-w-0 max-w-[640px]">
        <DataTable table={t} />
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
