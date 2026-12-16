/**
 * `settledEmpty` / `resolveFrame` (trial 2 kit defects, entries 22 and 26; trial 3 entry 28): a frame given
 * a query measures emptiness itself, so `empty` can be passed unconditionally for array data; object data
 * says when it is empty with `when` and draws the body otherwise; a `Phase` passes `empty` through, or
 * lets a `when` over the page's own rows decide (issue 7611).
 */
import { describe, expect, spyOn, test } from 'bun:test'
import { resolveFrame, settledEmpty } from './phase'
import type { Empty } from './phase'

const settled = (data: unknown) => ({ isPending: false, isError: false, error: null, data })
const empty: Empty = { cause: 'No runs yet' }

describe('a query phase', () => {
  test('rows loaded: empty does not apply', () => {
    expect(settledEmpty(settled([1, 2]), empty)).toBeNull()
    expect(resolveFrame({ phase: settled([1, 2]), empty }).tag).toBe('ready')
  })

  test('an empty array settled: empty applies', () => {
    expect(settledEmpty(settled([]), empty)).toBe(empty)
    expect(resolveFrame({ phase: settled([]), empty }).tag).toBe('empty')
  })

  test('loading and failed queries keep their own phase', () => {
    const pending = { isPending: true, isError: false, error: null, data: undefined }
    expect(resolveFrame({ phase: pending, empty }).tag).toBe('loading')
    const failed = { isPending: false, isError: true, error: new Error('x'), data: undefined }
    expect(resolveFrame({ phase: failed, empty }).tag).toBe('error')
  })

  test('an object result says when it is empty with `when`', () => {
    const none: Empty = {
      cause: 'No runs',
      when: (data) => (data as { runs: number[] }).runs.length === 0,
    }
    expect(resolveFrame({ phase: settled({ runs: [1] }), empty: none }).tag).toBe('ready')
    expect(resolveFrame({ phase: settled({ runs: [] }), empty: none }).tag).toBe('empty')
  })

  test('`when` is never called before the data arrived', () => {
    const none: Empty = {
      cause: 'No runs',
      when: () => {
        throw new Error('called on missing data')
      },
    }
    const pending = { isPending: true, isError: false, error: null, data: undefined }
    expect(resolveFrame({ phase: pending, empty: none }).tag).toBe('loading')
  })

  test('a filtered empty holds as given: the page measured what its filters left', () => {
    const filtered: Empty = { cause: 'No run matches', filtered: { reset: () => undefined } }
    expect(resolveFrame({ phase: settled([1, 2]), empty: filtered }).tag).toBe('empty')
  })

  test('derived rows say when they are empty with `when`, whatever the data holds', () => {
    const rows: number[] = []
    const none: Empty = { cause: 'Nothing open', when: () => rows.length === 0 }
    expect(resolveFrame({ phase: settled([1, 2]), empty: none }).tag).toBe('empty')
  })

  test('object data without `when` never holds the empty: the frame draws its body', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(settledEmpty(settled({ runs: [1] }), empty, 'StatCell')).toBeNull()
      expect(resolveFrame({ phase: settled({ runs: [1] }), empty }, 'StatCell').tag).toBe('ready')
      expect(resolveFrame({ phase: settled({ runs: [1] }), empty: null }).tag).toBe('ready')
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn.mock.calls[0]?.[0]).toContain('StatCell')
    } finally {
      warn.mockRestore()
    }
  })

  test('the object-data warning names the frame once per cause', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    try {
      resolveFrame({ phase: settled({ runs: [] }), empty: { cause: 'No runs' } }, 'ChartCard')
      resolveFrame({ phase: settled({ runs: [] }), empty: { cause: 'No runs' } }, 'ChartCard')
      resolveFrame({ phase: settled({ runs: [] }), empty: { cause: 'No runs' } }, 'StatCard')
      expect(warn).toHaveBeenCalledTimes(2)
      expect(warn.mock.calls.map((call) => call[0])).toEqual([
        expect.stringContaining('ChartCard'),
        expect.stringContaining('StatCard'),
      ])
    } finally {
      warn.mockRestore()
    }
  })

  test('no `empty` passes through', () => {
    expect(settledEmpty(settled([]), undefined)).toBeUndefined()
    expect(settledEmpty(settled([]), null)).toBeNull()
  })
})

describe('a Phase', () => {
  test('empty applies whenever it is set without a `when`', () => {
    expect(resolveFrame({ phase: 'ready', empty }).tag).toBe('empty')
    expect(resolveFrame({ empty }).tag).toBe('empty')
  })

  test('`when` decides for a ready or stale Phase and for no phase: false draws the body', () => {
    const rows = [1, 2]
    const none: Empty = { cause: 'No runs', when: () => rows.length === 0 }
    for (const phase of ['ready', 'stale'] as const) {
      expect(resolveFrame({ phase, empty: none }).tag).toBe(phase)
    }
    expect(resolveFrame({ empty: none }).tag).toBe('ready')
    rows.length = 0
    expect(resolveFrame({ phase: 'ready', empty: none }).tag).toBe('empty')
    expect(resolveFrame({ phase: 'stale', empty: none }).tag).toBe('empty')
    expect(resolveFrame({ empty: none }).tag).toBe('empty')
  })

  test('`when` is not read where the phase draws no body', () => {
    const none: Empty = {
      cause: 'No runs',
      when: () => {
        throw new Error('read')
      },
    }
    expect(resolveFrame({ phase: 'loading', empty: none }).tag).toBe('loading')
    expect(resolveFrame({ phase: { tag: 'error' }, empty: none }).tag).toBe('error')
  })
})
