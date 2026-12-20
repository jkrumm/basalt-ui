/**
 * One full-anatomy card on a link, with the controls `shot detect` reads against the 24 px hit floor:
 * chips with choices (the buttons), a plain chip, the primary action and the menu button.
 */
import { createRoot } from 'react-dom/client'
import { KanbanCard } from '../../../src/cards/kanban-card'
import { inAppHref } from '../../../src/core/href'

const choices = (label: string) => ({
  label,
  items: ['Low', 'Normal', 'High'].map((id) => ({ id, label: id, run: () => undefined })),
})

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(
  <main id="probe" className="w-72 p-4">
    <KanbanCard
      id="c1"
      title="Factory reporting"
      href={inAppHref('/issues/c1')}
      age="2 h"
      move="static"
      primary={{ id: 'done', label: 'Complete', run: () => undefined }}
      menu={[
        { id: 'rename', label: 'Rename', run: () => undefined },
        { id: 'archive', label: 'Archive', run: () => undefined },
      ]}
      chips={[
        { label: 'api' },
        { label: 'Priority', choices: choices('Priority') },
        { label: 'Assigned to Alexandra Karpenko', choices: choices('Assignee') },
        { label: 'Q1', choices: choices('Quarter') },
      ]}
    />
  </main>,
)
