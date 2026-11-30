/**
 * The `kit-marks` fixture (Issue 3614): the playground's `/kit/marks` route component, mounted in a
 * memory router.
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
import { Route as MarksFileRoute } from '../../../../apps/playground/src/routes/kit/marks'

const Marks = MarksFileRoute.options.component

const root = createRootRoute({ component: () => <Outlet /> })
const page = createRoute({
  getParentRoute: () => root,
  path: '/kit/marks',
  component: () => (
    <main lang="en" className="p-4 text-foreground">
      <Marks />
    </main>
  ),
})
const router = createRouter({
  routeTree: root.addChildren([page]),
  history: createMemoryHistory({ initialEntries: ['/kit/marks'] }),
})

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
window.basaltMountFixture = async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<RouterProvider router={router} />)
