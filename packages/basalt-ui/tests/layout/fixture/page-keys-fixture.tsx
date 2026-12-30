/**
 * A page worked by single keys inside the shell: one page command with `reach: 'page'` and a rail
 * link to the page already open. The command writes its count on the page.
 */
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { createRoot } from 'react-dom/client'
import { Page } from '../../../src/page/page'
import { AppShell } from '../../../src/shell/app-shell'
import { CommandPalette } from '../../../src/shell/commands/command-palette'
import { defineCommands } from '../../../src/shell/commands/define-commands'
import { defineNav } from '../../support/router-nav'

let rated = 0

const commands = defineCommands({
  'photo.rate': {
    label: 'Rate the photo',
    chord: 'x',
    area: 'photos',
    reach: 'page',
    run: () => {
      rated += 1
      const output = document.querySelector('[data-testid="rated"]')
      if (output) output.textContent = String(rated)
    },
  },
})

const NAV = defineNav({
  sections: [
    {
      id: 'main',
      label: 'Main',
      items: [{ id: 'photos', label: 'Photos', link: { to: '/' } }],
    },
  ],
})

const root = createRootRoute({
  component: () => (
    <AppShell nav={NAV} brand={{ name: 'Basalt' }}>
      <Outlet />
      <CommandPalette commands={commands} />
    </AppShell>
  ),
})
const photos = createRoute({
  getParentRoute: () => root,
  path: '/',
  component: () => (
    <Page area="photos">
      <output data-testid="rated">0</output>
    </Page>
  ),
})
const router = createRouter({
  routeTree: root.addChildren([photos]),
  history: createMemoryHistory({ initialEntries: ['/'] }),
})

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<RouterProvider router={router} />)
