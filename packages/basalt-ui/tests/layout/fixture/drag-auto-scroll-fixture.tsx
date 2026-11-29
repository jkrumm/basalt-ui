/**
 * The `drag-auto-scroll` fixture: a `SortableList` of 40 rows in a 256 px scroll area, a `Board` of five
 * columns in a 560 px box (it scrolls sideways), and (`?mode=page`) the same list straight in the page.
 * Real drag engine, no shell. Probes: `ds-list-frame`, `ds-board-frame`.
 */
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { Board, applyMove } from '../../../src/cards/board'
import { ScrollArea } from '../../../src/ui/scroll-area'
import { SortableList, drag } from '../../../src/ui/sortable-list'

type Row = { id: string; title: string }

const rows = (prefix: string, n: number): Row[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}-${i}`, title: `${prefix} ${i}` }))

function List({ framed }: { framed: boolean }): ReactElement {
  const [items, setItems] = useState(() => rows('row', 40))
  const list = (
    <SortableList
      label="Rows"
      items={items}
      itemLabel={(row) => row.title}
      onMove={({ from, to }) =>
        setItems((prev) => {
          const next = [...prev]
          next.splice(to, 0, next.splice(from, 1)[0]!)
          return next
        })
      }
    >
      {(row) => <span className="text-sm">{row.title}</span>}
    </SortableList>
  )
  return framed ? (
    <div data-testid="ds-list-frame" className="h-64 w-80 border">
      <ScrollArea aria-label="Frame" className="h-full">
        {list}
      </ScrollArea>
    </div>
  ) : (
    list
  )
}

const COLUMNS = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, label: id.toUpperCase() }))

function Cards(): ReactElement {
  const [items, setItems] = useState<Record<string, Row[]>>(() =>
    Object.fromEntries(COLUMNS.map((c) => [c.id, rows(c.id, 3)])),
  )
  return (
    <div data-testid="ds-board-frame" className="w-140 border">
      <Board
        label="Cards"
        columns={COLUMNS}
        items={items}
        drag={drag}
        onMove={(move) => setItems((prev) => applyMove(prev, move))}
        card={(item) => (
          <div className="h-16 rounded-card border bg-card p-2 text-sm">{item.title}</div>
        )}
      />
    </div>
  )
}

function Fixture(): ReactElement {
  const page = new URLSearchParams(window.location.search).get('mode') === 'page'
  return (
    <main className="flex flex-col gap-6 p-4 text-foreground">
      {page ? (
        <List framed={false} />
      ) : (
        <>
          <List framed />
          <Cards />
        </>
      )}
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
