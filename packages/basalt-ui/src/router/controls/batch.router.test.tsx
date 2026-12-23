/** `batchWrites`: several writes, one navigate, one history entry. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { createElement } from 'react'
import { act, cleanup, render } from '@testing-library/react'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { defineControls, resetControlsOwnersForTests } from './define'
import { field } from './field'
import { batchWrites } from '../index'

type Loose = {
  load(): Promise<void>
  navigate(o: object): Promise<void>
  state: { location: { href: string; search: Record<string, unknown> } }
}

type Mountable = { validateSearch: unknown; middlewares: unknown }

async function mount(o: {
  root?: Mountable
  pages: Record<string, Mountable | undefined>
  url: string
  probe?: () => void
}): Promise<Loose> {
  const root = createRootRoute({
    ...(o.root
      ? {
          validateSearch: o.root.validateSearch as never,
          search: { middlewares: o.root.middlewares as never },
        }
      : {}),
    component: () => {
      o.probe?.()
      return createElement(Outlet)
    },
  })
  const children = Object.entries(o.pages).map(([path, store]) =>
    createRoute({
      getParentRoute: () => root as never,
      path,
      ...(store
        ? {
            validateSearch: store.validateSearch as never,
            search: { middlewares: store.middlewares as never },
          }
        : {}),
    }),
  )
  const create = createRouter as unknown as (o: object) => Loose
  const router = create({
    routeTree: root.addChildren(children as never),
    history: createMemoryHistory({ initialEntries: [o.url] }),
  })
  await router.load()
  render(createElement(RouterProvider as never, { router }))
  return router
}

afterEach(cleanup)
beforeEach(resetControlsOwnersForTests)

describe('batchWrites', () => {
  const make = (id: string) =>
    defineControls({
      id,
      scope: 'page',
      resets: ['page'],
      fields: {
        tab: field.enum(['a', 'b'], 'a', { history: 'push' }),
        pane: field.enum(['x', 'y'], 'x', { history: 'push' }),
        item: field.string('', { history: 'push' }),
        page: field.number({ fallback: 1 }),
      },
    })

  type Setters = {
    tab: (v: 'a' | 'b') => void
    pane: (v: 'x' | 'y') => void
    item: (v: string) => void
    page: (v: number) => void
  }

  async function open(store: ReturnType<typeof make>, url: string) {
    const set = {} as Setters
    const router = await mount({
      pages: { '/p': store },
      url,
      probe: () => {
        set.tab = store.field.tab.useValue()[1]
        set.pane = store.field.pane.useValue()[1]
        set.item = store.field.item.useValue()[1]
        set.page = store.field.page.useValue()[1]
      },
    })
    const history = (router as unknown as { history: { length: number; back(): void } }).history
    const run = (write: () => void) =>
      act(async () => {
        write()
        await router.load()
      })
    return { router, set, history, run }
  }

  test('three push sets add one entry and one Back undoes them', async () => {
    const { router, set, history, run } = await open(make('batch-push'), '/p')
    const before = history.length
    await run(() =>
      batchWrites(() => {
        set.tab('b')
        set.pane('y')
        set.item('7')
      }),
    )
    expect(history.length).toBe(before + 1)
    expect(router.state.location.search).toMatchObject({ tab: 'b', pane: 'y', item: '7' })
    await run(() => history.back())
    expect(router.state.location.href).toBe('/p')
  })

  test('one push write among replace writes pushes the batch', async () => {
    const { router, set, history, run } = await open(make('batch-mixed'), '/p')
    const before = history.length
    await run(() =>
      batchWrites(() => {
        set.tab('b')
        set.page(2)
      }),
    )
    expect(history.length).toBe(before + 1)
    expect(router.state.location.href).toBe('/p?tab=b&page=2')
  })

  test('a named field beats a later write’s resets, and a set back inside the batch lands', async () => {
    const { router, set, run } = await open(make('batch-order'), '/p?tab=b')
    await run(() =>
      batchWrites(() => {
        set.page(3)
        set.tab('a')
        set.tab('b')
      }),
    )
    expect(router.state.location.href).toBe('/p?tab=b&page=3')
  })

  test('two chosen fallbacks both stay, a clear after choose drops it', async () => {
    const store = make('batch-choose')
    const { router, run } = await open(store, '/p')
    await run(() =>
      batchWrites(() => {
        store.field.tab.choose('a')
        store.field.pane.choose('x')
      }),
    )
    expect(router.state.location.href).toBe('/p?tab=a&pane=x')
    await run(() =>
      batchWrites(() => {
        store.field.tab.choose('b')
        store.field.tab.choose('a')
        store.field.tab.clear()
      }),
    )
    expect(router.state.location.href).toBe('/p?pane=x')
  })

  test('a reset of push fields still replaces', async () => {
    const store = make('batch-reset')
    let reset = () => {}
    const router = await mount({
      pages: { '/p': store },
      url: '/p?tab=b&item=7',
      probe: () => {
        reset = store.useReset({ only: [store.field.tab, store.field.item] })
      },
    })
    const { history } = router as unknown as { history: { length: number } }
    const before = history.length
    await act(async () => {
      reset()
      await router.load()
    })
    expect(router.state.location.href).toBe('/p')
    expect(history.length).toBe(before)
  })
})
