import { QueryObserver, focusManager, onlineManager, queryOptions } from '@tanstack/react-query'
import type { MutationOptions } from '@tanstack/react-query'
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../tests/support/settle'
import { optimistic } from '../optimistic'
import { createQueryClient } from '../query-client'
import { liveQuery } from './live-query'
import { isStreamLive, setStreamLive } from './live-query-runtime'

describe('a query created before its liveQuery observer', () => {
  test('gets the stream-live flag when a pushed observer mounts', () => {
    const client = createQueryClient()
    setStreamLive(client, true)
    client.setQueryData(['k'], 1)
    const off = new QueryObserver(
      client,
      liveQuery(queryOptions({ queryKey: ['k'], queryFn: () => 1 }), {
        class: 'pushed',
        fallback: 1_000,
        safety: 60_000,
      }),
    ).subscribe(() => {})
    const query = client.getQueryCache().find({ queryKey: ['k'] })!
    const live = isStreamLive(query)
    off()
    client.clear()
    expect(live).toBe(true)
  })
})

describe('an optimistic write in flight', () => {
  test('a pushed query does not poll over it, and polls again once it settled', async () => {
    const client = createQueryClient()
    setStreamLive(client, true)
    let fetches = 0
    const options = liveQuery(
      queryOptions({
        queryKey: ['run'],
        queryFn: () => {
          fetches += 1
          return Promise.resolve('server')
        },
      }),
      { class: 'pushed', fallback: () => false, safety: 20 },
    )
    client.setQueryData(['run'], 'server')
    const off = new QueryObserver(client, { ...options, refetchOnMount: false }).subscribe(() => {})
    let resolve = () => {}
    const mutation = {
      mutationFn: () => new Promise<void>((done) => (resolve = done)),
      ...optimistic<string, string>({
        key: ['run'],
        targets: [{ queryKey: ['run'], apply: (_prev, next) => next }],
      }),
    } as MutationOptions<unknown, Error, string>
    try {
      const pending = client.getMutationCache().build(client, mutation).execute('written')
      await settle()
      const before = fetches
      await Bun.sleep(100)
      expect(fetches).toBe(before)
      expect(client.getQueryData<string>(['run'])).toBe('written')
      resolve()
      await pending
      const settledAt = fetches
      await Bun.sleep(100)
      expect(fetches).toBeGreaterThan(settledAt)
    } finally {
      off()
      client.clear()
    }
  })

  test('window focus and reconnect do not refetch a pushed query over it', async () => {
    const client = createQueryClient()
    client.mount()
    let fetches = 0
    const options = liveQuery(
      queryOptions({
        queryKey: ['run'],
        queryFn: () => {
          fetches += 1
          return Promise.resolve('server')
        },
      }),
      { class: 'pushed', fallback: () => false, safety: false },
    )
    client.setQueryData(['run'], 'server', { updatedAt: 0 })
    const off = new QueryObserver(client, { ...options, refetchOnMount: false }).subscribe(() => {})
    let resolve = () => {}
    const mutation = {
      mutationFn: () => new Promise<void>((done) => (resolve = done)),
      ...optimistic<string, string>({
        key: ['run'],
        targets: [{ queryKey: ['run'], apply: (_prev, next) => next }],
      }),
    } as MutationOptions<unknown, Error, string>
    try {
      const pending = client.getMutationCache().build(client, mutation).execute('written')
      await settle()
      // Older than the class's staleTime, so only the hold stands between these events and a fetch.
      client.setQueryData(['run'], 'written', { updatedAt: 1 })
      focusManager.setFocused(false)
      focusManager.setFocused(true)
      await settle()
      onlineManager.setOnline(false)
      onlineManager.setOnline(true)
      await settle()
      expect(fetches).toBe(0)
      expect(client.getQueryData<string>(['run'])).toBe('written')
      resolve()
      await pending
      expect(fetches).toBe(1)
    } finally {
      focusManager.setFocused(undefined)
      onlineManager.setOnline(true)
      off()
      client.unmount()
    }
  })
})
