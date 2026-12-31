/**
 * `routerDefaults`: the TanStack router options basalt holds, as a plain object, and the link
 * adapter. No wrapper, no brand, no re-exports: `createRouter({ routeTree, ...options })` is the
 * whole wiring, and the app keeps `Wrap`, the pending, error and not-found components (they use
 * Query and `ui/*`, which `./router` may not import).
 *
 * Without a `defaultPendingComponent` the 300/300 timer never arms and nothing renders (router-core
 * `load-client`), so the three components are seeded by `init` and checked by `doctor` (check 12).
 *
 * No JSX in this folder.
 */
import { RouterLinkAdapter } from './nav-target'
import type { RouterLinkComponent } from './nav-target'
import { navDirection, navFor } from './nav/registry'

/** The three `:active-view-transition-type()` names `base.css` animates. */
export const ROUTE_TRANSITION_TYPES = {
  forward: 'basalt-forward',
  back: 'basalt-back',
  sibling: 'basalt-sibling',
} as const

/** The part of the router's location-change info the types callback reads. */
export type RouteChange = {
  fromLocation?: { pathname: string } | undefined
  toLocation: { pathname: string }
  pathChanged: boolean
}

/** Every option `routerDefaults` sets; spread it into `createRouter`. */
export type RouterDefaultOptions = {
  defaultPreload: 'intent'
  /** Query owns freshness: a preload must not be cached a second time by the router. */
  defaultPreloadStaleTime: 0
  defaultPendingMs: 300
  defaultPendingMinMs: 300
  defaultStructuralSharing: true
  scrollRestoration: true
  /** Scroll regions the router resets and restores, marked `data-scroll-restoration-id`. */
  scrollToTopSelectors: string[]
  /**
   * `false` where the browser lacks `:active-view-transition-type()` (the router would crossfade the whole
   * page) and in a Tauri window on WebKit (each transition's snapshots stay in memory).
   */
  defaultViewTransition: { types: (change: RouteChange) => string[] | false } | false
}

// A `Conversation` names its scroller too and holds its own place: the reset leaves it alone.
const SELECTOR = '[data-scroll-restoration-id]:not([data-conversation-scroller])'

/**
 * A Tauri window on WebKit keeps the snapshots of every animated view transition, about 9 MiB per
 * route change and never freed. Its other engines (CEF, WebView2) name `Chrome` in the user agent.
 */
function keepsTransitionSnapshots(): boolean {
  return '__TAURI_INTERNALS__' in window && !/Chrome/.test(navigator.userAgent)
}

function supportsViewTransitionTypes(): boolean {
  if (typeof window === 'undefined') return false
  const css: { supports?: (condition: string) => boolean } | undefined = window.CSS
  return css?.supports?.('selector(:active-view-transition-type(a))') === true
}

/**
 * The `types` callback: none on first load or when only search or hash changed; `forward` or `back`
 * by the order of the nav items the two paths resolve to; `sibling` (a plain crossfade) otherwise.
 */
export function routeTransitionTypes(
  { fromLocation, toLocation, pathChanged }: RouteChange,
  router: object | undefined,
): string[] | false {
  if (fromLocation === undefined || !pathChanged) return false
  const nav = router === undefined ? undefined : navFor(router)
  const direction =
    nav === undefined ? undefined : navDirection(nav, fromLocation.pathname, toLocation.pathname)
  return [
    direction === undefined ? ROUTE_TRANSITION_TYPES.sibling : ROUTE_TRANSITION_TYPES[direction],
  ]
}

/**
 * The router options basalt holds and the `LinkComponent` that opens a `navTarget`.
 *
 * @useWhen an app on TanStack Router builds its router, so preloading, pending timing, scroll restoration and route transitions are set once
 * @neverWhen the app has no router (a link prop renders a plain anchor with no `link` installed)
 * @instead BasaltProvider
 *
 * @example
 * // The three screens are the app's own, scaffolded by `basalt-ui init` into `src/components/`;
 * // no subpath exports them.
 * const { options, link, bind } = routerDefaults()
 * export const router = createRouter({
 *   routeTree,
 *   ...options,
 *   defaultPendingComponent: RoutePending,
 *   // `RouteError` offers "Try again" through `useRouteRetry`.
 *   defaultErrorComponent: RouteError,
 *   defaultNotFoundComponent: RouteMissing,
 * })
 * bind(router)
 *
 * export const app = (
 *   <BasaltProvider link={link}>
 *     <RouterProvider router={router} />
 *   </BasaltProvider>
 * )
 */
export function routerDefaults(): {
  options: RouterDefaultOptions
  link: RouterLinkComponent
  /**
   * Hands over the router built from `options`, so a route transition takes its direction from the
   * nav `AppShell` registered on it; unbound, every route change is a sibling crossfade.
   */
  bind: (router: object) => void
} {
  let router: object | undefined
  return {
    options: {
      defaultPreload: 'intent',
      defaultPreloadStaleTime: 0,
      defaultPendingMs: 300,
      defaultPendingMinMs: 300,
      defaultStructuralSharing: true,
      scrollRestoration: true,
      scrollToTopSelectors: [SELECTOR],
      defaultViewTransition:
        supportsViewTransitionTypes() && !keepsTransitionSnapshots()
          ? { types: (change) => routeTransitionTypes(change, router) }
          : false,
    },
    link: RouterLinkAdapter,
    bind: (built) => {
      router = built
    },
  }
}
