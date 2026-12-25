/**
 * A draft still waiting for its debounce when the reader leaves its page is not written: the
 * address of the next page stays clean, whether the old box flushes on unmount or its timer fires
 * while the next route still loads.
 */
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import type { AnyRouter } from '@tanstack/react-router'
import { settle } from '../../../tests/support/settle'
import { useSearchDraft } from '../../table/core/state'
import type { SearchDraft } from '../../table/core/state'
import { defineControls } from './define'
import { field } from './field'
import { resetControlsOwnersForTests } from './ownership'

afterEach(cleanup)
afterEach(() => jest.useRealTimers())
beforeEach(resetControlsOwnersForTests)

const DELAY = 40

async function mount(scope: 'page' | 'global') {
  const store = defineControls({ id: `draft-${scope}`, scope, fields: { q: field.string('') } })
  const mounted = {
    validateSearch: store.validateSearch as never,
    search: { middlewares: store.middlewares as never },
  }
  let box: SearchDraft | undefined
  let finishLoading = () => {}
  function Box() {
    const [q, setQ] = store.field.q.useValue()
    box = useSearchDraft(q, setQ, DELAY)
    return <p>list page</p>
  }
  const root = createRootRoute({
    ...(scope === 'global' ? mounted : {}),
    component: () => <Outlet />,
  })
  const child = (path: string, options: object) =>
    createRoute({ getParentRoute: () => root as never, path, ...options })
  const create = createRouter as unknown as (options: object) => AnyRouter
  const router = create({
    routeTree: root.addChildren([
      child('/list', { component: Box, ...(scope === 'page' ? mounted : {}) }),
      child('/other', { component: () => <p>other page</p> }),
      child('/slow', {
        loader: () => new Promise<void>((done) => (finishLoading = done)),
        component: () => <p>slow page</p>,
      }),
    ] as never),
    history: createMemoryHistory({ initialEntries: ['/other', '/list'], initialIndex: 1 }),
  })
  await router.load()
  render(<RouterProvider router={router} />)
  await screen.findByText('list page')
  return {
    router,
    type: (text: string) => act(() => box!.change(text)),
    finishLoading: () => act(async () => finishLoading()),
  }
}

const address = (router: { history: { location: { href: string } } }) =>
  router.history.location.href

for (const scope of ['page', 'global'] as const) {
  describe(`a pending draft of a ${scope} store`, () => {
    test('is written while the reader stays', async () => {
      const { router, type } = await mount(scope)
      type('abc')
      await act(() => settle({ until: () => expect(address(router)).toBe('/list?q=abc') }))
    })

    test('is dropped on Back within the debounce', async () => {
      const { router, type } = await mount(scope)
      type('abc')
      await act(async () => router.history.back())
      await screen.findByText('other page')
      expect(address(router)).toBe('/other')
    })

    test('is dropped when its timer fires while the next route loads', async () => {
      const { router, type, finishLoading } = await mount(scope)
      jest.useFakeTimers()
      type('abc')
      await act(async () => {
        void router.navigate({ to: '/slow' } as never)
      })
      act(() => {
        jest.advanceTimersByTime(DELAY)
      })
      jest.useRealTimers()
      expect(address(router)).toBe('/slow')
      await finishLoading()
      await screen.findByText('slow page')
      expect(address(router)).toBe('/slow')
    })

    test.each(['during the load', 'after the load'])(
      'typed while the next route loads is dropped when its timer fires %s',
      async (when) => {
        const { router, type, finishLoading } = await mount(scope)
        jest.useFakeTimers()
        await act(async () => {
          void router.navigate({ to: '/slow' } as never)
        })
        type('abc')
        const fire = () => act(() => void jest.advanceTimersByTime(DELAY))
        if (when === 'during the load') fire()
        jest.useRealTimers()
        await finishLoading()
        await screen.findByText('slow page')
        expect(address(router)).toBe('/slow')
      },
    )
  })
}
