import { SheetToolsContext } from '../core/sheet-tools'
import { useRouter, useRouterState } from '@tanstack/react-router'
import type { StaticDataRouteOption } from '@tanstack/react-router'
import { useMemo, useState, useSyncExternalStore } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import { ShellDockContext, ShellOverlayContext, TitlebarSlotContext } from '../page/page'
import type { ShellDock } from '../page/page'
import { DOCK_WIDTH } from '../page/core/docking'
import { PanelSteps } from '../page/record-panel'
import { useSizeClass } from '../page/use-size-class'
import { readLabel } from '../core/label'
import { useLocale } from '../core/use-locale'
import { navAt } from '../router/nav/read-labels'
import { registerNav } from '../router/nav/registry'
import { withoutHidden } from '../router/nav/without-hidden'
import { checkNavChords } from './commands/check-nav-chords'
import {
  decodePath,
  flattenNavEntries,
  navItemPath,
  resolveActive,
} from '../router/nav/resolve-active'
import type { DefinedNav } from '../router/nav/types'
import { targetHref } from '../router/nav-target'
import { Button } from '../ui/button'
import { Sheet, SheetContent, SheetTrigger } from '../ui/sheet'
import { FavoritesContext } from '../page/favorites'
import { createShellHost, useClaim } from './app-shell-host'
import { useFavoritesApi } from './favorites-host'
import { ChromeHost, useChromeRoot } from './chrome'
import type { AppShellProps } from './contract'
import { createNavRuntime } from './core/nav-runtime'
import {
  RouteAnnouncer,
  SkipLink,
  composeTitle,
  useDocumentTitle,
  useNavigationPending,
  useRouteAnnouncement,
  useRouteFocus,
  useRouteReveal,
} from './parts/a11y'
import {
  AsideRegion,
  DEFAULT_STORAGE_KEY,
  DockRegion,
  RailControlProvider,
  RailViewProvider,
  RailWidthProvider,
  ShellGrid,
  ShellMain,
  ShellSurface,
  readAsideClaim,
  useAsideModel,
  useDockModel,
  useDocumentFrame,
  useRailState,
  useRailViews,
  useRailWidthState,
  COLUMN_PX,
  railWidth as railPx,
} from './parts/grid'
import type { AsideClaim } from './parts/grid'
import { buildCrumbs } from './core/crumbs'
import type { CrumbClaim, CrumbRoute } from './core/crumbs'
import { Crumbs } from './parts/crumbs'
import { BrandZone, Header } from './parts/header'
import { RailDense } from './parts/rail-rows'
import { ColumnMount, PhoneNavMount, RailMount } from './parts/mounts'
import { TopNav, TopTools } from './parts/top-nav'
import { columnItem } from './core/column'
import { usePrintScheme } from './parts/print'
import { useMessages } from '../core/messages/use-messages'
import { shell } from '../core/messages/shell'

/** The page's breadcrumb claim (a `PageCrumb` element) as data: `title`, `parent`, `parentOnly`. */
function readCrumbClaim(node: ReactNode | undefined): CrumbClaim | undefined {
  if (node === undefined || node === null || typeof node !== 'object' || !('props' in node)) {
    return undefined
  }
  const props = node.props as Partial<CrumbClaim>
  if (typeof props.title !== 'string') return undefined
  return { title: props.title, parent: props.parent, parentOnly: props.parentOnly }
}

/** One string per matched route that names itself (`staticData.title`), so the selection is stable. */
const ROUTE_SEP = '\u0000'
const MATCH_SEP = '\u0001'

function parseRoutes(key: string): CrumbRoute[] {
  if (key === '') return []
  return key.split(MATCH_SEP).map((pair) => {
    const [pathname = '', title = ''] = pair.split(ROUTE_SEP)
    return { pathname, title }
  })
}

/**
 * A route's `staticData.title` (typed by `router/nav/types.ts`) read at the locale; an untyped
 * caller's other value is no title.
 */
function titleOf(
  staticData: StaticDataRouteOption | undefined,
  locale: string,
): string | undefined {
  const title: unknown = staticData?.title
  if (typeof title !== 'string' && typeof title !== 'function') return undefined
  return readLabel(title as string | ((locale: string) => string), locale)
}

const NO_BLOCKS: NonNullable<AppShellProps['blocks']> = []
const NO_ACTIONS: NonNullable<AppShellProps['globalActions']> = []

/** A record aside with no record open: its header button would open nothing. */
function emptyRecord(claim: AsideClaim): boolean {
  return claim.sheet?.record === true && claim.sheet.open !== true
}

/**
 * On a compact screen the claimed aside is a sheet, opened from the header. A bound aside hands the
 * page's open state and setter in its claim, so the sheet follows that state; an aside without
 * `state` keeps a state of its own.
 */
function AsideSheet({ claim }: { claim: AsideClaim }): ReactElement {
  const [local, setLocal] = useState(false)
  const { sheet } = claim
  const open = sheet === undefined ? local : sheet.open === true
  const setOpen = sheet === undefined ? setLocal : sheet.onOpenChange
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="secondary" size="sm" />}>{claim.title}</SheetTrigger>
      <SheetToolsContext
        value={claim.records === undefined ? null : <PanelSteps records={claim.records} />}
      >
        <SheetContent title={claim.title}>{claim.body}</SheetContent>
      </SheetToolsContext>
    </Sheet>
  )
}

/**
 * The application frame: a header, a rail, the one scrollport, an aside region and, on a phone, a
 * section bar, all projections of one `nav` declaration. Two planes: the frame carries the top row (the
 * brand zone over the rail, the breadcrumb strip beside it with the global controls and the global
 * actions at its end) and the rail; one work surface under the strip carries the page, its `PageBar`
 * band as its first line, with the aside and the dock inside it. `frame="panel"` (the default)
 * insets and rounds that surface from `md` up; `frame="flush"` meets the window's edges, as every phone does. `html` and `body` take the frame's color
 * (the card on a phone, where an installed iOS app reads its status bar from them), so the app
 * paints neither. It owns the markup (a CSS grid in
 * `@layer basalt`), so there is nothing to override and nothing to fight. The crumb trail is the nav
 * section, the active item's nav ancestors, every path prefix a nav item or a matched route's
 * `staticData.title` names, the page's `PageBar` `parent` (one, or a list), then its `title` (`core/crumbs.ts`);
 * every ancestor is a link, joined by `/`. A selection such as
 * `/services?service=checkout` is `Fleet / Services / checkout` from
 * `<PageBar title={service.name} parent={{ label: 'Services', href: navTarget({ to: '/services', ...services.field.service.link('') }) }} />`.
 * A path of several steps is a list, nearest last:
 * `parent={[{ label: 'Products', href: products }, { label: product.name, href: productPage }]}`.
 * A page whose way up is not its address adds `parentOnly`: the trail is the parents and the title,
 * with no section, nav ancestor or path prefix before them.
 * The parent is a link through the provider's `link` (a `LinkHref`), so a click keeps the document; the `NavTarget` form shown clears the selection and keeps the params the
 * page's store `retain`s (`services` is that store). A phone draws the same trail without the
 * section, and the title gives way before the path does; where it still does not fit, the far
 * ancestors fold and then the nearest is a back chevron. The parent is the way up, never the
 * current page: it carries no `aria-current`, and a click hands focus to main. A page with no bar
 * shows its nav label, and a path no route matches shows `Not found`, in the crumb and in the document title.
 * Context menu: a right click or a long press on a nav item or a favorite lists Open, Open in new tab,
 * Copy link and (in the rail) Pin or Unpin; on the header kebab it opens the kebab's list. A child
 * inside the top layout's open dropdown is a plain link and keeps the browser menu.
 * A `badges` dot that is not about new items says what it means with `label`
 * (`{ settings: { dot: true, label: 'Connection lost' } }`): the item's accessible name then reads
 * "Settings, Connection lost", and nothing visible changes. A dot's `tone` (`'warn'` or `'bad'`)
 * colors it for a state, in the rail, on the phone bar and in its lists; give it a `label` too, so
 * color is not the only sign. A section draws its worst dot tone (`bad` over `warn`).
 *
 * The document never scrolls: `Main` is the scrollport and the `<main>` landmark. The shell also
 * renders what a repeated block needs and a consumer cannot be trusted to remember: a skip link, a
 * polite announcer that says the new page's title after a pathname change, `document.title` as
 * `page · brand` (`documentTitle` formats it, or turns it off with `false`), and the print rules. A `Page` inside claims the breadcrumb, the aside and
 * the title through the shell; `Page` itself renders the one `h1`.
 *
 * While a navigation waits past the router's `defaultPendingMs`, main is `aria-busy` and draws a
 * hairline bar; the rail, the crumb and the title keep naming the page on screen until the next
 * one arrives, then change together. A navigation that leaves focus on `<body>` hands it to main.
 * Two palette entries of one label name their section (`Go to Services · Fleet`).
 *
 * A nav item with `sections` opens a section column: while it or one of its items is active, its
 * groups draw as a second nav column between the rail and the surface from `md` up, closed by the
 * typed `columnFooter` entry keyed by the item's id (a meter or two facts). Its items are the item's
 * descendants for the active state, the crumbs, the palette and the phone, where they are the item's
 * rows. `layout="top"` draws the same declaration as a link row in the header (an item's children in
 * a menu beside it, pinned items at the end, search, settings and account as icons) with no rail
 * and no rail blocks; a section column still opens at the start edge, and the phone is unchanged.
 *
 * On a phone the header keeps the `globalActions` with `mobile: 'bar'` or none. A `'more'` one is a
 * row at the foot of the rail behind the section bar's More, and a `'hidden'` one is not drawn.
 *
 * A `custom` entry of `blocks` with `placement: 'top'` puts your block at the top of the AppShell
 * rail, above the search row and first section, outside the scroll region, in the order given. On a
 * phone, it heads the rail behind More. Add `href` to make the whole block one link, and `current`
 * to mark it as the page on screen. Put no control inside a linked block (a dev warning names it).
 * On the collapsed rail, `collapsed` is an icon that opens the block in a popover, and
 * `collapsed.dot` adds a status dot. For a phone bar without More, pass `mobileBar={{ more: false,
 * action }}`. The bar gets five places, with `action` as a round middle button that is never
 * current. Your app must then provide access to whatever only More showed (a dev warning names it).
 *
 * Needs TanStack Router; another router or none uses `./page` with its own frame.
 *
 * The palette is the app's `CommandPalette`, mounted once inside the shell; it lists every `nav`
 * item. While the shell is mounted `BasaltProvider` mounts no Spotlight, so `Mod+K` has one
 * listener. `search={{ onOpen }}` draws the rail's search row; point it at the palette's open state.
 *
 * @useWhen an app has more than one destination and wants one rail (or a top nav row), header and phone section bar from a single `defineNav`
 * @neverWhen the app is one screen or keeps its own frame (use Page, PageBar and Section inside your own main)
 * @instead Page, Section
 *
 * @example
 * <AppShell nav={NAV} brand={{ name: 'Argo', logo: Mark }} storageKey="argo-sidebar" badges={{ jobs: { dot: true } }}>
 *   <Outlet />
 * </AppShell>
 */
export function AppShell<N extends DefinedNav>({
  nav,
  brand,
  badges,
  hidden,
  blocks = NO_BLOCKS,
  globalControls,
  globalActions = NO_ACTIONS,
  settings,
  account,
  search,
  workspace,
  favorites,
  railDefaultWidth,
  storageKey = DEFAULT_STORAGE_KEY,
  compactHeader = 'show',
  titleCount,
  documentTitle,
  chrome = 'web',
  pageBar = 'band',
  frame = 'panel',
  material = 'solid',
  roomy = false,
  denseRail = false,
  layout = 'rail',
  railOpens = 'beside',
  columnFooter,
  mobileBar,
  children,
}: AppShellProps<N>): ReactElement {
  const t = useMessages(shell)
  const top = layout === 'top'
  const router = useRouter()
  // Every label read at the provider's locale: a lazy label follows a language switch, and the
  // locale is an input here, so the React Compiler re-reads it. Cached per nav and locale.
  const locale = useLocale()
  const readNav = navAt(nav, locale)
  useMemo(() => checkNavChords(nav), [nav])
  // What every projection draws: the nav less the hidden ids. The crumbs, the active label and the
  // title keep reading `readNav`, so a link opened directly still names its page.
  const hiddenKey = (hidden ?? []).join('\u0000')
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const shownNav = useMemo(() => withoutHidden(readNav, new Set(hidden)), [readNav, hiddenKey])
  // Registration is idempotent and runs in render so the server render has it too.
  registerNav(router, shownNav, readNav)

  // The page on screen: the resolved location, so a slow loader keeps the rail, the breadcrumb and
  // the title on the page the reader still sees until the next one arrives. `location` leads
  // `resolvedLocation` only while a navigation is pending.
  const pathname = useRouterState({
    select: (s) => (s.resolvedLocation ?? s.location).pathname,
  })
  // `status` is a loader's `notFound()`; `_notFound` marks the route that answers a path nothing matched.
  const missing = useRouterState({
    select: (s) => s.matches.some((m) => m.status === 'notFound' || m._notFound === true),
  })
  // The route tree's ancestors that name themselves: every match below the root, as one string.
  const routeKey = useRouterState({
    select: (s) =>
      s.matches
        .slice(1)
        .flatMap((m) => {
          const title = titleOf(m.staticData, locale)
          return title === undefined ? [] : [`${m.pathname}${ROUTE_SEP}${title}`]
        })
        .join(MATCH_SEP),
  })
  const pending = useNavigationPending(router.options.defaultPendingMs ?? 1000)
  const runtime = useMemo(
    () =>
      createNavRuntime({
        nav: shownNav,
        resolve: (path) => resolveActive(readNav, path),
        pathname,
      }),
    // The runtime is built once per declaration; later pathnames reach it through `setPathname`.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [shownNav],
  )
  useIsomorphicLayoutEffect(() => runtime.setPathname(pathname), [runtime, pathname])
  const active = useSyncExternalStore(runtime.subscribe, runtime.getState, runtime.getState)

  const [shellHost] = useState(createShellHost)
  const [overlaySlot, setOverlaySlot] = useState<HTMLElement | null>(null)
  const [dockSlot, setDockSlot] = useState<HTMLElement | null>(null)
  const [barSlot, setBarSlot] = useState<HTMLElement | null>(null)
  const [dockWidth, setDockWidth] = useState(DOCK_WIDTH)
  const attachRoot = useChromeRoot(shellHost.attachRoot, chrome)
  const breadcrumb = useClaim(shellHost.regions.breadcrumb)
  const titleClaim = useClaim(shellHost.regions.title)
  const asideNode = useClaim(shellHost.regions.aside)

  const entries = useMemo(() => flattenNavEntries(readNav), [readNav])
  const activeLabel = entries.find((e) => e.item.id === active.activeId)?.item.label
  // A path no route matched (or a loader's `notFound()`) renders no page, so no page names it: it
  // is "Not found", not the nearest nav item.
  const fallbackLabel = missing ? t('shell.notFound') : activeLabel
  const pageTitle = typeof titleClaim === 'string' ? titleClaim : fallbackLabel
  const composed = composeTitle(pageTitle, brand.name, titleCount)
  useDocumentTitle(
    documentTitle === false
      ? undefined
      : (documentTitle?.({ page: pageTitle, brand: brand.name, count: titleCount }) ?? composed),
  )
  const announcement = useRouteAnnouncement(pathname, composed)
  useRouteFocus(pathname)
  useRouteReveal()

  const sizeClass = useSizeClass()
  const railViews = useRailViews()
  const rail = useRailState(storageKey, sizeClass, railOpens === 'over', railViews.view)
  const railControl = useMemo(() => ({ ...rail, drawn: !top }), [rail, top])
  const railWidth = useRailWidthState(storageKey, railDefaultWidth)
  const favoritesApi = useFavoritesApi(favorites, storageKey)
  const claim = readAsideClaim(asideNode)
  // A bound aside claims while closed too (the phone's header button needs it); beside main a
  // closed one is no region.
  const regionClaim = claim?.sheet?.open === false ? undefined : claim
  // An item on the active path with `sections` opens the column; it takes its width off the room too.
  const columnOpen = columnItem(shownNav, active) !== undefined
  const navPx =
    (top ? 0 : railPx(sizeClass, rail.state, railWidth.width)) +
    (columnOpen && sizeClass !== 'compact' ? COLUMN_PX : 0)
  const model = useAsideModel(regionClaim, sizeClass, navPx)
  const dockOpen = useSyncExternalStore(
    shellHost.regions.dock.subscribe,
    () => shellHost.regions.dock.getSnapshot().count > 0,
    () => false,
  )
  const dockModel = useDockModel(dockOpen, sizeClass, navPx, model.width, dockWidth)
  const dock: ShellDock = {
    slot: dockSlot,
    docked: dockModel.docks,
    claim: shellHost.claimDock,
    setWidth: setDockWidth,
  }
  useDocumentFrame()
  usePrintScheme()

  const titlebar = chrome === 'native-overlay'
  const barInTitlebar = titlebar && pageBar === 'titlebar' && sizeClass !== 'compact'
  const crumbs = buildCrumbs({
    entries,
    activeId: active.activeId,
    pathname: decodePath(pathname),
    pathOf: (item) => navItemPath(item, pathname),
    routes: parseRoutes(routeKey).map((route) => ({
      ...route,
      pathname: decodePath(route.pathname),
    })),
    claim: readCrumbClaim(breadcrumb),
    fallbackLabel,
    compact: sizeClass === 'compact',
    missing,
    targetPath: (target) => targetHref(router, target),
  })

  const phoneProps = {
    runtime,
    badges,
    blocks,
    globalActions,
    settings,
    account,
    workspace,
    material,
    mobileBar,
  }
  const aside =
    claim !== undefined && sizeClass === 'compact' && !emptyRecord(claim) ? (
      <AsideSheet claim={claim} />
    ) : null

  const header = (
    <Header
      brand={brand}
      breadcrumb={<Crumbs trail={crumbs} compact={sizeClass === 'compact'} />}
      globalControls={globalControls}
      pathname={pathname}
      globalActions={globalActions}
      asideTrigger={aside}
      sizeClass={sizeClass}
      workspace={workspace}
      chrome={chrome}
      pageBarSlot={barInTitlebar ? setBarSlot : undefined}
      topNav={top ? <TopNav runtime={runtime} badges={badges} /> : undefined}
      tools={top ? <TopTools search={search} settings={settings} account={account} /> : undefined}
    />
  )

  return (
    <ChromeHost chrome={chrome} host={shellHost.host}>
      <RailDense value={denseRail}>
        <RailControlProvider value={railControl}>
          <RailViewProvider value={railViews.claim}>
            <RailWidthProvider value={railWidth}>
              <FavoritesContext value={top ? null : favoritesApi}>
                <ShellOverlayContext value={overlaySlot}>
                  <ShellDockContext value={dock}>
                    <TitlebarSlotContext value={barInTitlebar ? barSlot : null}>
                      <ShellGrid
                        rootRef={attachRoot}
                        rail={rail.state}
                        frame={frame}
                        material={material}
                        titlebar={titlebar}
                        compactHeader={compactHeader}
                        asideWidth={model.width}
                        dockWidth={dockModel.width}
                        railOpenWidth={railWidth.width}
                        layout={layout}
                        column={columnOpen}
                        roomy={roomy}
                      >
                        <SkipLink />
                        <RouteAnnouncer message={announcement} />
                        {!titlebar && !top && <BrandZone brand={brand} workspace={workspace} />}
                        {header}
                        {!top && (
                          <RailMount
                            pathname={pathname}
                            runtime={runtime}
                            brand={brand}
                            badges={badges}
                            blocks={blocks}
                            settings={settings}
                            account={account}
                            search={search}
                            workspace={workspace}
                          />
                        )}
                        <ColumnMount runtime={runtime} badges={badges} footers={columnFooter} />
                        <ShellSurface titlebar={titlebar}>
                          <ShellMain pending={pending}>{children}</ShellMain>
                          <AsideRegion
                            claim={regionClaim}
                            model={model}
                            regionRef={setOverlaySlot}
                          />
                          <DockRegion model={dockModel} regionRef={setDockSlot} />
                        </ShellSurface>
                        <PhoneNavMount {...phoneProps} brand={brand} search={search} />
                      </ShellGrid>
                    </TitlebarSlotContext>
                  </ShellDockContext>
                </ShellOverlayContext>
              </FavoritesContext>
            </RailWidthProvider>
          </RailViewProvider>
        </RailControlProvider>
      </RailDense>
    </ChromeHost>
  )
}
