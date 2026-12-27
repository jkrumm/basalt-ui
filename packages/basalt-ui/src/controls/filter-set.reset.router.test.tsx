/**
 * The desktop row's `Reset all` (state cycle 1, state-1.7) against a REAL search store under a real
 * memory-history router: it shows while a filter is off its default, and one press unsets every
 * spec in a single navigate.
 */
import type { ReactNode } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { defineControls, resetControlsOwnersForTests } from '../router/controls/define'
import { field } from '../router/controls/field'
import { ControlHome } from './control-home'
import { FilterSet } from './filter-set'
import { filters } from './filter-slot'
import { filter } from './spec'

afterEach(cleanup)
beforeEach(resetControlsOwnersForTests)

const store = defineControls({
  id: 'filter-set-row-reset',
  scope: 'page',
  fields: {
    currency: field.enum(['USD', 'EUR'], 'USD'),
    region: field.enum(['all', 'eu'], 'all'),
    view: field.enum(['table', 'chart'], 'table', { history: 'push' }),
    order: field.string('', { history: 'push' }),
    projects: field.openMulti(),
  },
})

const lists = defineControls({
  id: 'filter-set-list-defaults',
  scope: 'page',
  fields: {
    one: field.multi(['eu', 'us'], ['eu']),
    all: field.multi(['eu', 'us'], ['eu', 'us']),
  },
})

type Loose = {
  navigate(o: object): Promise<void>
  state: { status: string; location: { search: unknown } }
}

async function mount(
  entry: string,
  page: () => ReactNode,
  controls: typeof store | typeof lists = store,
): Promise<Loose> {
  const rootRoute = createRootRoute({ component: () => <Outlet /> })
  const pageRoute = createRoute({
    getParentRoute: () => rootRoute as never,
    path: '/dashboard',
    validateSearch: controls.validateSearch as never,
    search: { middlewares: controls.middlewares as never },
    component: page,
  })
  const create = createRouter as unknown as (o: object) => Loose
  const router = create({
    routeTree: rootRoute.addChildren([pageRoute] as never),
    history: createMemoryHistory({ initialEntries: [entry] }),
  })
  render(<RouterProvider router={router as never} />)
  await waitFor(() => expect(router.state.status).toBe('idle'))
  return router
}

const Page = (): ReactNode => (
  <FilterSet
    specs={[filter(store.field.currency, 'Currency'), filter(store.field.region, 'Region')]}
  />
)

describe('the desktop row Reset all', () => {
  test('is absent while every filter is at its default', async () => {
    await mount('/dashboard', Page)
    expect(
      document.querySelector('[data-slot="filter-pills"] ~ [data-slot="filter-reset"]'),
    ).toBeNull()
    expect(document.querySelector('[data-slot="filter-reset"]')).toBeNull()
  })

  test('unsets every active spec in one navigate', async () => {
    const router = await mount('/dashboard?currency=EUR&region=eu', Page)
    const reset = await waitFor(() => {
      const el = document.querySelector<HTMLButtonElement>('[data-slot="filter-reset"]')
      expect(el).not.toBeNull()
      return el!
    })
    expect(reset.closest('[data-slot="filter-pills"]')).toBeNull()
    let navigates = 0
    const navigate = router.navigate.bind(router)
    router.navigate = (o) => {
      navigates += 1
      return navigate(o)
    }

    await act(async () => {
      fireEvent.click(reset)
    })
    await waitFor(() => {
      expect(router.state.location.search).toEqual({})
    })
    expect(navigates).toBe(1)
    expect(screen.queryByText('Reset all')).toBeNull()
  })

  test('keeps the view and the open record, as useReset({ only }) does', async () => {
    const router = await mount('/dashboard?currency=EUR&region=eu&view=chart&order=7', Page)
    const reset = await waitFor(() => {
      const el = document.querySelector<HTMLButtonElement>('[data-slot="filter-reset"]')
      expect(el).not.toBeNull()
      return el!
    })
    await act(async () => {
      fireEvent.click(reset)
    })
    await waitFor(() => {
      expect(router.state.location.search).toEqual({ view: 'chart', order: '7' })
    })
  })
})

describe('the row home Reset all', () => {
  test('appears on a deep link and unsets both fields in one navigate', async () => {
    const router = await mount('/dashboard?currency=EUR&region=eu', () => (
      <ControlHome home="aside">
        {filters([
          filter(store.field.currency, 'Currency'),
          filter(store.field.region, 'Region'),
        ]).render()}
      </ControlHome>
    ))
    const reset = await waitFor(() => {
      const el = document.querySelector<HTMLButtonElement>('[data-slot="filter-reset"]')
      expect(el).not.toBeNull()
      return el!
    })
    let navigates = 0
    const navigate = router.navigate.bind(router)
    router.navigate = (o) => {
      navigates += 1
      return navigate(o)
    }
    await act(async () => {
      fireEvent.click(reset)
    })
    await waitFor(() => expect(router.state.location.search).toEqual({}))
    expect(navigates).toBe(1)
    expect(screen.queryByText('Reset all')).toBeNull()
  })
})

describe('an open multi', () => {
  const Projects = (): ReactNode => (
    <FilterSet
      specs={[
        filter(store.field.projects, 'Projects', { options: [{ value: 'p1', label: 'Atlas' }] }),
      ]}
    />
  )

  test('narrows even when it holds every option its data offers, and Reset all unsets it', async () => {
    const router = await mount('/dashboard?projects=p1', Projects)
    expect(screen.getByRole('button', { name: 'Projects: Atlas' })).toBeDefined()
    await act(async () => {
      fireEvent.click(document.querySelector('[data-slot="filter-reset"]')!)
    })
    await waitFor(() => {
      expect(router.state.location.search).toEqual({})
    })
  })
})

describe('useReset({ only: slot })', () => {
  test('unsets exactly the fields the slot draws and keeps the view and the record', async () => {
    const slot = filters([
      filter(store.field.currency, 'Currency'),
      filter(store.field.region, 'Region'),
    ])
    let reset = () => {}
    const router = await mount(
      '/dashboard?currency=EUR&region=eu&view=chart&order=7',
      (): ReactNode => {
        reset = store.useReset({ only: slot })
        return null
      },
    )
    await act(async () => {
      reset()
    })
    await waitFor(() => {
      expect(router.state.location.search).toEqual({ view: 'chart', order: '7' })
    })
  })

  test('a slot that names no fields does not compile', () => {
    const bare = { kind: 'controls-slot', count: 0, render: () => null } as const
    const call = (): unknown =>
      // @ts-expect-error -- only a filters(...) names its fields
      store.useReset({ only: bare })
    expect(call).toBeInstanceOf(Function)
  })
})

describe('Reset all on a multi whose default is not empty', () => {
  const options = [
    { value: 'eu', label: 'Europe' },
    { value: 'us', label: 'United States' },
  ]
  for (const key of ['one', 'all'] as const) {
    for (const [name, held, restored] of [
      ['emptied', [], false],
      ['full', ['eu', 'us'], key === 'all'],
    ] as const) {
      test(`default of ${key}, ${name}`, async () => {
        let put: (next: readonly ('eu' | 'us')[]) => void = () => {}
        let read: readonly string[] = []
        function Page() {
          const [value, set] = lists.field[key].useValue()
          put = set
          read = value
          return (
            <ControlHome home="aside">
              {filters([
                filter(lists.field[key] as never, 'Region', { options }),
                filter(store.field.currency, 'Currency'),
              ]).render()}
            </ControlHome>
          )
        }
        await mount('/dashboard', Page, lists)
        // The second spec only makes the row draw Reset all; it stays at its default.
        await waitFor(() => expect(read.length).toBeGreaterThan(0))
        const fallback = [...read]
        await act(async () => {
          put([...held])
        })
        await waitFor(() => expect(read).toEqual([...held]))
        const reset = () => document.querySelector<HTMLButtonElement>('[data-slot="filter-reset"]')
        if (restored) return expect(reset()).toBeNull()
        await act(async () => {
          fireEvent.click(reset()!)
        })
        await waitFor(() => expect(read).toEqual(fallback))
      })
    }
  }
})
