import './layers.css'
import './index.css'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createRouter, lazyRouteComponent } from '@tanstack/react-router'
import { createQueryClient } from 'basalt-ui/data'
import { routerDefaults } from 'basalt-ui/router'
import { LucideProvider } from 'lucide-react'
import { StrictMode } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { RoutePending } from './components/route-pending'
import { LocalizedProvider } from './demo/localized-provider'
import { routeTree } from './routeTree.gen'

// The error and not-found screens compose `basalt-ui/page` (about 80 kB gzip), so each is its own
// chunk, fetched at start: a loader that fails offline still has its screen.
const RouteError = lazyRouteComponent(() => import('./components/route-error'), 'RouteError')
const RouteMissing = lazyRouteComponent(() => import('./components/route-missing'), 'RouteMissing')
void RouteError.preload?.()
void RouteMissing.preload?.()

const queryClient = createQueryClient()
const defaults = routerDefaults()

const router = createRouter({
  routeTree,
  basepath: import.meta.env.BASE_URL,
  context: { queryClient },
  ...defaults.options,
  defaultPendingComponent: RoutePending,
  defaultErrorComponent: RouteError,
  defaultNotFoundComponent: RouteMissing,
  Wrap: ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  ),
})
defaults.bind(router)

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

const root = document.getElementById('root')
if (!root) throw new Error('root element not found')

createRoot(root).render(
  <StrictMode>
    <LocalizedProvider link={defaults.link}>
      <LucideProvider size={16} strokeWidth={1.5} absoluteStrokeWidth>
        <RouterProvider router={router} />
      </LucideProvider>
    </LocalizedProvider>
  </StrictMode>,
)
