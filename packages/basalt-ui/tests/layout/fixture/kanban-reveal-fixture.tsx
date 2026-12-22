/**
 * A virtual board with 200 cards in a column, below a spacer: a button reveals a card as a search
 * would, and every card renames in place.
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Board } from '../../../src/cards/board'
import { KanbanCard } from '../../../src/cards/kanban-card'
import { drag } from '../../../src/ui/sortable-list'
import { VirtualList } from '../../../src/ui/virtual-list'

type Col = 'todo' | 'done'

const seed = (prefix: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, title: `Card ${prefix}${i}` }))

function Demo() {
  const [items, setItems] = useState({ todo: seed('a', 3), done: seed('b', 200) })
  const [reveal, setReveal] = useState<string | undefined>(undefined)
  return (
    <main className="p-4">
      <button type="button" id="find" onClick={() => setReveal('b193')}>
        Find b193
      </button>
      <Board<Col, { id: string; title: string }>
        label="Issues"
        columns={[
          { id: 'todo', label: 'To do' },
          { id: 'done', label: 'Done' },
        ]}
        items={items}
        drag={drag}
        virtual={{ list: VirtualList, cardHeight: 84 }}
        reveal={reveal}
        onMove={() => undefined}
        card={(item, move) => (
          <KanbanCard
            id={item.id}
            title={item.title}
            move={move}
            onRename={(title) =>
              setItems((now) => ({
                ...now,
                done: now.done.map((card) => (card.id === item.id ? { ...card, title } : card)),
              }))
            }
          />
        )}
      />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<Demo />)
