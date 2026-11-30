/**
 * Compile-time proof: a live query names its freshness class. `liveQuery` with none, or with options
 * that name no class, is a type error, so no app query is polled or pushed by default; checked by
 * `tsc --noEmit` through the `@ts-expect-error` lines.
 */
import { describe, expect, test } from 'bun:test'
import { liveQuery } from './live-query'

const options = { queryKey: ['runs'], queryFn: async () => [] }

export const named = liveQuery(options, 'standard')

// @ts-expect-error a live query names its freshness class
export const unclassed = () => liveQuery(options)

// @ts-expect-error a cadence without a class is no class
export const classless = () => liveQuery(options, { every: 5_000 })

// @ts-expect-error the classes are a closed set
export const unknownClass = () => liveQuery(options, 'realtime')

describe('liveQuery (type-guard)', () => {
  test('is a compile-time fixture: see the @ts-expect-error directives above', () => {
    expect(named.queryKey).toEqual(['runs'])
  })
})
