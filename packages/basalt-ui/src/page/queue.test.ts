import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useQueue } from './queue'
import type { QueueOptions } from './queue'

afterEach(cleanup)

type State = Omit<QueueOptions, 'onOpen'>

/** Mounts the queue on `first`, renders `next` and returns what it was asked to open. */
function opened(first: Partial<State>, ...next: Partial<State>[]): (string | null)[] {
  const calls: (string | null)[] = []
  let state: State = { ids: ['a', 'b', 'c'], open: 'b', view: 'inbox', ...first }
  const { rerender } = renderHook(
    (props: State) => useQueue({ ...props, onOpen: (id) => calls.push(id) }),
    { initialProps: state },
  )
  for (const change of next) {
    state = { ...state, ...change }
    rerender(state)
  }
  return calls
}

describe('useQueue', () => {
  test('a middle item gone opens the next', () => {
    expect(opened({}, { ids: ['a', 'c'] })).toEqual(['c'])
  })

  test('the last item gone opens the one before', () => {
    expect(opened({ open: 'c' }, { ids: ['a', 'b'] })).toEqual(['b'])
  })

  test('the only item gone opens nothing', () => {
    expect(opened({ ids: ['a'], open: 'a' }, { ids: [] })).toEqual([null])
  })

  test('two removed at once skip to what remains, after first', () => {
    expect(opened({ ids: ['a', 'b', 'c', 'd'] }, { ids: ['a', 'd'] })).toEqual(['d'])
    expect(opened({ open: 'b' }, { ids: ['a'] })).toEqual(['a'])
  })

  test('the next render before the address follows asks once', () => {
    expect(opened({}, { ids: ['a', 'c'] }, {})).toEqual(['c'])
  })

  test('a view change moves nothing, and the new view is the base', () => {
    expect(opened({}, { view: 'sent', ids: ['x', 'y'] })).toEqual([])
  })

  test('a loading list is ignored', () => {
    expect(opened({}, { ids: undefined }, { ids: ['a', 'b', 'c'] })).toEqual([])
    expect(opened({}, { ids: undefined }, { ids: ['a', 'c'] })).toEqual(['c'])
  })

  test('a link to an item that is not listed moves nothing', () => {
    expect(opened({ open: 'z' }, { ids: ['a'] })).toEqual([])
  })
})
