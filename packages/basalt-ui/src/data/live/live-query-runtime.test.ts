import { QueryObserver, queryOptions } from '@tanstack/react-query'
import { describe, expect, test } from 'bun:test'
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
