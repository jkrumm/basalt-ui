/** `remember`: an absent URL param reads the value last picked on this device. */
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

type Loose = {
  load(): Promise<void>
  navigate(o: object): Promise<void>
  state: { location: { searchStr: string }; matches: { search: Record<string, unknown> }[] }
}

const make = () =>
  defineControls({
    id: 'remember-env',
    scope: 'global',
    fields: {
      env: field.enum(['prod', 'staging'], 'prod', { remember: true, history: 'push' }),
      lines: field.openMulti([], { remember: true }),
      q: field.string(''),
    },
  })

async function mount(store: ReturnType<typeof make>, url: string) {
  const seen: { env?: string; set?: (v: 'prod' | 'staging') => void; reset?: () => void } = {}
  const root = createRootRoute({
    validateSearch: store.validateSearch as never,
    search: { middlewares: store.middlewares as never },
    component: () => {
      const [env, setEnv] = store.field.env.useValue()
      seen.env = env
      seen.reset = store.useReset()
      seen.set = setEnv
      return createElement(Outlet)
    },
  })
  const index = createRoute({ getParentRoute: () => root as never, path: '/' })
  const create = createRouter as unknown as (o: object) => Loose
  const router = create({
    routeTree: root.addChildren([index] as never),
    history: createMemoryHistory({ initialEntries: [url] }),
  })
  await router.load()
  render(createElement(RouterProvider as never, { router }))
  await act(async () => {})
  const settle = async (run: () => unknown) => {
    await act(async () => {
      await run()
    })
  }
  return { router, seen, settle }
}

const stored = () => localStorage.getItem('basalt:remember-env')

afterEach(cleanup)
beforeEach(() => {
  resetControlsOwnersForTests()
  localStorage.clear()
})

describe('defineControls: remember', () => {
  test('a pick is kept, and a page opened without the param shows it', async () => {
    const store = make()
    const first = await mount(store, '/')
    expect(first.seen.env).toBe('prod')
    await first.settle(() => first.seen.set?.('staging'))
    expect(first.seen.env).toBe('staging')
    cleanup()

    const again = await mount(store, '/')
    expect(again.seen.env).toBe('staging')
    expect(again.router.state.matches[0]?.search['env']).toBe('staging')
    expect(again.router.state.location.searchStr).toBe('?env=staging')
  })

  test('a shared link wins and is not remembered', async () => {
    const store = make()
    const first = await mount(store, '/')
    await first.settle(() => first.seen.set?.('staging'))
    cleanup()

    const shared = await mount(store, '/?env=prod')
    expect(shared.seen.env).toBe('prod')
    expect(stored()).toContain('"env":"staging"')
  })

  test('picking the fallback replaces the remembered value and stays in the URL', async () => {
    const store = make()
    const first = await mount(store, '/')
    await first.settle(() => first.seen.set?.('staging'))
    await first.settle(() => first.seen.set?.('prod'))
    expect(first.seen.env).toBe('prod')
    expect(first.router.state.location.searchStr).toBe('?env=prod')
    expect(stored()).toContain('"env":"prod"')
  })

  test('a link to the fallback wins over the remembered value', async () => {
    const store = make()
    const first = await mount(store, '/')
    await first.settle(() => first.seen.set?.('staging'))
    await first.settle(() => first.router.navigate({ to: '/', ...store.field.env.link('prod') }))
    expect(first.seen.env).toBe('prod')
  })

  test('clear() forgets the pick', async () => {
    const store = make()
    const first = await mount(store, '/')
    await first.settle(() => first.seen.set?.('staging'))
    await first.settle(() => store.field.env.clear())
    expect(first.seen.env).toBe('prod')
    expect(stored()).not.toContain('staging')
  })

  test('useReset() forgets the pick before it navigates', async () => {
    const first = await mount(make(), '/')
    await first.settle(() => first.seen.set?.('staging'))
    await first.settle(() => first.seen.reset?.())
    expect(first.seen.env).toBe('prod')
    expect(first.router.state.location.searchStr).toBe('')
    expect(stored()).not.toContain('staging')
  })

  test('a remembered multi field at its fallback keeps no param in the address', async () => {
    const first = await mount(make(), '/')
    expect(first.router.state.location.searchStr).toBe('')
  })

  test('a stored multi pick still shows in the address', async () => {
    localStorage.setItem('basalt:remember-env', JSON.stringify({ v: 1, value: { lines: ['a'] } }))
    const first = await mount(make(), '/')
    expect(first.router.state.location.searchStr).toContain('lines=')
  })

  test('a malformed stored multi pick reads as absent: the bare address keeps no param', async () => {
    localStorage.setItem(
      'basalt:remember-env',
      JSON.stringify({ v: 1, value: { lines: { x: 1 } } }),
    )
    const first = await mount(make(), '/')
    expect(first.router.state.location.searchStr).toBe('')
  })

  test('a url: false field refuses remember', () => {
    expect(() => field.boolean(false, { url: false, remember: true } as never)).toThrow('remember')
  })
})
