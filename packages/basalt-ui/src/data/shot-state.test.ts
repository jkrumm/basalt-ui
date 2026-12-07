/**
 * `shotState`: forces a phase only when the shot runner marked the page and the URL asks for one.
 */
import { afterEach, describe, expect, test } from 'bun:test'

import { emptyShape, shotState, SHOT_FLAG } from './shot-state'

const ready = { isPending: false, isError: false, error: null, data: [1, 2], refetch: () => 0 }
const at = (search: string): void =>
  (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(
    `http://localhost/page${search}`,
  )
const mark = (on: boolean): void => {
  ;(window as unknown as Record<string, unknown>)[SHOT_FLAG] = on ? true : undefined
}

afterEach(() => {
  mark(false)
  at('')
})

describe('shotState', () => {
  test('under the runner, loading, error and empty replace the phase and keep the rest', () => {
    mark(true)
    at('?shot-state=loading')
    expect(shotState(ready)).toMatchObject({ isPending: true, isError: false, data: undefined })
    at('?shot-state=error')
    const failed = shotState(ready)
    expect(failed).toMatchObject({ isPending: false, isError: true, data: undefined })
    expect(failed.error).toBeInstanceOf(Error)
    // The frame prints the message as the cause: it reads as a server's, never as the parameter.
    expect((failed.error as unknown as Error).message).not.toContain('shot-state')
    expect(failed.refetch).toBe(ready.refetch)
    at('?x=1&shot-state=empty')
    expect(shotState(ready)).toMatchObject({ isPending: false, isError: false, data: [] })
  })

  test('empty carries the shape the caller names', () => {
    mark(true)
    at('?shot-state=empty')
    expect(shotState({ ...ready, data: { rows: [1] } }, { empty: { rows: [] } }).data).toEqual({
      rows: [],
    })
    expect(shotState({ ...ready, data: 1 }, { empty: undefined }).data).toBeUndefined()
  })

  test('empty keeps the shape of the loaded data: an object keeps its fields, emptied', () => {
    mark(true)
    at('?shot-state=empty')
    type Page = {
      rows: { id: string }[]
      total: number
      source: string
      meta: { tags: string[]; n: number }
    }
    const loaded: Page = {
      rows: [{ id: 'a' }],
      total: 7,
      source: 'cbbi',
      meta: { tags: ['x'], n: 3 },
    }
    const out = shotState({ ...ready, data: loaded })
    expect(out.data).toEqual({ rows: [], total: 0, source: 'cbbi', meta: { tags: [], n: 0 } })
    expect(out).toMatchObject({ isPending: false, isError: false, error: null })
  })

  test('empty with no data yet stays pending, so the frame never reads a guessed shape', () => {
    mark(true)
    at('?shot-state=empty')
    const waiting = { ...ready, isPending: true, data: undefined }
    expect(shotState(waiting)).toBe(waiting)
    // a query that failed or never ran has no shape to keep
    const failed = { ...ready, data: undefined as unknown }
    expect(shotState(failed).data).toEqual([])
  })

  test('empty is [] for a scalar, and a pending query with no data stays pending, idle or fetching', () => {
    mark(true)
    at('?shot-state=empty')
    // a persisted query restoring from the cache: pending, idle, no data; it must not read as a loaded []
    const idle = { ...ready, isPending: true, data: undefined as unknown, fetchStatus: 'idle' }
    expect(shotState(idle)).toBe(idle)
    expect(shotState(idle).isPending).toBe(true)
    const fetching = {
      ...ready,
      isPending: true,
      data: undefined as unknown,
      fetchStatus: 'fetching',
    }
    expect(shotState(fetching)).toBe(fetching)
    const title = { ...ready, data: 'Acme' as unknown }
    expect(shotState(title).data).toEqual([])
  })

  test('emptyShape empties arrays, numbers, maps and sets, recurses plain objects and keeps the rest', () => {
    const when = new Date(0)
    expect(emptyShape([1, 2])).toEqual([])
    expect(emptyShape(5)).toBe(0)
    expect(emptyShape(new Map([[1, 2]]))).toBeInstanceOf(Map)
    expect((emptyShape(new Set([1])) as Set<number>).size).toBe(0)
    expect(emptyShape({ a: [1], b: { c: 4, d: 'x', e: when, f: null } })).toEqual({
      a: [],
      b: { c: 0, d: 'x', e: when, f: null },
    })
  })

  test('without the runner flag the same URL returns the very same result', () => {
    at('?shot-state=empty')
    expect(shotState(ready)).toBe(ready)
  })

  test('under the runner a missing or unknown parameter returns the result itself', () => {
    mark(true)
    expect(shotState(ready)).toBe(ready)
    at('?shot-state=full')
    expect(shotState(ready)).toBe(ready)
  })
})
