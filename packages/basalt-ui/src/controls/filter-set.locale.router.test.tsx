/**
 * Under locale `de` a filtered table's pills write a custom range, a stepper's day and a facet count as
 * the locale does, while the URL keeps ISO days and plain values. A real search store under a real
 * memory-history router.
 */
import type { ReactNode } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { IntlScope } from '../core/provider-props'
import { defineControls, resetControlsOwnersForTests } from '../router/controls/define'
import { field } from '../router/controls/field'
import { settled } from '../testing/settled'
import { FilterSet } from './filter-set'
import { filter } from './spec'

afterEach(cleanup)
beforeEach(resetControlsOwnersForTests)

const store = defineControls({
  id: 'filter-set-locale',
  scope: 'page',
  fields: {
    window: field.range({ presets: ['7d', '30d'], fallback: '30d', custom: true }),
    day: field.string(''),
    state: field.multi(['open', 'done']),
  },
})

const Page = (): ReactNode => (
  <IntlScope locale="de">
    <FilterSet
      specs={[
        filter(store.field.window, 'Window'),
        filter(store.field.day, 'Day', { as: 'date-stepper' }),
        filter(store.field.state, 'State', {
          options: [
            { value: 'open', label: 'Open' },
            { value: 'done', label: 'Done' },
          ],
          facets: [{ value: 'open', count: 1234 }],
        }),
      ]}
    />
  </IntlScope>
)

type Loose = { state: { status: string; location: { href: string } } }

async function mount(entry: string): Promise<Loose> {
  const rootRoute = createRootRoute({ component: () => <Outlet /> })
  const route = createRoute({
    getParentRoute: () => rootRoute as never,
    path: '/runs',
    validateSearch: store.validateSearch as never,
    search: { middlewares: store.middlewares as never },
    component: Page,
  })
  const create = createRouter as unknown as (o: object) => Loose
  const router = create({
    routeTree: rootRoute.addChildren([route] as never),
    history: createMemoryHistory({ initialEntries: [entry] }),
  })
  render(<RouterProvider router={router as never} />)
  await waitFor(() => expect(router.state.status).toBe('idle'))
  await settled()
  return router
}

describe('a filtered table under locale de', () => {
  test('writes the pills as the locale does and leaves the URL as it was', async () => {
    const entry =
      '/runs?window=custom&from=2026-11-12&to=2026-11-20&day=2026-11-03&state=%5B%22open%22%5D'
    const router = await mount(entry)
    const before = router.state.location.href
    expect(
      screen.getByRole('button', { name: 'Window: 12. Nov. 2026 – 20. Nov. 2026' }),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Day: 3. Nov. 2026' })).toBeTruthy()
    const pill = screen.getByRole('button', { name: 'State: Open (1.234)' })
    fireEvent.click(pill)
    await settled()
    expect(router.state.location.href).toBe(before)
    for (const kept of ['from=2026-11-12', 'to=2026-11-20', 'day=2026-11-03']) {
      expect(before).toContain(kept)
    }
  })
})
