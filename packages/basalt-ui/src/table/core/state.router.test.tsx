/**
 * A table bound to a URL field writes from the search the router is heading for: a filter cleared
 * outside the table while the page's loader is still awaited stays cleared.
 */
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import type { AnyRouter } from '@tanstack/react-router'
import { settle } from '../../../tests/support/settle'
import { defineControls } from '../../router/controls/define'
import { field } from '../../router/controls/field'
import { resetControlsOwnersForTests } from '../../router/controls/ownership'
import type { TableState } from '../contract'
import { tableCodec } from './codec'
import { col } from './kinds'
import { codec } from './kinds-codec'
import { useTableState } from './state'
import type { TableStateApi } from './state'

const c = col<{ name: string; status: string }>()
const schema = codec([c.entity('name'), c.status('status', { options: ['open', 'closed'] })])

afterEach(cleanup)
beforeEach(resetControlsOwnersForTests)

async function mount(options?: { history: 'push' }) {
  const store = defineControls({
    id: 'heading',
    scope: 'page',
    fields: { table: field.composite(tableCodec(schema), options) },
  })
  let api: TableStateApi | undefined
  let held = false
  const loads: (() => void)[] = []
  function List() {
    api = useTableState({ id: 'heading', handle: store.field.table })
    return <p>list page</p>
  }
  const root = createRootRoute()
  const create = createRouter as unknown as (options: object) => AnyRouter
  const router = create({
    routeTree: root.addChildren([
      createRoute({
        getParentRoute: () => root,
        path: '/list',
        validateSearch: store.validateSearch as never,
        search: { middlewares: store.middlewares as never },
        loaderDeps: ({ search }: { search: object }) => search,
        loader: () => (held ? new Promise<void>((done) => loads.push(done)) : undefined),
        component: List,
      }),
    ] as never),
    history: createMemoryHistory({ initialEntries: ['/list'] }),
  })
  await router.load()
  render(<RouterProvider router={router} />)
  await screen.findByText('list page')
  held = true
  const search = () => decodeURIComponent(router.history.location.search)
  return {
    store,
    router,
    search,
    api: () => api!,
    finishLoading: () =>
      act(async () => {
        held = false
        for (const done of loads.splice(0)) done()
      }),
  }
}

const status: TableState['request']['filters'] = [{ id: 'status', op: 'anyOf', values: ['open'] }]

describe('a table bound to a URL field while the loader is awaited', () => {
  test('a filter cleared outside the table is not written back by the next sort', async () => {
    const { store, search, api, finishLoading } = await mount()
    await act(async () => api().setRequest({ filters: status }))
    expect(search()).toContain('open')
    await act(async () => store.field.table.clear())
    await act(async () => api().setRequest({ sort: [{ id: 'name', desc: false }] }))
    await finishLoading()
    await act(() => settle({ until: () => expect(api().request.sort).toHaveLength(1) }))
    expect(api().request.filters).toEqual([])
    expect(search()).not.toContain('open')
  })

  test('a pick undone by Back before the loader ends stays undone after the next sort', async () => {
    const { router, search, api, finishLoading } = await mount({ history: 'push' })
    await act(async () => api().setRequest({ filters: status }))
    expect(search()).toContain('open')
    await act(async () => router.history.back())
    expect(search()).not.toContain('open')
    await act(async () => api().setRequest({ sort: [{ id: 'name', desc: false }] }))
    await finishLoading()
    await act(() => settle({ until: () => expect(api().request.sort).toHaveLength(1) }))
    expect(api().request.filters).toEqual([])
    expect(search()).not.toContain('open')
  })

  test('the same holds where a history blocker delays each write', async () => {
    const { router, search, api, finishLoading } = await mount({ history: 'push' })
    router.history.block({ blockerFn: () => false, enableBeforeUnload: false })
    await act(async () => api().setRequest({ filters: status }))
    await act(() => settle({ until: () => expect(search()).toContain('open') }))
    await act(async () => router.history.back())
    await act(() => settle({ until: () => expect(search()).not.toContain('open') }))
    await act(async () => api().setRequest({ sort: [{ id: 'name', desc: false }] }))
    await finishLoading()
    await act(() => settle({ until: () => expect(api().request.sort).toHaveLength(1) }))
    expect(api().request.filters).toEqual([])
    expect(search()).not.toContain('open')
  })

  test('two picks in a row both stay', async () => {
    const { search, api, finishLoading } = await mount()
    await act(async () => api().setRequest({ filters: status }))
    await act(async () => api().setRequest({ sort: [{ id: 'name', desc: false }] }))
    await finishLoading()
    await act(() => settle({ until: () => expect(api().request.sort).toHaveLength(1) }))
    expect(api().request.filters).toEqual(status)
    expect(search()).toContain('open')
  })
})
