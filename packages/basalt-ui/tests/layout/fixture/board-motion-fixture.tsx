/**
 * A windowed board of four columns, 200 cards in the first, whose moves, renames and undo answer
 * after `?delay=<ms>`, as a server does.
 */
import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Board, applyMove } from '../../../src/cards/board'
import { KanbanCard } from '../../../src/cards/kanban-card'
import { drag } from '../../../src/ui/sortable-list'
import { VirtualList } from '../../../src/ui/virtual-list'

type Col = 'todo' | 'doing' | 'review' | 'done'
type Card = { id: string; title: string }

const seed = (prefix: string, n: number): Card[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, title: `Card ${prefix}${i}` }))

const COLUMNS = [
  { id: 'todo', label: 'To do' },
  { id: 'doing', label: 'Doing' },
  { id: 'review', label: 'Review' },
  { id: 'done', label: 'Done' },
] as const

const delay = Number(new URLSearchParams(location.search).get('delay') ?? 150)

function Demo() {
  const [items, setItems] = useState<Record<Col, Card[]>>(() => ({
    todo: seed('a', 200),
    doing: seed('b', 4),
    review: seed('c', 4),
    done: seed('d', 4),
  }))
  const past = useRef<Record<Col, Card[]>[]>([])
  const answer = (next: (now: Record<Col, Card[]>) => Record<Col, Card[]>): void => {
    setTimeout(
      () =>
        setItems((now) => {
          past.current.push(now)
          return next(now)
        }),
      delay,
    )
  }
  return (
    <main className="p-4">
      <button
        type="button"
        id="undo"
        onClick={() => {
          const last = past.current.pop()
          if (last !== undefined) setTimeout(() => setItems(last), delay)
        }}
      >
        Undo
      </button>
      <Board<Col, Card>
        label="Issues"
        columns={COLUMNS}
        items={items}
        drag={drag}
        virtual={{ list: VirtualList, cardHeight: 96 }}
        onMove={(move) => answer((now) => applyMove(now, move))}
        card={(item, move) => (
          <KanbanCard
            id={item.id}
            title={item.title}
            move={move}
            onRename={(title) =>
              answer((now) => {
                const renamed = (card: Card): Card =>
                  card.id === item.id ? { ...card, title } : card
                return {
                  todo: now.todo.map(renamed),
                  doing: now.doing.map(renamed),
                  review: now.review.map(renamed),
                  done: now.done.map(renamed),
                }
              })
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
