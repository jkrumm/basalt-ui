import { describe, expect, test } from 'bun:test'
import { compact } from './number'
import { NON_FINITE } from './shared'

describe('compact', () => {
  test('lowercases the K', () => {
    expect(compact(1234)).toBe('1.2k')
    expect(compact(3_400_000)).toBe('3.4M')
    expect(compact(-820)).toBe('-820')
    expect(compact(1234, { digits: 2 })).toBe('1.23k')
  })

  test('another locale keeps its own words and marks', () => {
    expect(compact(1_200_000, { locale: 'de-DE' })).toBe('1,2\u00a0Mio.')
  })

  test('prints the sentinel for null, undefined and NaN', () => {
    for (const v of [null, undefined, NaN]) expect(compact(v)).toBe(NON_FINITE)
  })
})
