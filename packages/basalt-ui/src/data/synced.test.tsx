/**
 * `createSyncedState` on a real QueryClient: the load is a `liveQuery`, a save is a mutation in the
 * key's scope that pauses the ticker, the response lands with `setQueryData`, and the session is
 * per client and per owner. The protocol itself is the contract suite's (`synced.contract.test.ts`).
 */
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, jest } from 'bun:test'
import { QueryClientProvider, onlineManager } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { persisted } from '../core/persisted'
import type { StorageLike } from '../core/ports'
import { HYSTERESIS_MS, OFFLINE_AFTER, connectionStoreOf } from './live/connection'
import { isMutationPaused } from './live/live-query-runtime'
import { createQueryClient } from './query-client'
import { createSyncedState } from './synced'
import type { SyncedRemote, SyncedTransport } from './synced'

type Prefs = { theme: string; rest: number }
const INITIAL: Prefs = { theme: 'light', rest: 90 }
const accept = { '~standard': { validate: (value: unknown) => ({ value: value as Prefs }) } }

beforeEach(() => localStorage.clear())
afterEach(cleanup)

function fakeTransport(server: Prefs) {
  const saves: { patch: Partial<Prefs>; resolve: () => void }[] = []
  let rev = 0
  const transport: SyncedTransport<Prefs> = {
    load: async () => ({ value: server, rev: String(rev) }),
    save: (patch) =>
      new Promise((resolve) => {
        saves.push({
          patch,
          resolve: () => {
            rev += 1
            resolve({ value: { ...server, ...patch }, rev: String(rev) })
          },
        })
      }),
  }
  return { transport, saves }
}

function mount(client: QueryClient, view: () => React.ReactElement) {
  function View() {
    return view()
  }
  return render(
    <QueryClientProvider client={client}>
      <View />
    </QueryClientProvider>,
  )
}

describe('createSyncedState — Query binding', () => {
  test('a save is a scoped mutation that pauses the ticker; its result lands in the cache', async () => {
    const { transport, saves } = fakeTransport({ theme: 'dark', rest: 60 })
    const prefs = createSyncedState({
      key: 'prefs',
      version: 1,
      schema: accept,
      initial: INITIAL,
      owner: () => 'u1',
      transport,
      freshness: { class: 'ticker', every: 5_000 },
      debounceMs: 0,
    })
    const client = createQueryClient()
    let api: ReturnType<typeof prefs.useValue> | null = null
    const { container } = mount(client, () => {
      api = prefs.useValue()
      return <span>{`${api.value.theme}/${api.value.rest}/${api.status}`}</span>
    })
    await waitFor(() => expect(container.textContent).toBe('dark/60/saved'))
    act(() => api?.set({ rest: 120 }))
    await waitFor(() => expect(saves).toHaveLength(1))
    const mutationKey = ['basalt', 'synced', 'prefs', 'u1']
    const query = client.getQueryCache().find({ queryKey: mutationKey, exact: true })
    expect(client.isMutating({ mutationKey })).toBe(1)
    expect(client.getMutationCache().getAll()[0]?.options.scope).toEqual({ id: 'basalt:u1:prefs' })
    await waitFor(() => expect(query && isMutationPaused(query)).toBe(true))
    expect(container.textContent).toBe('dark/120/saving')
    await act(async () => saves[0]?.resolve())
    await waitFor(() => expect(container.textContent).toBe('dark/120/saved'))
    expect(client.isMutating({ mutationKey })).toBe(0)
    expect(client.getQueryData<SyncedRemote<Prefs>>(mutationKey)).toEqual({
      value: { theme: 'dark', rest: 120 },
      rev: '1',
    })
  })

  test('two clients hold two sessions: the definition is shared, the runtime is not', async () => {
    const { transport } = fakeTransport({ theme: 'dark', rest: 60 })
    const prefs = createSyncedState({
      key: 'per-client',
      version: 1,
      schema: accept,
      initial: INITIAL,
      owner: () => null,
      transport,
    })
    const first = createQueryClient()
    const second = createQueryClient()
    let one: ReturnType<typeof prefs.useValue> | null = null
    let two: ReturnType<typeof prefs.useValue> | null = null
    mount(first, () => {
      one = prefs.useValue()
      return <span />
    })
    mount(second, () => {
      two = prefs.useValue()
      return <span />
    })
    act(() => one?.set({ theme: 'first only' }))
    expect(one!.value.theme).toBe('first only')
    expect(two!.value.theme).toBe('light')
  })

  test('an owner switch reads the next owner’s key and drops the unsent edit', async () => {
    const { transport, saves } = fakeTransport({ theme: 'dark', rest: 60 })
    localStorage.setItem(
      'basalt:u2:switch',
      JSON.stringify({ v: 1, value: { theme: 'u2 theme', rest: 30 }, rev: null }),
    )
    let owner = 'u1'
    const prefs = createSyncedState({
      key: 'switch',
      version: 1,
      schema: accept,
      initial: INITIAL,
      owner: () => owner,
      transport: { ...transport, load: () => new Promise<never>(() => {}) },
      debounceMs: 50,
    })
    const client = createQueryClient()
    let api: ReturnType<typeof prefs.useValue> | null = null
    const { container, rerender } = mount(client, () => {
      api = prefs.useValue()
      return <span>{api.value.theme}</span>
    })
    // Faked from the edit on, so its 50 ms debounce can be run out.
    jest.useFakeTimers()
    act(() => api?.set({ theme: 'u1 edit' }))
    owner = 'u2'
    rerender(
      <QueryClientProvider client={client}>
        <span />
      </QueryClientProvider>,
    )
    const second = mount(client, () => <span>{prefs.useValue().value.theme}</span>)
    expect(second.container.textContent).toBe('u2 theme')
    act(() => void jest.advanceTimersByTime(100))
    jest.useRealTimers()
    expect(saves).toHaveLength(0)
    expect(container.textContent).toBe('')
  })

  test('preload: a loader awaits it, so the first render is the server value, never initial', async () => {
    const { transport } = fakeTransport({ theme: 'server', rest: 15 })
    const prefs = createSyncedState({
      key: 'preload',
      version: 1,
      schema: accept,
      initial: INITIAL,
      owner: () => 'u1',
      transport,
    })
    const client = createQueryClient()
    await prefs.preload(client)
    const seen: string[] = []
    mount(client, () => {
      const { value } = prefs.useValue()
      seen.push(value.theme)
      return <span>{value.theme}</span>
    })
    expect(seen[0]).toBe('server')
    expect(seen).not.toContain('light')
  })

  test('preload never fails the loader: a rejected load leaves initial on screen', async () => {
    const prefs = createSyncedState({
      key: 'preload-fail',
      version: 1,
      schema: accept,
      initial: INITIAL,
      owner: () => 'u1',
      transport: {
        load: () => Promise.reject(Object.assign(new Error('down'), { status: 503 })),
        save: () => Promise.reject(new Error('unused')),
      },
    })
    const client = createQueryClient({ defaultOptions: { queries: { retry: false } } })
    await prefs.preload(client)
    const { container } = mount(client, () => <span>{prefs.useValue().value.theme}</span>)
    expect(container.textContent).toBe('light')
  })

  test('a 503 turns an unreachable store reachable: the state loads and no save goes out', async () => {
    let down = true
    let loads = 0
    let saves = 0
    const fail = (): Promise<never> =>
      Promise.reject(
        down ? new TypeError('Failed to fetch') : Object.assign(new Error('down'), { status: 503 }),
      )
    const prefs = createSyncedState({
      key: 'reachable',
      version: 1,
      schema: accept,
      initial: INITIAL,
      owner: () => 'u1',
      transport: {
        load: () => {
          loads += 1
          return fail()
        },
        save: () => {
          saves += 1
          return fail()
        },
      },
      debounceMs: 0,
    })
    const client = createQueryClient({ defaultOptions: { queries: { retry: false } } })
    const store = connectionStoreOf(client)
    jest.useFakeTimers()
    try {
      let api: ReturnType<typeof prefs.useValue> | null = null
      mount(client, () => {
        api = prefs.useValue()
        return <span />
      })
      const off = store.subscribe(() => {})
      act(() => api?.set({ theme: 'dark' }))
      // The save and its retries after 1, 2 and 4 s.
      for (const ms of [1, 1000, 2000, 4000]) {
        await act(async () => jest.advanceTimersByTime(ms))
      }
      expect(saves).toBe(4)
      for (let i = 0; i < OFFLINE_AFTER; i += 1) {
        await act(async () => void (await client.refetchQueries()))
      }
      await act(async () => jest.advanceTimersByTime(HYSTERESIS_MS))
      expect(store.getSnapshot().reachable).toBe(false)
      down = false
      const before = loads
      await act(async () => void (await client.refetchQueries()))
      await act(async () => jest.advanceTimersByTime(HYSTERESIS_MS))
      expect(store.getSnapshot().reachable).toBe(true)
      // The refetch, then the load the store's turn asked for.
      expect(loads - before).toBe(2)
      expect(saves).toBe(4)
      off()
    } finally {
      jest.useRealTimers()
    }
  })

  test('preload offline returns at once and sends nothing', async () => {
    let loads = 0
    const prefs = createSyncedState({
      key: 'preload-offline',
      version: 1,
      schema: accept,
      initial: INITIAL,
      owner: () => 'u1',
      transport: {
        load: async () => {
          loads += 1
          return { value: { theme: 'server', rest: 1 }, rev: '1' }
        },
        save: () => Promise.reject(new Error('unused')),
      },
    })
    onlineManager.setOnline(false)
    try {
      await prefs.preload(createQueryClient())
      expect(loads).toBe(0)
    } finally {
      onlineManager.setOnline(true)
    }
  })

  test('sign-out: clearOwner removes the mirror, the next owner starts from its own', async () => {
    const { transport } = fakeTransport({ theme: 'dark', rest: 60 })
    let owner: string | null = 'u1'
    const prefs = createSyncedState({
      key: 'signout',
      version: 1,
      schema: accept,
      initial: INITIAL,
      owner: () => owner,
      transport,
      debounceMs: 10_000,
    })
    const client = createQueryClient()
    let api: ReturnType<typeof prefs.useValue> | null = null
    const first = mount(client, () => {
      api = prefs.useValue()
      return <span>{api.value.theme}</span>
    })
    act(() => api?.set({ theme: 'u1 private' }))
    expect(localStorage.getItem('basalt:u1:signout')).not.toBeNull()
    first.unmount()
    owner = null
    persisted.clearOwner('u1')
    client.clear()
    expect(localStorage.getItem('basalt:u1:signout')).toBeNull()
    owner = 'u1'
    const again = mount(createQueryClient(), () => <span>{prefs.useValue().value.theme}</span>)
    expect(again.container.textContent).toBe('light')
  })

  test('sign-out: clearOwner removes the mirror on the own storage of the state', () => {
    const { transport } = fakeTransport({ theme: 'dark', rest: 60 })
    const data = new Map<string, string>()
    const own: StorageLike = {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => {
        data.set(k, v)
      },
      removeItem: (k) => {
        data.delete(k)
      },
    }
    let owner: string | null = 'u2'
    const prefs = createSyncedState({
      key: 'ownstore',
      version: 1,
      schema: accept,
      initial: INITIAL,
      owner: () => owner,
      transport,
      storage: own,
      debounceMs: 10_000,
    })
    const client = createQueryClient()
    let api: ReturnType<typeof prefs.useValue> | null = null
    const first = mount(client, () => {
      api = prefs.useValue()
      return <span>{api.value.theme}</span>
    })
    act(() => api?.set({ theme: 'u2 private' }))
    expect(data.has('basalt:u2:ownstore')).toBe(true)
    first.unmount()
    owner = null
    persisted.clearOwner('u2')
    client.clear()
    expect(data.has('basalt:u2:ownstore')).toBe(false)
  })

  test('field(k) is [value, set] for one key and stable per key', async () => {
    const { transport } = fakeTransport({ theme: 'dark', rest: 60 })
    const prefs = createSyncedState({
      key: 'field',
      version: 1,
      schema: accept,
      initial: INITIAL,
      owner: () => null,
      transport,
    })
    expect(prefs.field('rest')).toBe(prefs.field('rest'))
    let setRest: ((n: number) => void) | null = null
    const { container } = mount(createQueryClient(), () => {
      const [rest, set] = prefs.field('rest').useValue()
      setRest = set
      return <span>{rest}</span>
    })
    expect(container.textContent).toBe('90')
    act(() => setRest?.(45))
    expect(container.textContent).toBe('45')
  })
})
