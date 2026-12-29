/**
 * The command palette as a Find page passes it: a grid of places, rows whose actions are a menu and
 * no button, and a foot line. What ran is written to the body.
 */
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router'
import { Inbox, Layers, MessageSquare, Package, Settings } from 'lucide-react'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CommandPalette } from '../../../src/shell/commands/command-palette'
import type { PaletteGroup } from '../../../src/shell/commands/palette-types'
import { defineCommands } from '../../../src/shell/commands/define-commands'

const commands = defineCommands({})
const ran = (what: string) => () => {
  document.body.dataset['ran'] = what
}

const PLACES = [
  ['work', 'Work', Layers],
  ['chats', 'Chats', MessageSquare],
  ['yours', 'Yours', Inbox],
  ['products', 'Products', Package],
  ['settings', 'Settings', Settings],
] as const

const groups = (): readonly PaletteGroup[] => [
  {
    label: 'Go to',
    tiles: 3,
    rows: PLACES.map(([id, title, icon]) => ({ id, title, icon, run: ran(`open ${id}`) })),
  },
  {
    label: 'Open again',
    rows: ['Mail settings', 'Weekly plan'].map((title) => ({
      id: title,
      title,
      kind: 'Change',
      run: ran(`open ${title}`),
      actions: [
        { id: 'copy', label: 'Copy link', run: ran(`copy ${title}`) },
        { id: 'pin', label: 'Pin', run: ran(`pin ${title}`) },
      ],
    })),
  },
]

function Find() {
  const [open, setOpen] = useState(true)
  return (
    <CommandPalette
      commands={commands}
      groups={groups}
      rowActions="menu"
      footer="Enter opens. Right click or long press shows actions."
      open={open}
      onOpenChange={setOpen}
    />
  )
}

const root = createRootRoute({ component: Find })
const router = createRouter({
  routeTree: root,
  history: createMemoryHistory({ initialEntries: ['/'] }),
})

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<RouterProvider router={router} />)
