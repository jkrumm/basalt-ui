/**
 * The touch-floor scenario's browser half: `AppShell` under a memory router with one page that holds
 * every part a thumb presses. `touch-floor.ts` loads it on mount.
 */
import '../../tailwind-layers.css'
import '../../tailwind.generated.css'
import './touch-floor.css'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  linkOptions,
} from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { memoryHandle } from '../../../../../src/controls/control-view.handles'
import { globalControls } from '../../../../../src/controls/globals'
import { filter as filterSpec } from '../../../../../src/controls/spec'
import { inAppHref } from '../../../../../src/core/href'
import { LinkContext } from '../../../../../src/core/link'
import type { IconComponent } from '../../../../../src/core/ports'
import { Page } from '../../../../../src/page/page'
import { PageBar } from '../../../../../src/page/page-bar'
import { SplitPage } from '../../../../../src/page/parts/split-page'
import { Section } from '../../../../../src/page/section'
import { routerDefaults } from '../../../../../src/router/defaults'
import { col } from '../../../../../src/table/core/kinds'
import { DataTable } from '../../../../../src/table/parts/data-table'
import { useDataTable } from '../../../../../src/table/use-data-table'
import { AppShell } from '../../../../../src/shell/app-shell'
import type { RailBlock } from '../../../../../src/shell/contract'
import { CommandPalette } from '../../../../../src/shell/commands/command-palette'
import { defineCommands } from '../../../../../src/shell/commands/define-commands'
import { Button } from '../../../../../src/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '../../../../../src/ui/collapsible'
import { InfoHint } from '../../../../../src/ui/info-hint'
import { Input } from '../../../../../src/ui/input'
import { VirtualList } from '../../../../../src/ui/virtual-list'
import { Segmented } from '../../../../../src/ui/segmented'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../../../src/ui/tabs'
import { defineNav, navTarget } from '../../../../support/router-nav'
import type { FixtureSpec } from '../../spec'
import type { TouchFloorSpec } from './touch-floor'

const RESET = document.createElement('style')
RESET.textContent = 'body{margin:0}'

function linkStylesheet(): Promise<void> {
  if (document.querySelector('link[data-touch-floor]') !== null) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = '/main.css'
    link.dataset['touchFloor'] = ''
    link.addEventListener('load', () => resolve())
    link.addEventListener('error', () =>
      reject(new Error('LAYOUT: the fixture bundle emitted no main.css')),
    )
    document.head.append(link)
  })
}

const Glyph: IconComponent = ({ className }) => (
  <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
  </svg>
)

const NAV = defineNav({
  sections: [
    {
      id: 'main',
      label: 'Main',
      items: [
        { id: 'home', label: 'Overview', icon: Glyph, link: { to: '/' } },
        { id: 'runs', label: 'Runs', icon: Glyph, link: { to: '/runs' } },
        { id: 'jobs', label: 'Jobs', icon: Glyph, link: { to: '/jobs' } },
      ],
    },
    {
      id: 'other',
      label: 'Other',
      collapsible: true,
      items: [{ id: 'docs', label: 'Docs', icon: Glyph, link: { to: '/docs' } }],
    },
  ],
})

const LIST = {
  kind: 'list',
  id: 'products',
  label: 'Products',
  icon: Glyph,
  more: { label: 'All', href: inAppHref('/products') },
  groups: [
    {
      id: 'argo',
      head: { name: 'Argo', href: inAppHref('/argo') },
      rows: [{ id: 'mail', title: 'Mail', href: inAppHref('/mail') }],
    },
  ],
} as const satisfies RailBlock

const COMMANDS = defineCommands({
  'run.new': { label: 'New run', group: 'Runs', run: () => {} },
})

const GLOBALS = globalControls([
  filterSpec(
    memoryHandle('tf-range', '30d', {
      kind: 'enum',
      options: [
        { value: '24h', label: 'Last 24 h' },
        { value: '30d', label: 'Last 30 days' },
      ],
    }),
    'Range',
  ),
])

const FILTERS = globalControls([
  filterSpec(
    memoryHandle('tf-state', 'all', {
      kind: 'enum',
      options: [
        { value: 'all', label: 'All' },
        { value: 'on', label: 'On' },
      ],
    }),
    'State',
  ),
])

type Run = { id: string; name: string; seconds: number }
const RUNS: readonly Run[] = [1, 2, 3].map((i) => ({
  id: `run-${i}`,
  name: `Run ${i}`,
  seconds: i,
}))

function RunTable({ windowed }: { windowed: boolean }): ReactElement {
  const c = col<Run>()
  const table = useDataTable<Run>({
    id: 'touch-floor-runs',
    label: 'Runs',
    columns: [c.text('name', { header: 'Name' }), c.number('seconds', { header: 'S' })],
    data: RUNS,
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
    onRowActivate: () => {},
  })
  return windowed ? (
    <DataTable table={table} virtual={VirtualList} height={{ maxRows: 6 }} />
  ) : (
    <DataTable table={table} />
  )
}

function Body({ split, windowed }: { split: boolean; windowed: boolean }): ReactElement {
  if (split) {
    return (
      <Page area="runs">
        <PageBar title="Runs" />
        <SplitPage
          selected
          onBack={() => {}}
          list={() => <p>List</p>}
          detail={() => <p>Detail</p>}
        />
      </Page>
    )
  }
  return (
    <Page area="runs">
      <PageBar
        title="Run 12"
        parent={{ label: 'Runs', href: navTarget(linkOptions({ to: '/runs' })) }}
        controls={FILTERS}
        actions={[{ id: 'new', label: 'New run', primary: true, onClick: () => {} }]}
      />
      <Section title="Parts">
        <div className="flex flex-col items-stretch gap-8">
          <Tabs defaultValue="a">
            <TabsList>
              <TabsTrigger value="a">All</TabsTrigger>
              <TabsTrigger value="b">Mine</TabsTrigger>
            </TabsList>
            <TabsContent value="a">All runs</TabsContent>
            <TabsContent value="b">My runs</TabsContent>
          </Tabs>
          <Segmented
            aria-label="Range"
            defaultValue="d"
            options={[
              { value: 'd', label: 'D' },
              { value: 'w', label: 'W' },
            ]}
          />
          <Segmented
            size="sm"
            aria-label="Unit"
            defaultValue="s"
            options={[
              { value: 's', label: 's' },
              { value: 'm', label: 'm' },
            ]}
          />
          <Input aria-label="Name" placeholder="Name" />
          <Input size="sm" aria-label="Tag" placeholder="Tag" />
          <p>
            Latency <InfoHint label="Latency">The time a run takes.</InfoHint>
          </p>
          <Collapsible>
            <CollapsibleTrigger>More</CollapsibleTrigger>
            <CollapsibleContent>Hidden facts</CollapsibleContent>
          </Collapsible>
          <div className="flex justify-end">
            <Button data-basalt-hit="" data-testid="hit" size="sm" shape="icon" aria-label="Star">
              <Glyph className="size-icon" />
            </Button>
          </div>
        </div>
      </Section>
      <Section title="Runs">
        <RunTable windowed={windowed} />
      </Section>
    </Page>
  )
}

let root: Root | null = null

export async function mount(spec: FixtureSpec, container: HTMLElement): Promise<void> {
  await linkStylesheet()
  root?.unmount()
  if (!RESET.isConnected) document.head.append(RESET)
  const options = (spec as TouchFloorSpec).touchFloor ?? {}
  localStorage.clear()
  if (options.rail !== undefined) {
    localStorage.setItem(
      'basalt:basalt-sidebar-collapsed',
      JSON.stringify({ v: 1, value: options.rail === 'collapsed' }),
    )
  }
  const rootRoute = createRootRoute({
    component: () => (
      <LinkContext value={routerDefaults().link}>
        <AppShell
          nav={NAV}
          {...(options.top === true
            ? { layout: 'top' as const }
            : {
                railOpens: options.over === true ? ('over' as const) : ('beside' as const),
                denseRail: options.dense === true,
                ...(options.list === true && { blocks: [LIST] }),
              })}
          brand={{ name: 'Basalt' }}
          search={{ onOpen: () => {} }}
          settings={{
            mode: 'menu',
            items: [{ id: 'general', label: 'General', onClick: () => {} }],
          }}
          account={{
            status: 'signed-in',
            name: 'Ada Lovelace',
            detail: 'ada@example.com',
            rows: [{ label: 'Manage account', onClick: () => {} }],
            onSignOut: () => {},
          }}
          globalControls={GLOBALS}
          globalActions={[
            { kind: 'button', id: 'sync', label: 'Sync', icon: Glyph, onClick: () => {} },
          ]}
        >
          <Outlet />
          <CommandPalette commands={COMMANDS} open={options.palette === true} />
        </AppShell>
      </LinkContext>
    ),
  })
  const index = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: () => <Body split={options.split === true} windowed={options.virtual === true} />,
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([index]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  root = createRoot(container)
  root.render(<RouterProvider router={router} />)
}
