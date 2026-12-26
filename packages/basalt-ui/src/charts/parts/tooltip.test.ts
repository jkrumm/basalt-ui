/** The one short date form of a tooltip header. */
import { describe, expect, test } from 'bun:test'
import { shortDate } from './tooltip'

describe('date', () => {
  test('one short form, in UTC', () => {
    expect(shortDate(new Date(Date.UTC(2026, 8, 14, 23, 30)))).toBe('Sep 14, 2026')
    expect(shortDate(new Date(Date.UTC(2026, 0, 1)))).toBe('Jan 1, 2026')
  })
  test('an invalid date is a dash, never "Invalid Date"', () => {
    expect(shortDate(new Date(Number.NaN))).toBe('–')
  })
})
