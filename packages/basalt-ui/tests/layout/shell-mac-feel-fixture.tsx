/**
 * The `shell-mac-feel` fixture: a real `AppShell` under either chrome (`spec.chrome`) with one of each
 * thing a desktop window draws differently. A tree, a sortable list and a kanban card; a link inside
 * the app and two that leave it; a disabled button and a text field; a `ScrollArea` (thin bar, gutter)
 * and a `Segmented` (bar hidden on purpose); a filled button in the title row and one in the page.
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
import type { ReactElement } from 'react'
import { Board } from '../../src/cards/board'
import { KanbanCard } from '../../src/cards/kanban-card'
import { AppShell } from '../../src/shell/app-shell'
import type { ShellChrome } from '../../src/shell/contract'
import { Button } from '../../src/ui/button'
import { Input } from '../../src/ui/input'
import { ScrollArea } from '../../src/ui/scroll-area'
import { Segmented } from '../../src/ui/segmented'
import { SortableList, drag } from '../../src/ui/sortable-list'
import { Tree } from '../../src/ui/tree'
import { defineNav } from '../support/router-nav'
import type { FixtureSpec } from './fixture/spec'

const NAV = defineNav({
  sections: [
    { id: 'main', label: 'Main', items: [{ id: 'home', label: 'Overview', link: { to: '/' } }] },
  ],
})

const COLUMNS = [{ id: 'todo', label: 'To do' }] as const
const CARDS = { todo: [{ id: 't1', title: 'Fix the cache key', age: '1 h' }] }
const ROWS: readonly { id: string; label: string }[] = [
  { id: 's1', label: 'First' },
  { id: 's2', label: 'Second' },
]
const FILES: readonly { id: string; name: string }[] = [{ id: 'f1', name: 'README.md' }]
const RANGES = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
]

function Content(): ReactElement {
  return (
    <div className="flex w-96 flex-col gap-4 p-4">
      <p data-testid="content">Page content</p>
      <Button variant="primary" data-testid="content-primary">
        Save
      </Button>
      <Button disabled data-testid="disabled">
        Archive
      </Button>
      <a href="/elsewhere" data-testid="link-internal">
        Inside
      </a>
      <a href="/elsewhere" target="_blank" rel="noreferrer" data-testid="link-blank">
        New tab
      </a>
      <a href="https://example.com/docs" data-testid="link-origin">
        Other origin
      </a>
      <Input aria-label="Name" data-testid="input" />
      <Segmented aria-label="Range" defaultValue="7d" options={RANGES} />
      <ScrollArea className="h-24" data-testid="scroll">
        <div className="h-96">Long</div>
      </ScrollArea>
      <div data-testid="tree">
        <Tree
          label="Files"
          header={false}
          items={FILES}
          itemLabel={(f) => f.name}
          itemChildren={() => undefined}
        />
      </div>
      <div data-testid="sortable">
        <SortableList
          label="Order"
          items={ROWS}
          itemLabel={(item) => item.label}
          onMove={() => undefined}
        >
          {(item) => <span>{item.label}</span>}
        </SortableList>
      </div>
      <div data-testid="board">
        <Board
          label="Issues"
          columns={COLUMNS}
          items={CARDS}
          drag={drag}
          onMove={() => undefined}
          card={(item, move) => <KanbanCard {...item} move={move} />}
        />
      </div>
    </div>
  )
}

async function mount(chrome: ShellChrome): Promise<void> {
  const root = createRootRoute({
    component: () => (
      <AppShell
        nav={NAV}
        brand={{ name: 'Basalt' }}
        chrome={chrome}
        globalControls={{
          kind: 'controls-slot',
          count: 1,
          render: () => <Button variant="primary">New</Button>,
        }}
      >
        <Outlet />
      </AppShell>
    ),
  })
  const home = createRoute({ getParentRoute: () => root, path: '/', component: Content })
  const router = createRouter({
    routeTree: root.addChildren([home]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  const container = document.getElementById('root')
  if (!container) throw new Error('fixture host is missing #root')
  createRoot(container).render(<RouterProvider router={router} />)
}

;(
  window as unknown as { basaltMountFixture: (spec: FixtureSpec) => Promise<void> }
).basaltMountFixture = (spec) => mount(spec.chrome ?? 'web')
