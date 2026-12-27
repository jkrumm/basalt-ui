import { describe, expect, test } from 'bun:test'
import { lineAt } from './core/line-hit'

const points = [
  { markId: 'a', datumIndex: 0, x: 0, y: 10 },
  { markId: 'a', datumIndex: 1, x: 100, y: 10 },
  { markId: 'b', datumIndex: 0, x: 0, y: 20 },
  { markId: 'b', datumIndex: 1, x: 100, y: 90 },
  { markId: 'a-cursor', datumIndex: 0, x: 50, y: 50 },
]
const lines = new Set(['a', 'b'])
const at = (x: number, y: number): string | null => lineAt(points, lines, { x, y }, 8)

describe('lineAt', () => {
  test('names the line the pointer is on, between two points too', () => {
    expect(at(50, 12)).toBe('a')
    expect(at(50, 55)).toBe('b')
  })

  test('takes the nearer of two lines within reach', () => {
    expect(at(2, 17)).toBe('b')
  })

  test('is null off every line, and on a mark that is no line', () => {
    expect(at(50, 35)).toBeNull()
    expect(at(120, 10)).toBeNull()
  })

  test('reaches a line of one point', () => {
    expect(lineAt([{ markId: 'a', datumIndex: 0, x: 5, y: 5 }], lines, { x: 7, y: 5 }, 8)).toBe('a')
  })

  test('does not span a gap: a row without a point breaks the line', () => {
    const gapped = [
      { markId: 'a', datumIndex: 0, x: 0, y: 10 },
      { markId: 'a', datumIndex: 2, x: 100, y: 10 },
    ]
    expect(lineAt(gapped, lines, { x: 50, y: 10 }, 8)).toBeNull()
    expect(lineAt(gapped, lines, { x: 98, y: 10 }, 8)).toBe('a')
  })
})
