import { describe, expect, test } from 'bun:test'
import { placePins } from './timeline-layout'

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
