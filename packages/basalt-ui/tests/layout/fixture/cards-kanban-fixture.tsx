/**
 * The `cards-kanban` fixture (docs/v3/issues/g1/v3-cards-3-kanban.json): the board recipe region
 * from the playground, wired by `board-demo`, on its own markup with no shell and no provider.
 *
 * Probes:
 * - `kb-board`: the recipe's `Board` over todo 6, doing 4 and done 40 (so Done must virtualise);
 *   the first card of Done carries an `age`, a long title, two meta lines and four chips;
 * - `kb-solo`: one full-anatomy card on a link, to read the trail (age and menu) in isolation;
 * - `kb-create`: a virtualised board whose `onCreate` appends to a column of 40 cards;
 * - `kb-six`: six columns in the 1162 px a board has at a 1440 px window with the nav rail open;
 * - `kb-tall`: the tallest card a table's board draws, in a 270 px column, beside the row it must fit;
 * - `kb-matrix`: the recipe's `layout="matrix"` board, twelve cards in the first cell so it scrolls.
 */
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { PriorityMatrix } from '@recipe/board'
import type { Item, Quadrant } from '@recipe/board'
import { BoardDemo, seedCards } from '@recipe/board-demo'
import { KanbanCard } from '../../../src/cards/kanban-card'
import { applyMove, Board } from '../../../src/cards/board'
import { BOARD_CARD_PX } from '../../../src/table/layouts/board-layout'
import { VirtualList } from '../../../src/ui/virtual-list'

const COLUMNS = [
  { id: 'todo', label: 'To do', count: 6 },
  { id: 'doing', label: 'Doing', count: 4 },
] as const

const SOLO_TITLE =
  'Rebuild the retry policy so a failed export is retried with backoff and never twice, and say in the audit log which attempt finally went through'

const quadrant = (id: Quadrant, count: number): Item[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `${id}-${i + 1}`,
    title: `Answer the invoice (${id} ${i + 1})`,
    age: `${i + 1} d`,
  }))

function Matrix(): ReactElement {
  const [cards, setCards] = useState(() => ({
    now: quadrant('now', 12),
    plan: quadrant('plan', 2),
    hand: quadrant('hand', 1),
    drop: quadrant('drop', 0),
  }))
  return <PriorityMatrix items={cards} onMove={(m) => setCards((prev) => applyMove(prev, m))} />
}

const SIX = ['one', 'two', 'three', 'four', 'five', 'six'].map((id) => ({ id, label: id }))
const NONE: Record<string, readonly { id: string; title: string }[]> = Object.fromEntries(
  SIX.map(({ id }) => [id, []]),
)

function Creating(): ReactElement {
  const [items, setItems] = useState(() => ({
    now: Array.from({ length: 40 }, (_, i) => ({ id: `kept-${i}`, title: `Kept card ${i}` })),
  }))
  return (
    <Board
      label="Backlog"
      columns={[{ id: 'now', label: 'Now' }]}
      items={items}
      virtual={{ list: VirtualList, cardHeight: 80 }}
      onCreate={({ title }) => setItems((prev) => ({ now: [...prev.now, { id: title, title }] }))}
      onMove={() => undefined}
      card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
    />
  )
}

function Fixture(): ReactElement {
  const requested = new URLSearchParams(window.location.search).get('column')
  const active = requested === 'doing' || requested === 'done' ? requested : 'todo'
  return (
    <main className="flex flex-col gap-6 p-4">
      <div data-testid="kb-board">
        <BoardDemo initial={seedCards({ todo: 6, doing: 4, done: 40 })} active={active} />
      </div>
      <div data-testid="kb-create">
        <Creating />
      </div>
      <div data-testid="kb-six" style={{ maxWidth: 1162 }}>
        <Board label="Stages" columns={SIX} items={NONE} move="static" card={() => <span />} />
      </div>
      <div data-testid="kb-tall" data-row-px={BOARD_CARD_PX} className="w-[270px]">
        <KanbanCard
          id="tall"
          title={SOLO_TITLE}
          age="2 h"
          meta={['Northwind Trading', 'Revenue 28,557.00 USD']}
          chips={[{ label: 'Enterprise' }]}
          move={{ column: COLUMNS[0], index: 1, columns: COLUMNS, onMove: () => undefined }}
        />
      </div>
      <div data-testid="kb-solo" className="w-72">
        <KanbanCard
          id="solo"
          title={SOLO_TITLE}
          href="https://example.com/issues/solo"
          age="2 h"
          meta={['EP-412', 'Ada Lovelace']}
          chips={[{ label: 'api' }, { label: 'p1' }, { label: 'infra' }, { label: 'retry' }]}
          reason={{ text: 'Waiting on a CI run that has been queued since yesterday' }}
          status={{ tone: 'warn', label: 'Blocked' }}
          move={{ column: COLUMNS[0], index: 1, columns: COLUMNS, onMove: () => undefined }}
        />
      </div>
      <div data-testid="kb-matrix">
        <Matrix />
      </div>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
