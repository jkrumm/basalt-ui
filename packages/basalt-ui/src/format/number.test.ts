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

  test('a whole number under a thousand prints as Intl would, in English locales only', () => {
    const intl = new Intl.NumberFormat('en', {
      signDisplay: 'negative',
      notation: 'compact',
      compactDisplay: 'short',
      maximumFractionDigits: 1,
    })
    for (const v of [0, -0, 7, -7, 42, 999, -999, 1000, 1500, 0.5, -0.04]) {
      expect(compact(v)).toBe(intl.format(v).replace(/(\d\s?)K/, '$1k'))
    }
    expect(compact(7, { locale: 'en-GB' })).toBe('7')
    expect(compact(7, { locale: 'en-U-nu-arab' })).toBe(
      new Intl.NumberFormat('en-U-nu-arab', {
        signDisplay: 'negative',
        notation: 'compact',
        compactDisplay: 'short',
        maximumFractionDigits: 1,
      }).format(7),
    )
    expect(compact(7, { locale: 'en-u-nu-arab' })).toBe(
      new Intl.NumberFormat('en-u-nu-arab', {
        signDisplay: 'negative',
        notation: 'compact',
        compactDisplay: 'short',
        maximumFractionDigits: 1,
      }).format(7),
    )
    expect(compact(7, { locale: 'ar-EG' })).toBe(
      new Intl.NumberFormat('ar-EG', {
        signDisplay: 'negative',
        notation: 'compact',
        compactDisplay: 'short',
        maximumFractionDigits: 1,
      }).format(7),
    )
  })

  test('another locale keeps its own words and marks', () => {
    expect(compact(1_200_000, { locale: 'de-DE' })).toBe('1,2\u00a0Mio.')
  })

  test('prints the sentinel for null, undefined and NaN', () => {
    for (const v of [null, undefined, NaN]) expect(compact(v)).toBe(NON_FINITE)
  })
})
