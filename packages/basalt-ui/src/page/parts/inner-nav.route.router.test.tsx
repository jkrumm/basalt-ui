/**
 * The route form of `InnerNav`: a settings page is a layout route whose sections are child routes.
 * The router marks the current item, a filter's search on the layout does not unmark it, and reload
 * (a fresh router on the same URL) and Back keep the section.
 */
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { afterEach, describe, expect, test } from 'bun:test'
import { BasaltProvider } from '../../core/provider'
import { routerDefaults } from '../../router/defaults'
import { InnerNav } from './inner-nav'
import { navTarget } from '../../../tests/support/router-nav'

const PROFILE = navTarget({ to: '/settings/profile' })
const BILLING = navTarget({ to: '/settings/billing' })

function mount(entry: string) {
  const rootRoute = createRootRoute()
  const settings = createRoute({
    getParentRoute: () => rootRoute,
    path: '/settings',
    validateSearch: (s: Record<string, unknown>): { q?: string } =>
      typeof s['q'] === 'string' ? { q: s['q'] } : {},
    component: () => (
      <div>
        <InnerNav
          label="Settings"
          groups={[
            {
              id: 'account',
              label: 'Account',
              items: [
                { id: 'profile', label: 'Profile', href: PROFILE },
                { id: 'billing', label: 'Billing', href: BILLING, badge: { dot: true } },
              ],
            },
          ]}
        />
        <Outlet />
      </div>
    ),
  })
  const pane = (path: string) =>
    createRoute({
      getParentRoute: () => settings,
      path,
      component: () => <p data-testid="pane">{path}</p>,
    })
  const router = createRouter({
    routeTree: rootRoute.addChildren([settings.addChildren([pane('/profile'), pane('/billing')])]),
    history: createMemoryHistory({ initialEntries: [entry] }),
  })
  const view = render(
    <BasaltProvider link={routerDefaults().link}>
      <RouterProvider router={router} />
    </BasaltProvider>,
  )
  return { router, ...view }
}

const current = (root: HTMLElement): string | null | undefined =>
  root.querySelector('[data-slot=inner-nav] [aria-current=page]')?.textContent

afterEach(cleanup)

describe('InnerNav on routes', () => {
  test('the router marks the current section, and a link click moves it', async () => {
    const { container, getByText } = mount('/settings/billing')
    await waitFor(() => expect(current(container)).toBe('Billing'))
    const profile = getByText('Profile').closest('a') as HTMLAnchorElement
    expect(profile.getAttribute('href')).toBe('/settings/profile')
    fireEvent.click(profile)
    await waitFor(() => expect(current(container)).toBe('Profile'))
    expect(container.querySelector('[data-testid=pane]')?.textContent).toBe('/profile')
  })

  test('Back returns to the section the reader left, and a reload keeps it', async () => {
    const { container, router } = mount('/settings/billing')
    await waitFor(() => expect(current(container)).toBe('Billing'))
    await act(() => router.navigate({ to: '/settings/profile' }))
    await waitFor(() => expect(current(container)).toBe('Profile'))
    act(() => router.history.back())
    await waitFor(() => expect(current(container)).toBe('Billing'))
    cleanup()
    const reloaded = mount('/settings/billing')
    await waitFor(() => expect(current(reloaded.container)).toBe('Billing'))
  })

  test('a filter’s search on the layout leaves the section current', async () => {
    const { container } = mount('/settings/billing?q=card')
    await waitFor(() => expect(current(container)).toBe('Billing'))
  })
})
