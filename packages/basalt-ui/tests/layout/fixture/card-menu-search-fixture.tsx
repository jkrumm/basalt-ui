/**
 * One card whose menu has a searchable, open ended submenu of 30 tags. What an item runs is written
 * to `data-ran` on the body.
 */
import { createRoot } from 'react-dom/client'
import { KanbanCard } from '../../../src/cards/kanban-card'

const ran = (text: string): void => {
  document.body.dataset['ran'] = text
}

const TAGS = Array.from({ length: 30 }, (_, i) => `Tag ${i + 1}`)

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(
  <main className="w-72 p-4">
    <KanbanCard
      id="c1"
      title="Factory reporting"
      move="static"
      menu={[
        { id: 'open', label: 'Open', run: () => ran('open') },
        {
          id: 'tags',
          label: 'Tags',
          onCreate: (text) => ran(`new:${text}`),
          items: TAGS.map((tag) => ({
            id: tag,
            label: tag,
            checked: tag === 'Tag 2',
            run: () => ran(tag),
          })),
        },
      ]}
    />
  </main>,
)
