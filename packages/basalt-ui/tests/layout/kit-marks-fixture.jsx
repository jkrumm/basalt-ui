/**
 * The `kit-marks` fixture (Issue 3614): the small-marks section of the playground's `/charts`
 * page, mounted in a memory router.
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
import { WordsProvider } from '../../../../apps/playground/src/demo/words-provider'
import { SmallMarks } from '../../../../apps/playground/src/demo/charts/small-marks'

const root = createRootRoute({ component: () => <Outlet /> })
const page = createRoute({
  getParentRoute: () => root,
  path: '/charts',
  component: () => (
    <main lang="en" className="p-4 text-foreground">
      <SmallMarks />
    </main>
  ),
})
const router = createRouter({
  routeTree: root.addChildren([page]),
  history: createMemoryHistory({ initialEntries: ['/charts'] }),
})

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
window.basaltMountFixture = async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(
  <WordsProvider>
    <RouterProvider router={router} />
  </WordsProvider>,
)
