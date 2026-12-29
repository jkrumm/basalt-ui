/**
 * The command palette as an app with a board passes it: a button that had focus, two commands with a
 * chord and a kind, and 200 cards in groups with a title, a detail and a kind, no preview.
 */
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CommandPalette } from '../../../src/shell/commands/command-palette'
import { defineCommands } from '../../../src/shell/commands/define-commands'
import { Button } from '../../../src/ui/button'

const commands = defineCommands({
  'card.new': {
    label: 'New card',
    group: 'Board',
    kind: 'Action',
    chord: 'n',
    run: () => {},
  },
  'board.filter': {
    label: 'Filter the board',
    group: 'Board',
    kind: 'Action',
    chord: 'f',
    run: () => {},
  },
})

const AREAS = ['Billing', 'Mobile', 'Search', 'Export']
const KINDS = ['Bug', 'Task', 'Story']
const CARDS = Array.from({ length: 200 }, (_, at) => ({
  id: `card-${at}`,
  title: `${AREAS[at % 4]} card ${at + 1}`,
  detail: `Column ${(at % 5) + 1}, updated ${(at % 9) + 1} days ago`,
  kind: KINDS[at % 3]!,
  run: () => {},
}))

function Board() {
  const [open, setOpen] = useState(false)
  return (
    <div className="p-4">
      <Button data-testid="opener" onClick={() => setOpen(true)}>
        Find a card
      </Button>
      <CommandPalette
        commands={commands}
        open={open}
        onOpenChange={setOpen}
        groups={(query) => {
          const found = CARDS.filter((card) =>
            `${card.title} ${card.detail}`.toLowerCase().includes(query.toLowerCase()),
          )
          return AREAS.map((label) => ({
            label,
            rows: found.filter((card) => card.title.startsWith(label)),
          }))
        }}
      />
    </div>
  )
}

const root = createRootRoute({ component: Board })
const router = createRouter({
  routeTree: root,
  history: createMemoryHistory({ initialEntries: ['/'] }),
})

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<RouterProvider router={router} />)
