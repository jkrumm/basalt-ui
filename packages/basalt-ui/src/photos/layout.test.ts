import { describe, expect, test } from 'bun:test'
import * as fc from 'fast-check'
import { layoutColumns, layoutRows, revealTop, step, windowOf } from './layout'
import type { GridPhoto, PhotoLayout, PhotoStep } from './layout'

const runs = { numRuns: 150 }

const ratio = fc.oneof(
  fc.double({ min: 0.1, max: 6, noNaN: true }),
  fc.constantFrom(0, Number.NaN, Number.POSITIVE_INFINITY),
)
const photos = fc
  .array(ratio, { maxLength: 120 })
  .map((ratios): GridPhoto[] => ratios.map((r, i) => ({ id: String(i), ratio: r })))
const gap = fc.integer({ min: 0, max: 16 })
const width = fc.integer({ min: 200, max: 2000 })
const rowHeight = fc.integer({ min: 80, max: 320 })
const starts = fc.array(fc.integer({ min: 0, max: 119 }), { maxLength: 6 })

const rows = fc
  .record({ photos, width, gap, rowHeight, starts })
  .map(({ photos: list, starts: s, ...options }) => {
    const groups = [...new Set(s)]
      .sort((a, b) => a - b)
      .map((start) => ({ key: `g${start}`, start }))
    return { list, options, groups, layout: layoutRows(list, { ...options, groups }) }
  })
const columns = fc
  .record({ photos, width, gap, columnWidth: fc.integer({ min: 60, max: 400 }) })
  .map(({ photos: list, ...options }) => ({ list, options, layout: layoutColumns(list, options) }))
const either = fc.oneof(rows, columns)

type Box = { x: number; y: number; w: number; h: number }
const box = (l: PhotoLayout, i: number): Box => ({
  x: l.x[i] as number,
  y: l.y[i] as number,
  w: l.w[i] as number,
  h: l.h[i] as number,
})
const boxes = (l: PhotoLayout): Box[] => Array.from({ length: l.count }, (_, i) => box(l, i))
/** The indices of each row, top to bottom. */
function rowsOf(l: PhotoLayout): number[][] {
  const byTop = new Map<number, number[]>()
  boxes(l).forEach((b, i) => byTop.set(b.y, [...(byTop.get(b.y) ?? []), i]))
  return [...byTop.values()]
}

describe('both layouts', () => {
  test('no photo overlaps another or leaves the grid', () => {
    fc.assert(
      fc.property(either, ({ layout, options }) => {
        const all = boxes(layout)
        all.forEach((a, i) => {
          expect(a.x).toBeGreaterThanOrEqual(0)
          expect(a.x + a.w).toBeLessThanOrEqual(options.width)
          expect(a.y + a.h).toBeLessThanOrEqual(layout.height)
          for (const b of all.slice(i + 1)) {
            const apart =
              a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y
            expect(apart).toBe(true)
          }
        })
      }),
      runs,
    )
  })

  test('keeps the order: a later photo never starts higher', () => {
    fc.assert(
      fc.property(either, ({ layout }) => {
        for (let i = 1; i < layout.count; i++) {
          expect(layout.y[i] as number).toBeGreaterThanOrEqual(layout.y[i - 1] as number)
        }
      }),
      runs,
    )
  })

  test('every photo is reachable by steps from the first', () => {
    fc.assert(
      fc.property(either, ({ layout }) => {
        const seen = new Set(layout.count > 0 ? [0] : [])
        for (const from of seen) {
          for (const way of ['left', 'right', 'up', 'down', 'home', 'end'] satisfies PhotoStep[]) {
            seen.add(step(layout, from, way))
          }
        }
        expect(seen.size).toBe(layout.count)
      }),
      runs,
    )
  })

  test('windowOf covers every photo that intersects the range', () => {
    const px = fc.integer({ min: 0, max: 3000 })
    fc.assert(
      fc.property(either, px, px, px, px, ({ layout }, scrollTop, height, ahead, behind) => {
        const { from, to } = windowOf(layout, scrollTop, height, ahead, behind)
        expect(from).toBeLessThanOrEqual(to)
        boxes(layout).forEach((b, i) => {
          const hit = b.y < scrollTop + height + ahead && b.y + b.h > scrollTop - behind
          if (hit) expect(i >= from && i < to).toBe(true)
        })
      }),
      runs,
    )
  })

  test('a photo of unknown shape lays out as 1.5', () => {
    const unknown = [0, Number.NaN].map((r, i) => ({ id: String(i), ratio: r }))
    const known = unknown.map((p) => ({ ...p, ratio: 1.5 }))
    const inRows = { width: 900, rowHeight: 200, gap: 4 }
    const inColumns = { width: 900, columnWidth: 200, gap: 4 }
    expect(layoutRows(unknown, inRows)).toEqual(layoutRows(known, inRows))
    expect(layoutColumns(unknown, inColumns)).toEqual(layoutColumns(known, inColumns))
    expect(box(layoutRows(unknown, inRows), 0)).toEqual({ x: 0, y: 0, w: 300, h: 200 })
  })

  test('50,000 photos lay out in under 250 ms', () => {
    const many = Array.from({ length: 50_000 }, (_, i) => ({ id: String(i), ratio: (i % 7) / 3 }))
    const groups = Array.from({ length: 500 }, (_, i) => ({ key: String(i), start: i * 100 }))
    for (const run of [
      () => layoutRows(many, { width: 1400, rowHeight: 180, gap: 4, groups }),
      () => layoutColumns(many, { width: 1400, columnWidth: 220, gap: 4 }),
    ]) {
      const begun = performance.now()
      run()
      // The target is 16 ms; 250 ms only catches quadratic code on a busy host.
      expect(performance.now() - begun).toBeLessThan(250)
    }
  })
})

describe('layoutRows', () => {
  test('full rows fill the width; the last row of a group never exceeds rowHeight', () => {
    fc.assert(
      fc.property(rows, ({ layout, options, groups }) => {
        const ends = new Set([...groups.map((g) => g.start - 1), layout.count - 1])
        for (const row of rowsOf(layout)) {
          const first = box(layout, row[0] as number)
          const last = box(layout, row.at(-1) as number)
          expect(first.x).toBe(0)
          row.slice(1).forEach((i, k) => {
            const before = box(layout, row[k] as number)
            expect(box(layout, i).x - (before.x + before.w)).toBe(options.gap)
          })
          if (!ends.has(row.at(-1) as number)) expect(last.x + last.w).toBe(options.width)
          else if (last.x + last.w !== options.width) {
            expect(first.h).toBeLessThanOrEqual(options.rowHeight)
          }
        }
      }),
      runs,
    )
  })

  test('the overflowing photo joins only when the row height lands nearer', () => {
    const square = (n: number): GridPhoto[] =>
      Array.from({ length: n }, (_, i) => ({ id: String(i), ratio: 1 }))
    // Four squares: with the fourth 87.5 px, without it 116.7 px; 100 is nearer 87.5.
    expect(rowsOf(layoutRows(square(8), { width: 350, rowHeight: 100, gap: 0 }))[0]).toHaveLength(4)
    // With the fourth 77.5, without it 103.3: it stays out.
    expect(rowsOf(layoutRows(square(8), { width: 310, rowHeight: 100, gap: 0 }))[0]).toHaveLength(3)
  })

  test('a group starts a row under its heading', () => {
    const list = Array.from({ length: 4 }, (_, i) => ({ id: String(i), ratio: 1 }))
    const layout = layoutRows(list, {
      width: 1000,
      rowHeight: 100,
      gap: 4,
      groups: [
        { key: 'a', start: 0 },
        { key: 'b', start: 1 },
      ],
    })
    expect(layout.headers).toEqual([
      { key: 'a', top: 0 },
      { key: 'b', top: 132 },
    ])
    expect([...layout.y]).toEqual([32, 164, 164, 164])
    expect(layout.height).toBe(264)
    expect(step(layout, 0, 'down')).toBe(1)
    expect(step(layout, 3, 'up')).toBe(0)
    expect(step(layout, 0, 'up')).toBe(0)
  })
})

describe('layoutColumns', () => {
  test('fills the columns that fit, each photo into the shortest', () => {
    const list = [1, 0.5, 1, 1].map((r, i) => ({ id: String(i), ratio: r }))
    const layout = layoutColumns(list, { width: 210, columnWidth: 100, gap: 10 })
    expect(boxes(layout)).toEqual([
      { x: 0, y: 0, w: 100, h: 100 },
      { x: 110, y: 0, w: 100, h: 200 },
      { x: 0, y: 110, w: 100, h: 100 },
      { x: 110, y: 210, w: 100, h: 100 },
    ])
    expect(step(layout, 0, 'down')).toBe(2)
    expect(step(layout, 3, 'up')).toBe(1)
    expect(layoutColumns(list, { width: 90, columnWidth: 100, gap: 10 }).w[0]).toBe(90)
  })
})

describe('revealTop', () => {
  const list = Array.from({ length: 30 }, (_, i) => ({ id: String(i), ratio: 3 }))
  const layout = layoutRows(list, {
    width: 300,
    rowHeight: 100,
    gap: 0,
    groups: [{ key: 'a', start: 0 }],
  })

  test('null in view, else the nearest position with the heading clear', () => {
    expect(revealTop(layout, 0, { scrollTop: 0, height: 400 })).toBeNull()
    // Photo 5 spans 532..632.
    expect(revealTop(layout, 5, { scrollTop: 0, height: 400 })).toBe(232)
    expect(revealTop(layout, 5, { scrollTop: 900, height: 400 })).toBe(500)
    // Under the heading is not in view.
    expect(revealTop(layout, 5, { scrollTop: 520, height: 400 })).toBe(500)
  })

  test('a photo taller than the view shows its top, then rests', () => {
    expect(revealTop(layout, 5, { scrollTop: 0, height: 60 })).toBe(500)
    expect(revealTop(layout, 5, { scrollTop: 500, height: 60 })).toBeNull()
  })
})
