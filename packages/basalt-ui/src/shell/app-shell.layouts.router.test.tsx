/**
 * The shell's two nav forms under a real router: a section column beside the rail, opened by the
 * item on the active path that carries `sections`, with its typed footer; and the top layout, the
 * same declaration as a header link row with no rail. Geometry is the layout suite's.
 */
import { act, cleanup, render, waitFor } from '@testing-library/react'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { afterEach, describe, expect, test } from 'bun:test'
import { BasaltProvider } from '../core/provider'
import { routerDefaults } from '../router/defaults'
import { Page } from '../page/page'
import { AppShell } from './app-shell'
import type { ShellLayout } from './contract'
import { defineNav } from '../../tests/support/router-nav'

const NAV = defineNav({
  sections: [
    {
      id: 'main',
      label: 'Main',
      items: [
        { id: 'home', label: 'Home', link: { to: '/' } },
        {
          id: 'files',
          label: 'Files',
          link: { to: '/files' },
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
        {
          id: 'ops',
          label: 'Ops',
          link: { to: '/ops' },
          children: [{ id: 'runs', label: 'Runs', link: { to: '/ops/runs' } }],
        },
      ],
    },
  ],
  pinned: [{ id: 'help', label: 'Help', link: { to: '/help' } }],
})

function mount(entry: string, layout: ShellLayout = 'rail') {
  const rootRoute = createRootRoute({
    component: () => (
      <AppShell
        nav={NAV}
        brand={{ name: 'Basalt' }}
        layout={layout}
        columnFooter={{
          files: { kind: 'progress', label: 'Storage', value: 0.62, detail: '6.2 of 10 GB' },
        }}
      >
        <Outlet />
      </AppShell>
    ),
  })
  const leaf = (path: string) =>
    createRoute({ getParentRoute: () => rootRoute, path, component: () => <Page>{path}</Page> })
  const router = createRouter({
    routeTree: rootRoute.addChildren(
      ['/', '/files', '/files/recent', '/files/shared', '/ops', '/ops/runs', '/help'].map(leaf),
    ),
    history: createMemoryHistory({ initialEntries: [entry] }),
  })
  const view = render(
    <BasaltProvider link={routerDefaults().link}>
      <RouterProvider router={router} />
    </BasaltProvider>,
  )
  return { router, ...view }
}

const q = (root: HTMLElement, selector: string): HTMLElement | null => root.querySelector(selector)

afterEach(cleanup)

describe('the section column', () => {
  test('opens on a column item, names its item, lights the row and keeps the rail item on the path', async () => {
    const { container } = mount('/files/shared')
    await waitFor(() => expect(q(container, '[data-slot=shell-column]')).not.toBeNull())
    const shell = q(container, '[data-slot=shell]')
    expect(shell?.hasAttribute('data-column')).toBe(true)
    const column = q(container, '[data-slot=shell-column]') as HTMLElement
    expect(column.getAttribute('data-column')).toBe('files')
    expect(q(column, '[data-slot=shell-column-title]')?.textContent).toBe('Files')
    const current = q(column, '[aria-current=page]')
    expect(current?.textContent).toContain('Shared')
    const railFiles = [
      ...container.querySelectorAll('[data-slot=shell-rail] [data-slot=shell-rail-row]'),
    ].find((row) => row.textContent?.includes('Files'))
    expect(railFiles?.hasAttribute('data-ancestor')).toBe(true)
    // The column's rows are not drawn again in the rail.
    expect(q(container, '[data-slot=shell-rail]')?.textContent).not.toContain('Shared')
  })

  test('closes its footer with the typed meter', async () => {
    const { container } = mount('/files')
    await waitFor(() => expect(q(container, '[data-slot=shell-column-footer]')).not.toBeNull())
    const footer = q(container, '[data-slot=shell-column-footer]') as HTMLElement
    expect(footer.getAttribute('data-kind')).toBe('progress')
    expect(footer.textContent).toContain('Storage')
    expect(footer.textContent).toContain('6.2 of 10 GB')
  })

  test('is absent where no item on the path has sections, and follows a navigation', async () => {
    const { container, router } = mount('/')
    await waitFor(() => expect(q(container, '[data-slot=shell-main]')).not.toBeNull())
    expect(q(container, '[data-slot=shell-column]')).toBeNull()
    expect(q(container, '[data-slot=shell]')?.hasAttribute('data-column')).toBe(false)
    await act(() => router.navigate({ to: '/files/recent' }))
    await waitFor(() => expect(q(container, '[data-slot=shell-column]')).not.toBeNull())
  })

  test('crumbs walk through the item that opens the column', async () => {
    const { container } = mount('/files/recent')
    await waitFor(() =>
      expect(q(container, '[data-slot=shell-breadcrumb]')?.textContent).toContain('Files'),
    )
    expect(q(container, '[data-slot=shell-breadcrumb]')?.textContent).toContain('Recent')
  })
})

describe('the top layout', () => {
  test('draws the nav in the header and no rail or brand zone', async () => {
    const { container } = mount('/ops/runs', 'top')
    await waitFor(() => expect(q(container, '[data-slot=shell-top-nav]')).not.toBeNull())
    expect(q(container, '[data-slot=shell]')?.getAttribute('data-layout')).toBe('top')
    expect(q(container, '[data-slot=shell-rail]')).toBeNull()
    expect(q(container, '[data-slot=shell-brand-zone]')).toBeNull()
    const top = q(container, '[data-slot=shell-top-nav]') as HTMLElement
    const labels = [...top.querySelectorAll('[data-slot=shell-top-nav-item]')].map(
      (a) => a.textContent,
    )
    expect(labels).toEqual(['Home', 'Files', 'Ops', 'Help'])
    // A parent is on the path of its active child; the child is in its menu.
    const ops = [...top.querySelectorAll('[data-slot=shell-top-nav-item]')].find(
      (a) => a.textContent === 'Ops',
    )
    expect(ops?.hasAttribute('data-ancestor')).toBe(true)
    expect(q(container, '[data-slot=shell-top-brand]')?.textContent).toContain('Basalt')
  })

  test('keeps the section column at the start edge', async () => {
    const { container } = mount('/files/recent', 'top')
    await waitFor(() => expect(q(container, '[data-slot=shell-column]')).not.toBeNull())
    const files = [...container.querySelectorAll('[data-slot=shell-top-nav-item]')].find(
      (a) => a.textContent === 'Files',
    )
    expect(files?.hasAttribute('data-ancestor')).toBe(true)
  })
})
