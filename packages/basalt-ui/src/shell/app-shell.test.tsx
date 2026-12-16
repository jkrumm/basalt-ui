/**
 * `AppShell` without a browser layout: the server markup, hydration, the route announcer, the
 * document title and the print scheme. Geometry is `tests/layout/shell-frame.layout.test.ts`.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { PageBar } from '../page/page-bar'
import { Page } from '../page/page'
import { navFor } from '../router/nav/registry'
import { flattenNavEntries } from '../router/nav/resolve-active'
import { AppShell } from './app-shell'
import type { AppShellProps } from './contract'
import { defineNav } from '../../tests/support/router-nav'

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

function makeRouter(
  entry = '/',
  titleCount?: number,
  documentTitle?: AppShellProps['documentTitle'],
) {
  const root = createRootRoute({
    component: () => (
      <AppShell
        nav={NAV}
        brand={{ name: 'Basalt' }}
        titleCount={titleCount}
        documentTitle={documentTitle}
      >
        <Outlet />
      </AppShell>
    ),
  })
  const home = createRoute({
    getParentRoute: () => root,
    path: '/',
    component: () => <Page>Home</Page>,
  })
  const runs = createRoute({
    getParentRoute: () => root,
    path: '/runs',
    component: () => (
      <Page>
        <PageBar title="Run list" />
      </Page>
    ),
  })
  return createRouter({
    routeTree: root.addChildren([home, runs]),
    history: createMemoryHistory({ initialEntries: [entry] }),
  })
}

afterEach(() => {
  cleanup()
  document.title = ''
})

// Two audiences on one declaration: `files` and `admin` are what a reader's role leaves out.
const ROLE_NAV = defineNav({
  sections: [
    {
      id: 'a',
      label: 'Work',
      items: [
        { id: 'home', label: 'Overview', link: { to: '/' } },
        {
          id: 'runs',
          label: 'Runs',
          description: 'Every run of the pipeline',
          link: { to: '/runs' },
        },
      ],
    },
    { id: 'b', label: 'Data', items: [{ id: 'files', label: 'Files', link: { to: '/files' } }] },
    { id: 'c', label: 'Logs', items: [{ id: 'logs', label: 'Logs', link: { to: '/logs' } }] },
    { id: 'd', label: 'Hooks', items: [{ id: 'hooks', label: 'Hooks', link: { to: '/hooks' } }] },
    {
      id: 'e',
      label: 'Team',
      items: [
        { id: 'admin', label: 'Admin', link: { to: '/admin' } },
        { id: 'billing', label: 'Billing', link: { to: '/billing' } },
      ],
    },
  ],
})

type Happy = { happyDOM: { setViewport: (size: { width: number; height: number }) => void } }

let setHidden: (hidden: string[]) => void = () => {}

function RoleShell({ initial }: { initial: string[] }) {
  const [hidden, set] = useState(initial)
  useEffect(() => {
    setHidden = set
  }, [set])
  return (
    <AppShell nav={ROLE_NAV} brand={{ name: 'Basalt' }} hidden={hidden}>
      <Outlet />
    </AppShell>
  )
}

function makeRoleRouter(entry: string, hidden: string[]) {
  const root = createRootRoute({ component: () => <RoleShell initial={hidden} /> })
  // `/admin` claims no page title, so the nav label is the only name its page has.
  const page = (path: string, title: string | undefined) =>
    createRoute({
      getParentRoute: () => root,
      path,
      component: () => <Page>{title !== undefined && <PageBar title={title} />}</Page>,
    })
  return createRouter({
    routeTree: root.addChildren(
      [
        ['/', 'Overview'],
        ['/runs', 'Runs'],
        ['/files', 'Files'],
        ['/logs', 'Logs'],
        ['/hooks', 'Hooks'],
        ['/admin', undefined],
        ['/billing', 'Billing'],
      ].map(([path, title]) => page(path!, title)),
    ),
    history: createMemoryHistory({ initialEntries: [entry] }),
  })
}

const rail = (): HTMLElement =>
  document.querySelector<HTMLElement>('[data-slot="shell-rail"]') as HTMLElement
const railLink = (name: string): HTMLElement | null =>
  [...rail().querySelectorAll<HTMLElement>('a')].find((el) => el.textContent === name) ?? null

describe('AppShell on the server', () => {
  test('renders the rail and the section bar, the skip link and one main', async () => {
    const router = makeRouter()
    await router.load()
    const html = renderToString(<RouterProvider router={router} />)
    expect(html).toContain('data-slot="shell-rail"')
    expect(html).toContain('data-slot="shell-phone-bar"')
    expect(html).toContain('data-slot="shell-skip"')
    expect(html.match(/<main/g)).toHaveLength(1)
    expect(html).toContain('data-rail="auto"')
    // The breadcrumb is the nav-derived label: nothing has claimed the title yet.
    expect(html).toContain('data-slot="page-breadcrumb-leaf">Overview<')
  })

  test('registers the declared nav against its router', async () => {
    const router = makeRouter()
    await router.load()
    renderToString(<RouterProvider router={router} />)
    expect(navFor(router)).toBe(NAV as never)
  })

  test('hydrates the server markup without a mismatch', async () => {
    const router = makeRouter()
    await router.load()
    const html = renderToString(<RouterProvider router={router} />)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const errors = spyOn(console, 'error').mockImplementation(() => {})
    const warnings = spyOn(console, 'warn').mockImplementation(() => {})
    const recoverable: unknown[] = []
    const clientRouter = makeRouter()
    await clientRouter.load()
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, <RouterProvider router={clientRouter} />, {
        onRecoverableError: (error) => recoverable.push(error),
      })
    })
    expect(recoverable).toEqual([])
    expect(errors.mock.calls.map(String)).toEqual([])
    expect(warnings.mock.calls.map(String)).toEqual([])
    errors.mockRestore()
    warnings.mockRestore()
    act(() => root?.unmount())
    container.remove()
  })
})

describe('AppShell in the client', () => {
  test('composes the document title from the page and the brand', async () => {
    const router = makeRouter('/runs')
    render(<RouterProvider router={router} />)
    await waitFor(() => expect(document.title).toBe('Run list · Basalt'))
  })

  test('prefixes the document title with the live count from the one shell write', async () => {
    render(<RouterProvider router={makeRouter('/runs', 3)} />)
    await waitFor(() => expect(document.title).toBe('(3) Run list · Basalt'))
  })

  test('a documentTitle function writes the whole title from the page, brand and count', async () => {
    render(
      <RouterProvider
        router={makeRouter('/runs', 3, ({ page, brand, count }) => `${brand}/${page}/${count}`)}
      />,
    )
    await waitFor(() => expect(document.title).toBe('Basalt/Run list/3'))
  })

  test.each([
    ['a fixed documentTitle', () => 'Neutral'],
    ['documentTitle={false}', false as const],
  ])('%s keeps the tab while the crumb and announcer name the page', async (_, option) => {
    document.title = 'Neutral'
    const router = makeRouter('/', undefined, option)
    render(<RouterProvider router={router} />)
    const text = (slot: string): string =>
      document.querySelector(`[data-slot="${slot}"]`)?.textContent ?? 'missing'
    await waitFor(() => expect(text('page-breadcrumb-leaf')).toBe('Overview'))
    await act(() => router.navigate({ to: '/runs' }))
    await waitFor(() => expect(text('shell-announcer')).toBe('Run list · Basalt'))
    expect(text('page-breadcrumb-leaf')).toBe('Run list')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Run list')
    expect(document.title).toBe('Neutral')
  })

  test('falls back to the active nav label when the page claims no title', async () => {
    render(<RouterProvider router={makeRouter('/')} />)
    await waitFor(() => expect(document.title).toBe('Overview · Basalt'))
  })

  test('announces the new title after a pathname change, not on the first render', async () => {
    const router = makeRouter('/')
    render(<RouterProvider router={router} />)
    await waitFor(() => expect(document.title).toBe('Overview · Basalt'))
    const announcer = (): string =>
      document.querySelector('[data-slot="shell-announcer"]')?.textContent ?? 'missing'
    expect(announcer()).toBe('')
    await act(() => router.navigate({ to: '/runs' }))
    await waitFor(() => expect(announcer()).toBe('Run list · Basalt'))
  })

  test('a search-only change announces nothing', async () => {
    const router = makeRouter('/')
    render(<RouterProvider router={router} />)
    await waitFor(() => expect(document.title).toBe('Overview · Basalt'))
    await act(() => router.navigate({ to: '/', search: { q: 'x' } as never }))
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    expect(document.querySelector('[data-slot="shell-announcer"]')?.textContent).toBe('')
  })

  test('prints in the light scheme and puts the scheme back', async () => {
    document.documentElement.setAttribute('data-theme', 'dark')
    render(<RouterProvider router={makeRouter('/')} />)
    await waitFor(() => expect(document.title).toBe('Overview · Basalt'))
    window.dispatchEvent(new Event('beforeprint'))
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    window.dispatchEvent(new Event('afterprint'))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    document.documentElement.removeAttribute('data-theme')
  })

  test('the frame carries the data-slot of every part it renders', async () => {
    render(<RouterProvider router={makeRouter('/')} />)
    await waitFor(() => expect(document.title).toBe('Overview · Basalt'))
    for (const name of [
      'shell',
      'shell-skip',
      'shell-header',
      'shell-lead',
      'shell-breadcrumb',
      'shell-main',
      'shell-aside',
      'shell-rail',
      'shell-phone-bar',
    ]) {
      expect(document.querySelector(`[data-slot="${name}"]`), name).not.toBeNull()
    }
    expect(document.querySelector('main')?.getAttribute('tabindex')).toBe('-1')
  })

  test('a hidden id is absent from the rail, the phone More tray and the palette commands', async () => {
    const router = makeRoleRouter('/', ['admin'])
    render(<RouterProvider router={router} />)
    await waitFor(() => expect(railLink('Billing')).not.toBeNull())
    expect(railLink('Admin')).toBeNull()
    const ids = flattenNavEntries(navFor(router)!).map((entry) => entry.item.id)
    expect(ids).toContain('billing')
    expect(ids).not.toContain('admin')
    cleanup()

    ;(window as unknown as Happy).happyDOM.setViewport({ width: 390, height: 844 })
    render(<RouterProvider router={makeRoleRouter('/', ['admin'])} />)
    await waitFor(() =>
      expect(document.querySelector('[data-slot="shell-phone-more"]')).not.toBeNull(),
    )
    fireEvent.click(document.querySelector('[data-slot="shell-phone-more"]') as HTMLElement)
    const tray = (): string =>
      document.querySelector('[data-slot="shell-phone-rail"]')?.textContent ?? ''
    await waitFor(() => expect(tray()).toContain('Billing'))
    expect(tray()).not.toContain('Admin')
    ;(window as unknown as Happy).happyDOM.setViewport({ width: 1024, height: 768 })
  })

  test('a hidden id that is the current path still gives the page title and the breadcrumb', async () => {
    const router = makeRoleRouter('/admin', ['admin'])
    render(<RouterProvider router={router} />)
    await waitFor(() => expect(document.title).toBe('Admin · Basalt'))
    expect(document.querySelector('[data-slot="page-breadcrumb-leaf"]')?.textContent).toBe('Admin')
    expect(railLink('Admin')).toBeNull()
    expect(rail().querySelector('[aria-current="page"]')).toBeNull()
  })

  test("changing hidden at runtime adds the row back without a remount of the other rows' links", async () => {
    const router = makeRoleRouter('/', ['admin'])
    render(<RouterProvider router={router} />)
    await waitFor(() => expect(railLink('Billing')).not.toBeNull())
    const billing = railLink('Billing')
    const overview = railLink('Overview')
    expect(railLink('Admin')).toBeNull()
    act(() => setHidden([]))
    await waitFor(() => expect(railLink('Admin')).not.toBeNull())
    expect(railLink('Billing')).toBe(billing)
    expect(railLink('Overview')).toBe(overview)
    act(() => setHidden(['files']))
    await waitFor(() => expect(railLink('Files')).toBeNull())
    expect(railLink('Admin')).not.toBeNull()
    expect(railLink('Billing')).toBe(billing)
  })

  test('a row with a description shows title and description on hover', async () => {
    const router = makeRoleRouter('/', [])
    render(<RouterProvider router={router} />)
    await waitFor(() => expect(railLink('Runs')).not.toBeNull())
    const runs = railLink('Runs') as HTMLElement
    Object.defineProperty(runs, 'matches', {
      configurable: true,
      value: (selector: string) => selector === ':focus-visible',
    })
    fireEvent.keyDown(document.body, { key: 'Tab' })
    act(() => runs.focus())
    await act(() => new Promise((done) => setTimeout(done, 40)))
    await waitFor(() =>
      expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toBe(
        'RunsEvery run of the pipeline',
      ),
    )
  })

  test('a row without one shows no tooltip while the rail is expanded', async () => {
    ;(window as unknown as Happy).happyDOM.setViewport({ width: 1440, height: 900 })
    const router = makeRoleRouter('/', [])
    render(<RouterProvider router={router} />)
    await waitFor(() => expect(railLink('Overview')).not.toBeNull())
    const home = railLink('Overview') as HTMLElement
    fireEvent.pointerOver(home, { pointerType: 'mouse' })
    fireEvent.focus(home)
    await act(() => new Promise((done) => setTimeout(done, 40)))
    expect(document.querySelector('[data-slot="tooltip"]')).toBeNull()
    ;(window as unknown as Happy).happyDOM.setViewport({ width: 1024, height: 768 })
  })
})
