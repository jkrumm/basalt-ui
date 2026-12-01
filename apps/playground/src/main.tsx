import './layers.css'
import './index.css'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { createQueryClient } from 'basalt-ui/data'
import { BasaltProvider, routerDefaults } from 'basalt-ui/router'
import { LucideProvider } from 'lucide-react'
import { StrictMode } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouteError } from './components/route-error'
import { RouteMissing } from './components/route-missing'
import { RoutePending } from './components/route-pending'
import { useLocale } from './demo/i18n'
import { PAGE_FORMAT } from './demo/page-format'
import { routeTree } from './routeTree.gen'

const queryClient = createQueryClient()
const defaults = routerDefaults()

const router = createRouter({
  routeTree,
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

/** The locale is held above the provider, so a change relabels every lazy label without a reload. */
function App(): ReactElement {
  const locale = useLocale()
  return (
    <BasaltProvider link={defaults.link} {...PAGE_FORMAT} locale={locale}>
      <LucideProvider size={16} strokeWidth={1.5} absoluteStrokeWidth>
        <RouterProvider router={router} />
      </LucideProvider>
    </BasaltProvider>
  )
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
