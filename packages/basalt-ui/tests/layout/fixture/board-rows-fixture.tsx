/**
 * A swimlane board at its narrowest columns: a row of the app's own work beside a static, uncounted
 * row of mail whose cards carry a long sender.
 */
import { createRoot } from 'react-dom/client'
import { Board } from '../../../src/cards/board'
import { KanbanCard } from '../../../src/cards/kanban-card'

type Card = { id: string; title: string; row: string; meta: string }

// The second sender has no break opportunity (no space, hyphen or slash) and is wider than its
// column: without `wrap-break-word` on the meta line it overflows.
const card = (id: string, row: string, title: string, meta: string): Card => ({
  id,
  row,
  title,
  meta,
})

function Demo() {
  return (
    <main id="probe" className="w-[660px] p-4">
      <Board<'todo' | 'doing' | 'done', Card>
        label="Tasks"
        columns={[
          { id: 'todo', label: 'To do' },
          { id: 'doing', label: 'Doing' },
          { id: 'done', label: 'Done' },
        ]}
        items={{
          todo: [
            card('t1', 'work', 'Renew the certificate', 'Infrastructure'),
            card('m1', 'mail', 'Invoice for March', 'Alexandra Karpenko-Winterbottom'),
          ],
          doing: [
            card('m2', 'mail', 'Re: offsite dates', 'billing.department@winterbottom.example'),
          ],
          done: [],
        }}
        rows={[
          { id: 'work', label: 'Work' },
          { id: 'mail', label: 'Mail', static: true, addable: false, counted: false },
        ]}
        rowOf={(item) => item.row}
        onMove={() => undefined}
        onCreate={() => undefined}
        card={(item, move) => (
          <KanbanCard id={item.id} title={item.title} meta={[item.meta]} move={move} />
        )}
      />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<Demo />)
