/** A field's `useHref()` on a store with `resets` gives the address that choosing the value gives. */
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { defineControls } from './define'
import { field } from './field'
import { resetControlsOwnersForTests } from './ownership'

afterEach(cleanup)
beforeEach(resetControlsOwnersForTests)

async function mount(url: string) {
  const store = defineControls({
    id: 'href-resets',
    scope: 'page',
    resets: ['page'],
    fields: { section: field.enum(['general', 'team'], 'general', { history: 'push' }) },
  })
  let hrefOf: (value: 'general' | 'team') => string = () => ''
  function Probe() {
    hrefOf = store.field.section.useHref()
    store.field.section.useValue()
    return <p>ready</p>
  }
  const root = createRootRoute()
  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({
        getParentRoute: () => root,
        path: '/list',
        validateSearch: store.extend({
          '~standard': {
            version: 1,
            vendor: 'test',
            validate: (raw) => {
              const { page } = raw as { page?: number }
              return { value: page === undefined ? {} : { page } }
            },
          },
        }),
        search: { middlewares: store.middlewares as never },
        component: Probe,
      }),
    ]),
    history: createMemoryHistory({ initialEntries: [url] }),
  })
  await router.load()
  render(<RouterProvider router={router} />)
  await screen.findByText('ready')
  return { router, store, hrefOf: hrefOf }
}

describe('useHref and the store resets', () => {
  for (const [url, value] of [
    ['/list?page=3', 'team'],
    ['/list?page=3', 'general'],
    ['/list?section=team&page=3', 'team'],
    ['/list?section=team&page=3', 'general'],
  ] as const) {
    test(`from ${url}, ${value}`, async () => {
      const { router, store, hrefOf } = await mount(url)
      const href = hrefOf(value)
      await act(async () => store.field.section.choose(value))
      expect(href).toBe(router.history.location.href)
    })
  }
})
