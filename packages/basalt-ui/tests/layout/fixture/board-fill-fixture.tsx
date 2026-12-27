/**
 * Read-only boards of three and six columns, each in a box as wide as the page.
 */
import { createRoot } from 'react-dom/client'
import { Board } from '../../../src/cards/board'

type Card = { id: string; title: string }

function Demo() {
  return (
    <main className="flex flex-col gap-4 p-4">
      {[3, 6].map((count) => {
        const ids = Array.from({ length: count }, (_, i) => `c${i}`)
        return (
          <div key={count} data-testid={`board-${count}`}>
            <Board<string, Card>
              label={`Stages ${count}`}
              columns={ids.map((id) => ({ id, label: id }))}
              items={Object.fromEntries(ids.map((id) => [id, []]))}
              move="static"
              card={(item) => <span>{item.title}</span>}
            />
          </div>
        )
      })}
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<Demo />)
