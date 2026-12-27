/** The command palette open in its wide form: two groups of records and a preview of the highlighted one. */
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router'
import { createRoot } from 'react-dom/client'
import { CommandPalette } from '../../../src/shell/commands/command-palette'
import { defineCommands } from '../../../src/shell/commands/define-commands'

const commands = defineCommands({})

const root = createRootRoute({
  component: () => (
    <CommandPalette
      open
      commands={commands}
      groups={() => [
        {
          label: 'Documents',
          rows: [
            {
              id: 'a',
              title: 'Notes on the tablet layout',
              detail: 'First passage',
              run: () => {},
            },
            { id: 'b', title: 'Tablet budget', detail: 'Second passage', run: () => {} },
          ],
        },
        {
          label: 'Runs',
          rows: [{ id: 'c', title: 'Nightly export', detail: 'Third passage', run: () => {} }],
        },
      ]}
      preview={(row) => (
        <>
          <p className="font-medium">{row.title}</p>
          <p className="text-muted-foreground">{row.detail}</p>
        </>
      )}
    />
  ),
})
const router = createRouter({
  routeTree: root,
  history: createMemoryHistory({ initialEntries: ['/'] }),
})

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<RouterProvider router={router} />)
