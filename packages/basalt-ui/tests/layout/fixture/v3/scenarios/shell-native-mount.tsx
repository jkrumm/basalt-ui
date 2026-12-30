/**
 * The shell-native scenario's browser half: `AppShell` with the spec's `chrome`, three header
 * actions, a `CommandPalette` and the page. `shell-native.ts` loads it on mount.
 */
import '../../tailwind-layers.css'
import '../../tailwind.generated.css'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { Marked } from '../../../../../src/core/marked'
import { Page } from '../../../../../src/page/page'
import { PageBar } from '../../../../../src/page/page-bar'
import { Section } from '../../../../../src/page/section'
import { AppShell } from '../../../../../src/shell/app-shell'
import { CommandPalette } from '../../../../../src/shell/commands/command-palette'
import { defineCommands } from '../../../../../src/shell/commands/define-commands'
import type { ControlHandle } from '../../../../../src/core/ports'
import type { AppShellProps } from '../../../../../src/shell/contract'
import { Dialog, DialogContent } from '../../../../../src/ui/dialog'
import type { FixtureSpec } from '../../spec'
import type { ShellNativeSpec } from './shell-native'
import { defineNav } from '../../../../../tests/support/router-nav'

const RESET = document.createElement('style')
RESET.textContent = '*,::before,::after{box-sizing:border-box}body{margin:0}'

function linkStylesheet(): Promise<void> {
  if (document.querySelector('link[data-shell-native]') !== null) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = '/main.css'
    link.dataset['shellNative'] = ''
    link.addEventListener('load', () => resolve())
    link.addEventListener('error', () =>
      reject(new Error('LAYOUT: the fixture bundle emitted no main.css')),
    )
    document.head.append(link)
  })
}

const MAIN = {
  id: 'main',
  label: 'Main',
  items: [
    { id: 'home', label: 'Overview', link: { to: '/' } },
    { id: 'runs', label: 'Runs', link: { to: '/runs' } },
    { id: 'jobs', label: 'Jobs', link: { to: '/jobs' } },
  ],
} as const

const NAV = defineNav({ sections: [MAIN] })

const GROUPED_NAV = defineNav({
  sections: [
    MAIN,
    { id: 'ops', label: 'Ops', items: [{ id: 'docs', label: 'Docs', link: { to: '/docs' } }] },
  ],
})

const Glyph = ({ className }: { className?: string }): ReactElement => (
  <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
  </svg>
)

const noop = (): void => {}

const GLOBAL_ACTIONS: NonNullable<AppShellProps['globalActions']> = [
  { kind: 'button', id: 'sync', label: 'Sync', icon: Glyph, onClick: noop },
  { kind: 'button', id: 'alerts', label: 'Alerts', icon: Glyph, onClick: noop },
  {
    kind: 'popover',
    id: 'inbox',
    label: 'Inbox',
    icon: Glyph,
    badge: 3,
    content: () => <p className="p-2 text-sm">Nothing new</p>,
  },
]

const COMMANDS = defineCommands({
  'run.start': { label: 'Start run', group: 'Runs', chord: 'Mod+Enter', run: noop },
  'run.cancel': { label: 'Cancel run', group: 'Runs', keywords: ['stop', 'abort'], run: noop },
  'deploy.now': { label: 'Deploy now', group: 'Ops', chord: 'Mod+Shift+D', run: noop },
  'help.docs': { label: 'Open docs', group: 'Help', run: noop },
})

const VIEWS = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'done', label: 'Done' },
]

/** A field handle held in component state: the fixture needs no lane. */
function handle(kind: 'enum' | 'string', fallback: string): ControlHandle<string> {
  return {
    key: kind,
    kind,
    ...(kind === 'enum' && { options: VIEWS }),
    useValue: () => useState(fallback),
    useSource: () => ({ source: 'own', inherited: undefined }),
    clear: noop,
    isDefault: true,
  }
}

const TABS = { state: handle('enum', 'all'), label: 'Views' }
const SEARCH = { state: handle('string', ''), label: 'Search runs' }

function Body({
  dialogUnder,
  viewRow,
  identity,
  title,
}: {
  title: string
  dialogUnder: boolean
  viewRow: boolean
  identity: boolean
}): ReactElement {
  const [open, setOpen] = useState(dialogUnder)
  return (
    <Page area="runs">
      <PageBar
        title={title}
        {...(viewRow && { tabs: TABS, search: SEARCH })}
        {...(identity && { identity: { subtitle: 'Nightly' } })}
        actions={[{ id: 'new', label: 'New run', primary: true, onClick: noop }]}
      />
      <Section title="Latency">
        <p className="text-sm">Body</p>
        <button type="button" className="h-ctl rounded-ctrl bg-secondary px-3 text-sm">
          Focusable
        </button>
      </Section>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Underneath">A dialog that stays.</DialogContent>
      </Dialog>
    </Page>
  )
}

const recentRows = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `recent-${i}`,
    title: `Record ${i + 1}`,
    run: noop,
  }))

const PASSAGE =
  'The reader gets to the word Tablet only after a long run of words, which is why the passage is cut around it before it reaches the row.'

const passageRows = Array.from({ length: 6 }, (_, i) => ({
  id: `doc-${i}`,
  title: `Notes on the Tablet layout, part ${i + 1}`,
  detail: PASSAGE,
  kind: 'Document',
  run: noop,
}))

let root: Root | null = null

export async function mount(spec: FixtureSpec, container: HTMLElement): Promise<void> {
  await linkStylesheet()
  root?.unmount()
  if (!RESET.isConnected) document.head.append(RESET)
  const options = (spec as ShellNativeSpec).shellNative ?? {}
  localStorage.clear()
  if (options.rail !== undefined) {
    localStorage.setItem(
      'basalt:basalt-sidebar-collapsed',
      JSON.stringify({ v: 1, value: options.rail === 'collapsed' }),
    )
  }
  const rootRoute = createRootRoute({
    component: () => (
      <AppShell
        nav={options.groups === true ? GROUPED_NAV : NAV}
        brand={{ name: 'Basalt' }}
        globalActions={GLOBAL_ACTIONS}
        chrome={options.chrome ?? 'native-overlay'}
        material={options.material ?? 'solid'}
        pageBar={options.pageBar ?? 'band'}
      >
        <Outlet />
        <CommandPalette
          commands={COMMANDS}
          {...(options.palettePreview === true && {
            mark: true,
            groups: () => [{ label: 'Documents', rows: passageRows }],
            preview: (row: { title: string }, query: string) => (
              <>
                <h3 className="font-medium">
                  <Marked text={row.title} query={query} />
                </h3>
                {Array.from({ length: row.title.endsWith('1') ? 12 : 2 }, (_, i) => (
                  <p key={i} className="mt-2 text-muted-foreground">
                    <Marked text={PASSAGE} query={query} />
                  </p>
                ))}
              </>
            ),
          })}
          {...(options.paletteRows !== undefined && {
            groups: () => [{ label: 'Recent', rows: recentRows(options.paletteRows ?? 0) }],
          })}
        />
      </AppShell>
    ),
  })
  const page = (path: string) =>
    createRoute({
      getParentRoute: () => rootRoute,
      path,
      component: () => (
        <Body
          dialogUnder={options.dialogUnder === true}
          viewRow={options.pageBar !== undefined}
          identity={options.identity === true}
          title={options.title ?? 'Runs'}
        />
      ),
    })
  const router = createRouter({
    routeTree: rootRoute.addChildren([page('/'), page('/runs'), page('/jobs'), page('/docs')]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  root = createRoot(container)
  root.render(<RouterProvider router={router} />)
}
