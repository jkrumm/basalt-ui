/** `thinLine` and `isReduced`: how a long line is drawn with at most a few rows per pixel. */
import { describe, expect, test } from 'bun:test'
import { isReduced, thinLine } from '../marks'

describe('thinLine', () => {
  type L = { x: number; y: number | null; id: number }
  const line = (n: number, y: (i: number) => number | null): L[] =>
    Array.from({ length: n }, (_, i) => ({ x: i / n, y: y(i), id: i }))
  const lx = (r: L): number => r.x

  test('leaves a line at or under 4 rows per pixel alone', () => {
    const rows = line(400, (i) => i)
    expect(isReduced(400, 100)).toBe(false)
    expect(thinLine(rows, 100, lx)).toEqual(rows)
  })

  test('draws 50,000 rows as at most four per pixel column, first and last kept, in order', () => {
    const rows = line(50_000, (i) => Math.sin(i / 50) * 100 + (i % 7))
    const out = thinLine(rows, 1_000, lx)
    expect(out.length).toBeLessThanOrEqual(4_000 + 2)
    expect(out[0]).toBe(rows[0] as L)
    expect(out.at(-1)).toBe(rows.at(-1) as L)
    expect(out.map((r) => r.id)).toEqual(out.map((r) => r.id).toSorted((p, q) => p - q))
  })

  test('the global extremes survive, so the y domain does not move', () => {
    const rows = line(50_000, (i) => (i === 31_337 ? 9_999 : i === 777 ? -9_999 : i % 100))
    const out = thinLine(rows, 800, lx)
    expect(out.some((r) => r.y === 9_999)).toBe(true)
    expect(out.some((r) => r.y === -9_999)).toBe(true)
  })

  test('a gap still breaks the line: the first null of a run is kept, the rest go', () => {
    const rows = line(50_000, (i) => (i >= 20_000 && i < 30_000 ? null : i % 10))
    const out = thinLine(rows, 500, lx)
    const nulls = out.filter((r) => r.y === null)
    expect(nulls.map((r) => r.id)).toEqual([20_000])
  })

  test('the row keep names stays, so a focused datum is always drawn', () => {
    const rows = line(50_000, () => 5)
    const out = thinLine(rows, 500, lx, (r) => r.id === 12_345)
    expect(out.some((r) => r.id === 12_345)).toBe(true)
  })
})
