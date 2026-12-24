import { describe, expect, test } from 'bun:test'
import type { QueryStateLike } from './ports'
import { combineQueries, resolveFrame, resolvePhase } from './phase'

type Query = QueryStateLike & {
  data?: unknown
  fetchStatus?: 'fetching' | 'paused' | 'idle'
  errorUpdatedAt?: number
}

const query = (over: Partial<Query> = {}): Query => ({
  isPending: false,
  isError: false,
  error: null,
  data: [1],
  ...over,
})

const ready = () => query()
const loading = () => query({ isPending: true, data: undefined, fetchStatus: 'fetching' })
const offline = () => query({ isPending: true, data: undefined, fetchStatus: 'paused' })
const placeholder = () => query({ isPlaceholderData: true })
const refreshFailed = (over: Partial<Query> = {}) =>
  query({ isError: true, isRefetchError: true, error: new Error('refresh'), ...over })
const failed = (over: Partial<Query> = {}) =>
  query({ isError: true, data: undefined, error: new Error('down'), ...over })

const phaseOf = (...queries: Query[]) => resolvePhase({ phase: combineQueries(...queries) })

/** A `refetch` that writes its name down. */
const spy = () => {
  const calls: string[] = []
  const named = (name: string) => () => {
    calls.push(name)
  }
  return { calls, named }
}

const retryIn = (phase: ReturnType<typeof resolvePhase>) =>
  phase.tag === 'error' ? phase.retry : undefined

describe('combineQueries, two queries', () => {
  // Each row outranks every row under it, whichever of the two comes first.
  const order = [
    ['error', failed],
    ['offline', offline],
    ['loading', loading],
    ['stale', refreshFailed],
    ['ready', ready],
  ] as const

  for (const [i, [tag, make]] of order.entries()) {
    test(`${tag} outranks what follows it`, () => {
      for (const [, other] of order.slice(i)) {
        expect(phaseOf(make(), other()).tag).toBe(tag)
        expect(phaseOf(other(), make()).tag).toBe(tag)
      }
    })
  }

  test('placeholder data is stale with no failed refresh', () => {
    expect(phaseOf(ready(), placeholder())).toEqual({
      tag: 'stale',
      body: true,
      refreshFailed: false,
    })
    expect(phaseOf(placeholder(), refreshFailed())).toMatchObject({ refreshFailed: true })
  })

  test('retry refetches only the queries that failed, one function per set', () => {
    const { calls, named } = spy()
    const a = failed({ refetch: named('a') })
    const b = ready()
    b.refetch = named('b')
    const c = failed({ refetch: named('c') })

    const first = retryIn(phaseOf(a, b, c))
    expect(first).toBeDefined()
    expect(retryIn(phaseOf(c, b, a))).toBe(first!)
    first!()
    expect(calls.toSorted()).toEqual(['a', 'c'])
    expect(retryIn(phaseOf(a, b))).toBe(retryIn(resolvePhase({ phase: a }))!)
  })

  test('a failed refresh retries itself alone', () => {
    const { calls, named } = spy()
    const combined = combineQueries(
      refreshFailed({ refetch: named('a') }),
      query({ refetch: named('b') }),
    )
    combined.refetch?.()
    expect(calls).toEqual(['a'])
  })

  test('keeps the 403 and 404 kinds, and a 403 never retries', () => {
    const { named } = spy()
    const down = failed({ refetch: named('a') })
    const gone = failed({ error: { status: 404 }, refetch: named('b') })
    const no = failed({ error: { status: 403 }, refetch: named('c') })

    expect(phaseOf(down, gone)).toMatchObject({ kind: 'not-found' })
    const forbidden = phaseOf(down, gone, no)
    expect(forbidden).toMatchObject({ kind: 'forbidden' })
    expect(retryIn(forbidden)).toBeUndefined()
  })

  test('keeps the error of a never-loaded query while it retries', () => {
    const refetch = () => Promise.resolve()
    const before = failed({ refetch, errorUpdatedAt: 5 })
    expect(phaseOf(before, ready())).toMatchObject({ tag: 'error', message: 'down' })

    const retrying = query({
      isPending: true,
      data: undefined,
      fetchStatus: 'fetching',
      errorUpdatedAt: 5,
      refetch,
    })
    expect(phaseOf(retrying, ready())).toMatchObject({ tag: 'error', message: 'down' })
  })

  test('an empty reads its own when once every query settled', () => {
    const empty = { cause: 'none', when: () => true }
    const frame = (...queries: Query[]) =>
      resolveFrame({ phase: combineQueries(...queries), empty }, 'Card').tag
    expect(frame(ready(), ready())).toBe('empty')
    expect(frame(ready(), loading())).toBe('loading')
    expect(combineQueries(ready(), query({ data: 2 })).data).toEqual({ each: [[1], 2] })
  })
})

describe('combineQueries, one query', () => {
  const cases: [string, () => Query][] = [
    ['ready', ready],
    ['loading', loading],
    ['offline', offline],
    ['placeholder', placeholder],
    ['failed refresh', refreshFailed],
    ['failed', failed],
    ['no rows', () => query({ data: [] })],
  ]

  for (const [name, make] of cases) {
    test(`${name} resolves as a frame resolves the query`, () => {
      const one = make()
      one.refetch = () => {}
      const empty = { cause: 'none' }
      expect(combineQueries(one)).toBe(one)
      expect(resolveFrame({ phase: combineQueries(one), empty }, 'Card')).toEqual(
        resolveFrame({ phase: one, empty }, 'Card'),
      )
    })
  }

  test('no query at all is ready', () => {
    expect(phaseOf().tag).toBe('ready')
  })
})
