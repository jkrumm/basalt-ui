/**
 * Compile-time proof: a live query names its freshness class. `liveQuery` with none, or with options
 * that name no class, is a type error, so no app query is polled or pushed by default; checked by
 * `tsc --noEmit` through the `@ts-expect-error` lines.
 */
import { describe, expect, test } from 'bun:test'
import { queryOptions } from '@tanstack/react-query'
import { liveQuery } from './live-query'
import type { Freshness } from './live-query'

const options = { queryKey: ['runs'], queryFn: async () => [] }

export const named = liveQuery(options, 'standard')

// @ts-expect-error a live query names its freshness class
export const unclassed = () => liveQuery(options)

// @ts-expect-error a cadence without a class is no class
export const classless = () => liveQuery(options, { every: 5_000 })

// @ts-expect-error the classes are a closed set
export const unknownClass = () => liveQuery(options, 'realtime')

type Deploy = { running: boolean }
const tagged = queryOptions({
  queryKey: ['deploy'],
  queryFn: async (): Promise<Deploy> => ({ running: false }),
})

// every reads q.state.data typed from queryFn, with no cast
export const typedCadence = liveQuery(tagged, {
  class: 'ticker',
  every: (q) => (q.state.data?.running ? 10_000 : 60_000),
})

export const wrongField = () =>
  liveQuery(tagged, {
    class: 'ticker',
    // @ts-expect-error the data is a Deploy: `nope` is not a field of it
    every: (q) => (q.state.data?.nope ? 10_000 : 60_000),
  })

export const untagged = () =>
  liveQuery(options, {
    class: 'ticker',
    // @ts-expect-error an options object with no tag keeps unknown: a field read needs a narrowing
    every: (q) => (q.state.data?.running ? 10_000 : 60_000),
  })

// one annotated class fits every query, with a numeric or a function cadence
const shared: Freshness = { class: 'ticker', every: 5_000 }
const sharedFn: Freshness = {
  class: 'pushed',
  fallback: (q) => (q.state.data === undefined ? 1_000 : false),
  safety: false,
}
export const annotated = [liveQuery(tagged, shared), liveQuery(tagged, sharedFn)]

declare const otherData: Freshness<{ total: number }>
// @ts-expect-error a class typed for another data type does not fit
export const otherClass = () => liveQuery(tagged, otherData)

describe('liveQuery (type-guard)', () => {
  test('is a compile-time fixture: see the @ts-expect-error directives above', () => {
    expect(named.queryKey).toEqual(['runs'])
  })
})
