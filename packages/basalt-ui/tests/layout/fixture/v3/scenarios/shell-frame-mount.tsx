/**
 * The shell-frame scenario's browser half: `AppShell` under a memory router, a `Page` with a
 * `PageBar`, a table of `rows` rows and an optional `PageAside`. `shell-frame.ts` loads it on mount.
 */
import '../../tailwind-layers.css'
import '../../tailwind.generated.css'
import {
  Link,
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  linkOptions,
} from '@tanstack/react-router'
import type { LocationRewrite } from '@tanstack/react-router'
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { useAppForm } from '../../../../../src/form'
import { defineOverlays } from '../../../../../src/page/define-overlays'
import { Dock } from '../../../../../src/page/dock'
import { OverlayHost } from '../../../../../src/page/overlay-host'
import { Page } from '../../../../../src/page/page'
import { PageAside } from '../../../../../src/page/page-aside'
import { Peek } from '../../../../../src/page/peek'
import { PageBar } from '../../../../../src/page/page-bar'
import { Section } from '../../../../../src/page/section'
import type { ControlHandle, ControlsSlot } from '../../../../../src/core/ports'
import { col } from '../../../../../src/table/core/kinds'
import { DataTable } from '../../../../../src/table/parts/data-table'
import { useDataTable } from '../../../../../src/table/use-data-table'
import { AppShell } from '../../../../../src/shell/app-shell'
import { Button } from '../../../../../src/ui/button'
import { Dialog, DialogContent } from '../../../../../src/ui/dialog'
import { Input } from '../../../../../src/ui/input'
import { Sheet, SheetContent, SheetTrigger } from '../../../../../src/ui/sheet'
import { Card } from '../../../../../src/ui/card'
import type { AppShellProps } from '../../../../../src/shell/contract'
import type { FixtureSpec } from '../../spec'
import type { ShellFrameSpec } from './shell-frame'

type SheetOptions = Exclude<NonNullable<ShellFrameSpec['shellFrame']>['sheet'], boolean | undefined>
import { defineNav, navTarget } from '../../../../../tests/support/router-nav'
import { defineControls } from '../../../../../src/router/controls/define'
import { field } from '../../../../../src/router/controls/field'
import { usePeek } from '../../../../../src/router/peek'

const RESET = document.createElement('style')
RESET.textContent =
  '*,::before,::after{box-sizing:border-box}body{margin:0}table{border-collapse:collapse}'

function linkStylesheet(): Promise<void> {
  if (document.querySelector('link[data-shell-frame]') !== null) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = '/main.css'
    link.dataset['shellFrame'] = ''
    link.addEventListener('load', () => resolve())
    link.addEventListener('error', () =>
      reject(new Error('LAYOUT: the fixture bundle emitted no main.css')),
    )
    document.head.append(link)
  })
}

const NAV = defineNav({
  sections: [
    {
      id: 'main',
      label: 'Main',
      items: [
        { id: 'home', label: 'Overview', link: { to: '/' } },
        { id: 'runs', label: 'Runs', link: { to: '/runs' } },
      ],
    },
  ],
})

const COLUMN_NAV = defineNav({
  sections: [
    {
      id: 'main',
      label: 'Main',
      items: [
        { id: 'home', label: 'Overview', link: { to: '/' } },
        {
          id: 'files',
          label: 'Files',
          link: { to: '/files/recent' },
          sections: [
            {
              id: 'library',
              label: 'Library',
              items: [
                { id: 'recent', label: 'Recent', link: { to: '/files/recent' } },
                { id: 'shared', label: 'Shared', link: { to: '/files/shared' } },
              ],
            },
          ],
        },
      ],
    },
  ],
})

const controls: ControlsSlot = {
  kind: 'controls-slot',
  count: 1,
  render: () => (
    <button type="button" className="h-ctl rounded-ctrl bg-secondary px-3 text-sm">
      Last 7 days
    </button>
  ),
}

const GLOBAL_ACTIONS: NonNullable<AppShellProps['globalActions']> = [
  {
    kind: 'custom',
    id: 'timer',
    label: 'Timer',
    render: () => <span className="text-sm">00:42</span>,
  },
]

/** A boolean handle over a module cell; the document attribute is what the test reads back. */
function boundAsideState(initial: boolean): ControlHandle<boolean> {
  let value = initial
  const listeners = new Set<() => void>()
  const publish = (): void => {
    document.documentElement.dataset['asideState'] = String(value)
    for (const listener of listeners) listener()
  }
  publish()
  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }
  return {
    key: 'aside',
    kind: 'boolean',
    useValue: () => [
      useSyncExternalStore(
        subscribe,
        () => value,
        () => value,
      ),
      (next) => {
        value = next
        publish()
      },
    ],
    useSource: () => ({ source: 'own', inherited: undefined }),
    clear: () => {},
    isDefault: false,
  }
}

/** A string handle over a module cell: the open record's id, `''` when none. */
function boundRecordState(initial: string): ControlHandle<string> {
  let value = initial
  const listeners = new Set<() => void>()
  const publish = (): void => {
    document.documentElement.dataset['asideRecord'] = value
    for (const listener of listeners) listener()
  }
  publish()
  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }
  return {
    key: 'record',
    kind: 'string',
    useValue: () => [
      useSyncExternalStore(
        subscribe,
        () => value,
        () => value,
      ),
      (next) => {
        value = next
        publish()
      },
    ],
    useSource: () => ({ source: 'own', inherited: undefined }),
    clear: () => {
      value = ''
      publish()
    },
    isDefault: false,
  }
}

type Run = { id: string; name: string; seconds: number }

const runsOf = (length: number): readonly Run[] =>
  Array.from({ length }, (_, i) => ({ id: `run-${i}`, name: `Run ${i}`, seconds: i }))

/** A table whose `detail` and `detailTitle` are all the wiring: no host, no URL field. */
function DetailTable({
  runs = 6,
  present,
}: {
  runs?: number
  present?: NonNullable<ShellFrameSpec['shellFrame']>['present']
}): ReactElement {
  const c = col<Run>()
  const [data] = useState(() => runsOf(runs))
  const table = useDataTable<Run>({
    id: 'shell-frame-runs',
    label: 'Runs',
    columns: [c.text('name', { header: 'Name' }), c.number('seconds', { header: 'Seconds' })],
    data,
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
    detail: (row) => <p data-testid="detail-body">{row.name} facts</p>,
    detailTitle: (row) => `${row.name} details`,
    ...(present !== undefined && { detailDefaultPresent: present }),
  })
  return <DataTable table={table} />
}

/** An open `Dock`, or one a button opens and closes (`dock: 'toggle'`). */
function DockHarness({ mode }: { mode: true | 'toggle' }): ReactElement {
  const [open, setOpen] = useState(mode === true)
  return (
    <>
      {mode === 'toggle' && (
        <button type="button" data-testid="dock-toggle" onClick={() => setOpen((v) => !v)}>
          toggle dock
        </button>
      )}
      {open && (
        <Dock
          title="Issue 12"
          tag="#12"
          present="popup"
          fullPage={navTarget(linkOptions({ to: '/runs' }))}
          onClose={() => {
            setOpen(false)
            document.documentElement.dataset['dockClosed'] = ''
          }}
        >
          {Array.from({ length: 60 }, (_, i) => (
            <p key={i} data-testid="dock-line">
              Line {i}
            </p>
          ))}
        </Dock>
      )}
    </>
  )
}

/** An open `Sheet`; with `form` it holds a field, a body longer than the sheet and a footer button. */
function SheetHarness({ options }: { options: SheetOptions }): ReactElement {
  const { form = false, snapPoints, defaultSnapPoint, fill = false, aboveBar = false } = options
  const { className } = options
  const [rest, setRest] = useState('')
  return (
    <Sheet
      defaultOpen
      fill={fill}
      onSnapPointChange={setRest}
      {...(snapPoints !== undefined && { snapPoints })}
      {...(defaultSnapPoint !== undefined && { defaultSnapPoint })}
      {...(aboveBar && { modeless: true, bottomInset: 'var(--basalt-phone-bar-h, 0px)' })}
    >
      {fill && !aboveBar && <SheetTrigger data-testid="sheet-open">Open run</SheetTrigger>}
      <SheetContent
        title="Edit run"
        tag="#12"
        {...(className !== undefined && { className })}
        {...(form && {
          footer: (
            <Button variant="primary" data-testid="sheet-save">
              Save
            </Button>
          ),
        })}
      >
        <p data-testid="sheet-body" data-rest={rest}>
          Form
        </p>
        {form && (
          <>
            <Input aria-label="Run name" data-testid="field-sheet" placeholder="Run name" />
            {Array.from({ length: 24 }, (_, i) => (
              <p key={i}>Note {i}</p>
            ))}
            <Input aria-label="Owner" data-testid="field-sheet-end" placeholder="Owner" />
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

/** A basalt form: a field and a Save footer. Typing into it holds the enclosing panel's guard. */
function GuardForm(): ReactElement {
  const form = useAppForm({ defaultValues: { name: 'Hex bolt' }, onSubmit: () => {} })
  return (
    <form.AppForm>
      <form.Form>
        <form.Field name="name">
          {(f) => (
            <Input
              aria-label="Part name"
              data-testid="field-guard"
              value={f.state.value}
              onChange={(event) => f.handleChange(event.target.value)}
            />
          )}
        </form.Field>
        <form.Footer actions={[{ label: 'Save', primary: true }]} />
      </form.Form>
    </form.AppForm>
  )
}

/** One open panel kind around `GuardForm`; its close unmounts it, so the test reads "closed" off the DOM. */
function GuardHarness({
  kind,
}: {
  kind: NonNullable<NonNullable<ShellFrameSpec['shellFrame']>['guard']>
}): ReactElement | null {
  const [open, setOpen] = useState(true)
  const [overlays] = useState(() =>
    defineOverlays({
      'part:dialog': { title: 'Edit part', render: () => <GuardForm /> },
      'part:sheet': { title: 'Edit part', present: 'sheet', render: () => <GuardForm /> },
    }),
  )
  useEffect(() => {
    if (kind === 'overlay-dialog') overlays.open('part:dialog')
    if (kind === 'overlay-sheet') overlays.open('part:sheet')
  }, [kind, overlays])
  const close = (): void => setOpen(false)
  if (kind === 'overlay-dialog' || kind === 'overlay-sheet')
    return <OverlayHost overlays={overlays} />
  if (!open) return null
  if (kind === 'peek')
    return (
      <Peek title="Issue 12" tag="#12" onClose={close}>
        <GuardForm />
      </Peek>
    )
  if (kind === 'dock')
    return (
      <Dock title="Issue 12" tag="#12" present="popup" onClose={close}>
        <GuardForm />
      </Dock>
    )
  if (kind === 'sheet')
    return (
      <Sheet defaultOpen onOpenChange={(next) => !next && close()}>
        <SheetContent title="Edit part" tag="#12">
          <GuardForm />
        </SheetContent>
      </Sheet>
    )
  return (
    <Dialog defaultOpen onOpenChange={(next) => !next && close()}>
      <DialogContent title="Edit part">
        <GuardForm />
      </DialogContent>
    </Dialog>
  )
}

/** The aside's content; it counts its mounts, so a second copy of the panel is visible to the test. */
function AsideBody(): ReactElement {
  useEffect(() => {
    window.basaltAsideMounts.total += 1
    window.basaltAsideMounts.live += 1
    return () => {
      window.basaltAsideMounts.live -= 1
    }
  }, [])
  return <p data-testid="aside-body">Facts</p>
}

function Body({ options }: { options: NonNullable<ShellFrameSpec['shellFrame']> }): ReactElement {
  const { rows = 12, aside = false, bar = true, detailTable = false } = options
  const { state, record, ...asideProps } = typeof aside === 'object' ? aside : {}
  const [handle] = useState<ControlHandle<boolean> | ControlHandle<string> | undefined>(() => {
    if (record !== undefined) return boundRecordState(record)
    return state === undefined ? undefined : boundAsideState(state)
  })
  if (options.fill === true) {
    return (
      <Page area="runs" fill>
        <PageBar title="Runs" controls={controls} />
        <DetailTable />
      </Page>
    )
  }
  return (
    <Page area="runs">
      {bar && (
        <PageBar
          title="Runs"
          controls={controls}
          actions={[{ id: 'new', label: 'New run', primary: true, onClick: () => {} }]}
        />
      )}
      {!bar && <h1 className="sr-only">Runs</h1>}
      {options.card === true && (
        <Card>
          <p className="text-sm">Card body</p>
        </Card>
      )}
      <Section title="Latency">
        {detailTable ? (
          <DetailTable
            {...(options.runs !== undefined && { runs: options.runs })}
            {...(options.present !== undefined && { present: options.present })}
          />
        ) : (
          <table data-testid="table" className="w-full text-sm">
            <tbody>
              {Array.from({ length: rows }, (_, i) => (
                <tr key={i} data-testid="row" className="border-b border-border">
                  <td className="h-8 px-2">run-{i}</td>
                  <td className="h-8 px-2">{i} s</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
      {options.prefix !== undefined && <RecordLinks />}
      {options.peek === true && (
        <Peek
          title="Issue 12"
          tag="#12"
          fullPage={navTarget(linkOptions({ to: '/runs' }))}
          onClose={() => {
            document.documentElement.dataset['peekClosed'] = ''
          }}
        >
          {Array.from({ length: 60 }, (_, i) => (
            <p key={i} data-testid="peek-line">
              Line {i}
            </p>
          ))}
        </Peek>
      )}
      {options.dock !== undefined && options.dock !== false && <DockHarness mode={options.dock} />}
      {options.guard !== undefined && <GuardHarness kind={options.guard} />}
      {options.pageField === true && (
        <Input aria-label="Search runs" data-testid="field-page" placeholder="Search runs" />
      )}
      {options.sheet !== undefined && options.sheet !== false && (
        <SheetHarness options={options.sheet === true ? {} : options.sheet} />
      )}
      {aside !== false && (
        <PageAside
          title="Run details"
          {...asideProps}
          {...(handle !== undefined && { state: handle })}
        >
          <AsideBody />
        </PageAside>
      )}
    </Page>
  )
}

/** A locale prefix the router reads and writes: `/de/issues/12` is `/issues/12` inside the router. */
function localeRewrite(prefix: string): LocationRewrite {
  return {
    input: ({ url }) => {
      const next = new URL(url.href)
      const inside = next.pathname === prefix || next.pathname.startsWith(`${prefix}/`)
      if (inside) next.pathname = next.pathname.slice(prefix.length) || '/'
      return next
    },
    output: ({ url }) => {
      const next = new URL(url.href)
      next.pathname = `${prefix}${next.pathname}`
      return next
    },
  }
}

const peekControls = defineControls({
  id: 'shell-frame-peek',
  scope: 'global',
  fields: { peek: field.string('') },
})

const RECORD_KINDS = { issue: '/issues/$id' } as const

/** A record link `usePeek` opens in place: its href carries the router's prefix, and a plain click opens the peek. */
function RecordLinks(): ReactElement {
  const peek = usePeek({ field: peekControls.field.peek, kinds: RECORD_KINDS })
  return (
    <>
      <nav aria-label="Records">
        <Link to="/issues/$id" params={{ id: '12' }} data-testid="record-link">
          Issue 12
        </Link>
      </nav>
      {peek.open !== null && (
        <Peek
          title={`Issue ${peek.open.id}`}
          tag={`#${peek.open.id}`}
          {...(peek.fullPage !== null && { fullPage: peek.fullPage })}
          onClose={peek.close}
        >
          <p>Issue {peek.open.id}</p>
        </Peek>
      )}
    </>
  )
}

let root: Root | null = null

export async function mount(spec: FixtureSpec, container: HTMLElement): Promise<void> {
  await linkStylesheet()
  root?.unmount()
  if (!RESET.isConnected) document.head.append(RESET)
  const options = (spec as ShellFrameSpec).shellFrame ?? {}
  localStorage.clear()
  if (options.present !== undefined) {
    // A bare `Peek`'s kind and the detail table's own.
    for (const kind of ['record', 'shell-frame-runs']) {
      localStorage.setItem(
        `basalt:panel:${kind}:present`,
        JSON.stringify({ v: 1, value: options.present }),
      )
    }
  }
  if (options.rail !== undefined) {
    localStorage.setItem(
      'basalt:basalt-sidebar-collapsed',
      JSON.stringify({ v: 1, value: options.rail === 'collapsed' }),
    )
  }
  const rootRoute = createRootRoute({
    validateSearch: peekControls.validateSearch,
    search: { middlewares: peekControls.middlewares },
    component: () => (
      <AppShell
        nav={options.nav === 'column' ? COLUMN_NAV : NAV}
        brand={{ name: 'Basalt' }}
        globalActions={GLOBAL_ACTIONS}
        {...(options.nav === 'top' && { layout: 'top' as const })}
        {...(options.nav === 'column' && {
          columnFooter: { files: { kind: 'progress' as const, label: 'Storage', value: 0.62 } },
        })}
        {...(options.compactHeader !== undefined && { compactHeader: options.compactHeader })}
        {...(options.frame !== undefined && { frame: options.frame })}
      >
        <Outlet />
      </AppShell>
    ),
  })
  const index = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: () => <Body options={options} />,
  })
  const recent = createRoute({
    getParentRoute: () => rootRoute,
    path: '/files/recent',
    component: () => <Body options={options} />,
  })
  const issue = createRoute({
    getParentRoute: () => rootRoute,
    path: '/issues/$id',
    component: () => <p>Issue page</p>,
  })
  const start = options.nav === 'column' ? '/files/recent' : '/'
  const router = createRouter({
    routeTree: rootRoute.addChildren([index, recent, issue]),
    history: createMemoryHistory({
      initialEntries: [options.prefix === undefined ? start : `${options.prefix}${start}`],
    }),
    ...(options.prefix !== undefined && { rewrite: localeRewrite(options.prefix) }),
  })
  root = createRoot(container)
  root.render(<RouterProvider router={router} />)
}
