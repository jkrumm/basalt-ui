import { describe, expect, test } from 'bun:test'
import { toChartState } from './cartesian-adapt'

const settled = (data: unknown) => ({ isPending: false, isError: false, error: null, data })
const pending = { isPending: true, isError: false, error: null, data: undefined }

describe('toChartState', () => {
  test('settled rows draw, even when empty has a when that does not hold', () => {
    const empty = { cause: 'none', when: () => false }
    expect(toChartState(settled([{ x: 1 }]), empty)).toBeUndefined()
  })

  test('settled rows that make empty.when hold show the empty cause', () => {
    const empty = { cause: 'No cells', when: (data: unknown) => (data as unknown[]).length === 0 }
    expect(toChartState(settled([]), empty)).toEqual({ empty: 'No cells' })
  })

  test('a pending query stays pending whatever empty says', () => {
    expect(toChartState(pending, { cause: 'none', when: () => true })).toEqual({ pending: true })
  })

  test('a plain phase with no empty draws', () => {
    expect(toChartState('ready')).toBeUndefined()
  })
})
