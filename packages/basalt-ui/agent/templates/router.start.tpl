/**
 * TanStack Start router entry: Start calls `getRouter()` once per request on the server and once in
 * the browser, so the `QueryClient` is built inside it (a module-level client would carry one
 * visitor's data to the next). `routerDefaults` sets preloading, the 300/300 pending timing,
 * structural sharing, scroll restoration and the route transition; the pending, error and not-found
 * components are yours (`components/route-*.tsx`), and `doctor` check 12 fails on a missing one.
 * `Register` below is what types `defineNav`, `navTarget` and every `<Link to>`.
 *
 * Scaffold written by `basalt-ui init --start` to `src/router.tsx`. This file is yours — `basalt-ui sync` will not overwrite it.
 */
import { QueryClientProvider } from '@tanstack/react-query'
import { createRouter, lazyRouteComponent } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { createQueryClient } from 'basalt-ui/data'
import { routerDefaults } from 'basalt-ui/router'
import { RoutePending } from './components/route-pending'
import { routeTree } from './routeTree.gen'

// The error and not-found screens compose `basalt-ui/page` (about 80 kB gzip), so each is its own
// chunk, fetched at start: a loader that fails offline still has its screen.
const RouteError = lazyRouteComponent(() => import('./components/route-error'), 'RouteError')
const RouteMissing = lazyRouteComponent(() => import('./components/route-missing'), 'RouteMissing')
void RouteError.preload?.()
void RouteMissing.preload?.()

export function getRouter() {
  const queryClient = createQueryClient()
  const defaults = routerDefaults()
  const router = createRouter({
    routeTree,
    context: { queryClient },
    ...defaults.options,
    Wrap: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
    defaultPendingComponent: RoutePending,
    defaultErrorComponent: RouteError,
    defaultNotFoundComponent: RouteMissing,
  })
  // The route transition reads its direction from the nav `AppShell` registers on this router.
  defaults.bind(router)
  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
