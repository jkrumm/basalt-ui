/**
 * The `tree-route` fixture: an `AppShell` on a router with `routerDefaults` and a `Tree` of many
 * folders in the rail, so the rail scrolls. The page body links to a file in another folder.
 */
import { createRoot } from 'react-dom/client'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  useLocation,
} from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { routerDefaults } from '../../../src/router/defaults'
import { AppShell } from '../../../src/shell/app-shell'
import { Tree } from '../../../src/ui/tree'
import { defineNav } from '../../support/router-nav'

type F = { id: string; name: string; children?: readonly F[] }

const dirs: F[] = Array.from({ length: 8 }, (_, a) => ({
  id: `d${a}`,
  name: `dir-${a}`,
  children: Array.from({ length: 20 }, (_, b) => ({ id: `f-${a}-${b}`, name: `f-${a}-${b}.ts` })),
}))

function Files(): ReactElement {
  const file = useLocation({ select: (l) => l.pathname.slice(1) })
  return (
    <Tree
      label="Files"
      header={false}
      items={dirs as readonly F[]}
      itemLabel={(f) => f.name}
      itemChildren={(f) => f.children}
      defaultExpanded={dirs.map((d) => d.id)}
      active={file}
    />
  )
}

const nav = defineNav({ sections: [] })

const root = createRootRoute({
  component: () => (
    <AppShell
      nav={nav}
      brand={{ name: 'Files' }}
      blocks={[{ kind: 'custom', id: 'files', render: () => <Files /> }]}
    >
      <Link to="/$file" params={{ file: 'f-6-15' }}>
        go far
      </Link>
      <Outlet />
    </AppShell>
  ),
})
const page = createRoute({ getParentRoute: () => root, path: '/$file', component: () => null })

const { options, bind } = routerDefaults()
const router = createRouter({
  routeTree: root.addChildren([page]),
  history: createMemoryHistory({ initialEntries: ['/f-2-10'] }),
  ...options,
})
bind(router)
Object.assign(window, { back: () => router.history.back() })

createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />)
