/** A query that never loaded keeps its error through a retry: real TanStack results, not hand-built ones. */
import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { settle } from '../../tests/support/settle'
import { liveQuery } from '../data/live/live-query'
import { createQueryClient } from '../data/query-client'
import { QueryState } from '../page/query-state'
import { CardPhase } from '../ui/card'
import { resolvePhase } from './phase'

let client: QueryClient
beforeEach(() => {
  client = createQueryClient({ defaultOptions: { queries: { retry: false } } })
})
afterEach(cleanup)

type Gate = { resolve: (rows: number[]) => void; reject: (error: Error) => void }

/** A ticker whose every fetch waits for the test to answer it; records each `data-phase` drawn. */
function ticker() {
  const gates: Gate[] = []
  const queryFn = () =>
    new Promise<number[]>((resolve, reject) => void gates.push({ resolve, reject }))
  const options = (key: string) =>
    liveQuery({ queryKey: [key], queryFn }, { class: 'ticker', every: 60_000 })
  return { gates, options }
}

describe.each([
  [
    'CardPhase',
    (q: ReturnType<typeof useQuery<number[]>>) => (
      <CardPhase phase={q} height={40}>
        {() => 'rows'}
      </CardPhase>
    ),
  ],
  [
    'QueryState',
    (q: ReturnType<typeof useQuery<number[]>>) => <QueryState phase={q}>rows</QueryState>,
  ],
])('%s on a ticker that fails', (_name, frame) => {
  test('never goes back to loading, then shows the data', async () => {
    const { gates, options } = ticker()
    let refetch = (): void => {}
    function Page() {
      const q = useQuery(options('down'))
      refetch = () => void q.refetch()
      return frame(q)
    }
    const view = render(
      <QueryClientProvider client={client}>
        <Page />
      </QueryClientProvider>,
    )
    const phase = () => view.container.querySelector('[data-phase]')?.getAttribute('data-phase')
    const reach = (tag: string) => settle({ until: () => expect(phase()).toBe(tag) })

    await reach('loading')
    act(() => gates[0]?.reject(new Error('server down')))
    await reach('error')
    for (const n of [1, 2]) {
      act(refetch)
      await settle({ until: () => expect(gates).toHaveLength(n + 1) })
      expect(phase()).toBe('error')
      expect(view.container.textContent).toContain('server down')
      act(() => gates[n]?.reject(new Error('server down')))
      await reach('error')
    }
    act(refetch)
    await settle({ until: () => expect(gates).toHaveLength(4) })
    act(() => gates[3]?.resolve([1]))
    await reach('ready')
  })
})

test('the next query key loads, and does not borrow the failed key\u2019s error', async () => {
  const { gates, options } = ticker()
  function Page({ id }: { id: string }) {
    return <QueryState phase={useQuery(options(id))}>rows</QueryState>
  }
  const at = (id: string) => (
    <QueryClientProvider client={client}>
      <Page id={id} />
    </QueryClientProvider>
  )
  const view = render(at('a'))
  const phase = () => view.container.querySelector('[data-phase]')?.getAttribute('data-phase')
  await settle({ until: () => expect(gates).toHaveLength(1) })
  act(() => gates[0]?.reject(new Error('server down')))
  await settle({ until: () => expect(phase()).toBe('error') })
  view.rerender(at('b'))
  expect(phase()).toBe('loading')
})

test('a failed query whose retry is paused reads offline', () => {
  const phase = {
    isPending: true,
    isError: false,
    error: null,
    errorUpdatedAt: 1,
    fetchStatus: 'paused',
  }
  expect(resolvePhase({ phase }).tag).toBe('offline')
})
