/**
 * Root route: the persistent app shell for the playground.
 *
 * The whole navigation is ONE typed definition (`demo/nav-model.tsx`), handed to `AppShell nav={NAV}`.
 * The shell matches every destination against the live router for `active` and projects the one
 * declaration onto the rail, the phone section bar, the breadcrumb and the document title.
 *
 * `/sign-in`, `/register` (`auth/stub.ts`) and `/kit/panel-rail` render bare, outside the shell.
 *
 * Page content renders through `<Outlet />`; each destination is a file route under `routes/`.
 * The app's one `CommandPalette` sits inside the shell: it lists every nav destination and the
 * commands of `demo/commands.ts`, searches the other pages and the suppliers (`demo/palette-sources.ts`), takes `Mod+K`,
 * and the rail's search row opens it.
 */
import { navTarget } from 'basalt-ui/router'
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import {
  Outlet,
  createRootRouteWithContext,
  useNavigate,
  useRouterState,
  linkOptions,
} from '@tanstack/react-router'
import type { QueryClient } from '@tanstack/react-query'
import { AppearanceSwitcher } from 'basalt-ui/controls'
import { useConnection } from 'basalt-ui/data'
import { ConnectionIndicator, OverlayHost, ToastHost } from 'basalt-ui/page'
import { AppShell, CommandPalette } from 'basalt-ui/shell'
import { Building2, Globe, Palette } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { ComponentProps, ReactElement } from 'react'
import { BasaltMark, siteAction } from '../demo/brand-link'
import { groupsOf } from '../demo/catalogues'
import { COMMANDS } from '../demo/commands'
import { globals } from '../demo/globals'
import { label, loadGroup } from '../demo/i18n'
import { BRAND, WORKSPACE_NAMES } from '../demo/untranslated'
import { NAV } from '../demo/nav-model'
import { OVERLAYS } from '../demo/overlays'
import { PALETTE_SOURCES } from '../demo/palette-sources'
import { PeekLayer } from '../demo/peek-layer'
import { AUTH_PATHS, signOut, useSession } from '../auth/stub'
import { ACCENTS } from '../lib/accents'
import { onPaletteRequest } from '../lib/palette-open'
import { railListBlock, railListState } from '../demo/rail-list-demo'

type ShellProps = ComponentProps<typeof AppShell>

/**
 * Live per-destination badges. Static here, so it is hoisted: a fresh literal per render would be a
 * new identity into the shell on every commit. A real app memoizes its query result.
 */
const BADGES = { 'ref-mail': { count: 3 } }

/** Pages that are a screen's own frame (`PanelRail`), so they draw outside the shell. */
const OWN_FRAME_PATHS = ['/kit/panel-rail']

/** The fixture page that draws the shell's top layout (`routes/kit/top-layout.tsx`), reached by URL. */
const TOP_LAYOUT_PATH = '/kit/top-layout'

/** The page with a writing box at its foot: its toasts stand centred above the box. */
const CHAT_FOOT_PATH = '/kit/chat-foot'
/** The page that puts a `list` block in the rail (`routes/kit/rail-list.tsx`). */
const RAIL_LIST_PATH = '/kit/rail-list'

/** The fixture page of the shell's `roomy` spacing (`routes/kit/roomy.tsx`). */
const ROOMY_PATH = '/kit/roomy'

/** The app's data connection, read where it renders so the strip re-renders alone. */
function ConnectionStatus(): ReactElement {
  return <ConnectionIndicator connection={useConnection()} />
}

/**
 * The strip's trailing slot: the link back to basalt-ui.com, the connection state, then the
 * appearance popover (the same part the settings page's Appearance pane draws).
 */
const globalActions = (t: Translate): NonNullable<ShellProps['globalActions']> => [
  siteAction,
  {
    id: 'connection',
    kind: 'custom',
    label: t(msg`Connection`),
    mobile: 'hidden',
    render: () => <ConnectionStatus />,
  },
  {
    id: 'appearance',
    kind: 'popover',
    label: t(msg`Appearance`),
    icon: Palette,
    // Yields to the header's kebab where the row runs out of room.
    priority: 2,
    mobile: 'more',
    content: () => <AppearanceSwitcher accents={ACCENTS} />,
  },
]

/** `?chrome=native-overlay` shows the desktop window chrome in the browser: a 52 header with the lead strip and drag region. */
const CHROME: NonNullable<ShellProps['chrome']> =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('chrome') === 'native-overlay'
    ? 'native-overlay'
    : 'web'

/** What `useLingui` gives: the message tag of the active language. */
type Translate = ReturnType<typeof useLingui>['t']

/** The workspaces the switcher lists: the playground has no tenancy, so choosing one only changes the face. */
const WORKSPACES = [
  { id: 'basalt', label: BRAND, icon: BasaltMark },
  { id: 'acme', label: WORKSPACE_NAMES.acme, icon: Building2 },
  { id: 'globex', label: WORKSPACE_NAMES.globex, icon: Globe },
] as const

function RootLayout() {
  const { t } = useLingui()
  const navigate = useNavigate()
  const session = useSession()
  const bare = useRouterState({
    select: (s) => [...AUTH_PATHS, ...OWN_FRAME_PATHS].includes(s.location.pathname),
  })
  // The top-layout fixture: the same nav drawn in the header, for as long as its page is open.
  const top = useRouterState({ select: (s) => s.location.pathname === TOP_LAYOUT_PATH })
  const chatFoot = useRouterState({ select: (s) => s.location.pathname === CHAT_FOOT_PATH })
  const roomy = useRouterState({ select: (s) => s.location.pathname === ROOMY_PATH })
  const railList = useRouterState({ select: (s) => s.location.pathname === RAIL_LIST_PATH })
  const listState = useSyncExternalStore(
    railListState.subscribe,
    railListState.get,
    railListState.get,
  )
  const railBlocks = railList ? { blocks: [railListBlock(listState)], railDefaultWidth: 280 } : {}
  const [paletteOpen, setPaletteOpen] = useState(false)
  // a page that shows how the palette presents itself asks the one palette to open
  useEffect(() => onPaletteRequest(() => setPaletteOpen(true)), [])
  const [workspaceId, setWorkspaceId] = useState<string>(WORKSPACES[0].id)
  const current = WORKSPACES.find((w) => w.id === workspaceId) ?? WORKSPACES[0]

  // The auth pages and a screen's own frame draw outside the shell: no rail, no header, no palette.
  // The shell paints the page surface, so the bare branch paints it too, or the text and the focus ring sit on a transparent body.
  if (bare) {
    return (
      <div className="min-h-dvh bg-background font-sans text-foreground">
        <Outlet />
        <ToastHost />
      </div>
    )
  }

  const account: NonNullable<ShellProps['account']> =
    session === null
      ? { status: 'signed-out', onSignIn: () => void navigate({ to: '/sign-in' }) }
      : { status: 'signed-in', name: session.username, detail: session.email, onSignOut: signOut }

  return (
    <AppShell
      nav={NAV}
      brand={{ name: BRAND, logo: BasaltMark }}
      badges={BADGES}
      {...(top ? { layout: 'top' as const } : railBlocks)}
      roomy={roomy}
      search={{ onOpen: () => setPaletteOpen(true) }}
      globalActions={globalActions(t)}
      settings={{
        mode: 'menu',
        items: [
          {
            id: 'preferences',
            label: t`Preferences`,
            onClick: () => void navigate({ to: '/settings' }),
          },
          {
            id: 'billing',
            label: t`Billing`,
            onClick: () => void navigate({ to: '/settings', hash: 'billing' }),
          },
          {
            id: 'language',
            label: t`Language`,
            onClick: () => OVERLAYS.open('language'),
          },
        ],
      }}
      account={account}
      workspace={{
        current,
        options: WORKSPACES,
        onSwitch: setWorkspaceId,
        manage: { label: t`Manage workspaces`, href: navTarget(linkOptions({ to: '/settings' })) },
      }}
      chrome={CHROME}
    >
      <Outlet />
      <PeekLayer />
      <OverlayHost overlays={OVERLAYS} />
      <ToastHost position={chatFoot ? 'bottom-center' : 'bottom-right'} />
      <CommandPalette
        commands={COMMANDS}
        sources={PALETTE_SOURCES}
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
      />
    </AppShell>
  )
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { title: label(msg`Home`) },
  // A route's own catalogue is loaded before it renders; the frame's is the provider's.
  beforeLoad: ({ location }) => Promise.all(groupsOf(location.pathname).map(loadGroup)),
  validateSearch: globals.validateSearch,
  search: { middlewares: globals.middlewares },
  component: RootLayout,
})
