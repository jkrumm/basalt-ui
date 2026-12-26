import { describe, expect, test } from 'bun:test'
import { changeOf } from './core/rich-tooltip'
import { rangeStats, zoomDays } from './range-stats'

type Row = { at: Date; v: number | null }
const day = (n: number): Date => new Date(Date.UTC(2026, 0, n))
const rows = (...values: (number | null)[]): Row[] => values.map((v, i) => ({ at: day(i + 1), v }))
const stats = (data: Row[], a: number, b: number) =>
  rangeStats(
    data,
    (d) => d.at,
    (d) => d.v,
    day(a),
    day(b),
  )

describe('rangeStats', () => {
  test('change, mean and dates, gaps skipped', () => {
    expect(stats(rows(5, null, 20, null, 30, 99), 1, 5)).toEqual({
      from: day(1),
      to: day(5),
      start: 5,
      end: 30,
      change: 25,
      mean: 55 / 3,
    })
  })

  test('a zero start is kept, so no percent is read from it', () => {
    expect(stats(rows(0, 4, 8), 1, 3)).toMatchObject({ start: 0, change: 8, mean: 4 })
    expect(changeOf(8, 0)).toBeUndefined()
  })

  test('only gaps give no figures, and no datum gives nothing', () => {
    expect(stats(rows(null, null), 1, 2)).toMatchObject({ start: null, change: null, mean: null })
    expect(stats(rows(1, 2), 5, 9)).toBeNull()
  })
})

describe('zoomDays', () => {
  const at = (iso: string): Date => new Date(`${iso}Z`)

  test('rounds the last datum up to its midnight', () => {
    expect(zoomDays(at('2026-01-05T08:00'), at('2026-01-07T18:00'))).toEqual({
      from: '2026-01-05',
      to: '2026-01-08',
    })
    expect(zoomDays(day(5), day(7))).toEqual({ from: '2026-01-05', to: '2026-01-07' })
  })

  test('one daily datum has no window', () => {
    expect(zoomDays(day(5), day(5))).toBeNull()
  })
})
