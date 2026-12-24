import { describe, expect, test } from 'bun:test'
import { pinOffsets, placePins } from './timeline-layout'

describe('placePins', () => {
  test('two pins a month apart hang to either side of one row', () => {
    expect(
      placePins(
        [
          { at: 0.49, width: 8 },
          { at: 0.5, width: 8 },
        ],
        48,
      ),
    ).toEqual([
      { row: 0, flip: true },
      { row: 0, flip: false },
    ])
  })

  test('a pin at the end hangs before its stem, and crowded pins take more rows', () => {
    expect(placePins([{ at: 1, width: 8 }], 30)).toEqual([{ row: 0, flip: true }])
    const crowd = Array.from({ length: 5 }, () => ({ at: 0.5, width: 8 }))
    expect(new Set(placePins(crowd, 30).map((p) => p.row)).size).toBeGreaterThan(1)
  })
})

describe('pinOffsets', () => {
  test('a note lowers only the labels it overlaps: a stack elsewhere keeps the one-line step', () => {
    const boxes = [
      { at: 0, width: 10 },
      { at: 0.8, width: 8 },
      { at: 0.82, width: 8 },
      { at: 0.1, width: 8 },
    ]
    const places = [
      { row: 0, flip: false },
      { row: 0, flip: false },
      { row: 1, flip: false },
      { row: 1, flip: false },
    ]
    expect(pinOffsets(boxes, places, [2.5, 1.5, 1.5, 1.5], 48, 1.5)).toEqual([0, 0, 1.5, 2.5])
  })
})
