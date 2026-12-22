/**
 * A virtual board with 200 cards in a column, below a spacer: a button reveals a card as a search
 * would, and every card renames in place.
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Board } from '../../../src/cards/board'
import { KanbanCard } from '../../../src/cards/kanban-card'
import { Dialog, DialogContent } from '../../../src/ui/dialog'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '../../../src/ui/menu'
import { drag } from '../../../src/ui/sortable-list'
import { VirtualList } from '../../../src/ui/virtual-list'

type Col = 'todo' | 'done'

const seed = (prefix: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, title: `Card ${prefix}${i}` }))

function Demo() {
  const [items, setItems] = useState({ todo: seed('a', 3), done: seed('b', 200) })
  const [reveal, setReveal] = useState<string | undefined>(undefined)
  // The app's own commands: each opens a0's title field from outside the card.
  const [renaming, setRenaming] = useState(false)
  const [palette, setPalette] = useState(false)
  return (
    <main className="p-4">
      <Menu>
        <MenuTrigger id="app-menu">Card</MenuTrigger>
        <MenuContent>
          <MenuItem onClick={() => setRenaming(true)}>Rename from menu</MenuItem>
        </MenuContent>
      </Menu>
      <button type="button" id="app-palette" onClick={() => setPalette(true)}>
        Commands
      </button>
      <Dialog open={palette} onOpenChange={setPalette}>
        <DialogContent title="Commands">
          <button
            type="button"
            id="app-command"
            onClick={() => {
              setRenaming(true)
              setPalette(false)
            }}
          >
            Rename from commands
          </button>
        </DialogContent>
      </Dialog>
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
        card={(item, move) => {
          const rename = (title: string): void =>
            setItems((now) => {
              const renamed = (card: { id: string; title: string }) =>
                card.id === item.id ? { ...card, title } : card
              return { todo: now.todo.map(renamed), done: now.done.map(renamed) }
            })
          return item.id === 'a0' ? (
            <KanbanCard
              id={item.id}
              title={item.title}
              move={move}
              onRename={rename}
              renaming={renaming}
              onRenamingChange={setRenaming}
            />
          ) : (
            <KanbanCard id={item.id} title={item.title} move={move} onRename={rename} />
          )
        }}
      />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<Demo />)
