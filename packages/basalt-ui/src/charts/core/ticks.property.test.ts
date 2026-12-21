/**
 * Property tests for the tick selection: invariants that hold for any date set, beside the hand-picked
 * examples in ticks.test.ts (ledger row 109).
 */
import { describe, expect, test } from 'bun:test'
import * as fc from 'fast-check'
import { bucketTicks, strideEvery } from './ticks'

const BASE = Date.UTC(2026, 0, 1)
const MIN = 60_000
const runs = { numRuns: 200 }

/** Buckets as whole minutes after BASE, spread over two weeks (a mix of spacings, duplicates included). */
const minuteSet = fc.array(fc.integer({ min: 0, max: 60 * 24 * 14 }), { maxLength: 300 })
const count = fc.integer({ min: 1, max: 20 })
const toDates = (minutes: readonly number[]): Date[] => minutes.map((m) => new Date(BASE + m * MIN))
const millis = (dates: readonly Date[]): number[] => dates.map((d) => d.getTime())

describe('strideEvery properties', () => {
  test('keeps the first value, then every stride-th, within the count', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 400 }), fc.integer({ min: -2, max: 60 }), (n, c) => {
        const kept = strideEvery(
          Array.from({ length: n }, (_, i) => i),
          c,
        )
        if (n === 0) return expect(kept).toEqual([])
        expect(kept[0]).toBe(0)
        expect(kept.length).toBeLessThanOrEqual(Math.max(1, c))
        if (kept.length > 1) {
          const stride = (kept[1] as number) - (kept[0] as number)
          kept.forEach((v, i) => expect(v).toBe(i * stride))
          // The stride is the smallest one that fits: one step finer would overshoot the count.
          expect(Math.ceil(n / (stride - 1))).toBeGreaterThan(Math.max(1, c))
        }
      }),
      runs,
    )
  })
})

describe('bucketTicks properties', () => {
  test('every tick is an input bucket, strictly ascending and distinct', () => {
    fc.assert(
      fc.property(minuteSet, count, (minutes, c) => {
        const ticks = millis(bucketTicks(toDates(minutes), c))
        const buckets = new Set(minutes.map((m) => BASE + m * MIN))
        expect(ticks.every((t) => buckets.has(t))).toBe(true)
        for (let i = 1; i < ticks.length; i++)
          expect(ticks[i]).toBeGreaterThan(ticks[i - 1] as number)
      }),
      runs,
    )
  })

  test('any bucket set gives at least one tick; an empty one gives none', () => {
    fc.assert(
      fc.property(minuteSet, count, (minutes, c) => {
        const ticks = bucketTicks(toDates(minutes), c)
        expect(ticks.length > 0).toBe(minutes.length > 0)
      }),
      runs,
    )
  })

  test('input order does not change the ticks', () => {
    fc.assert(
      fc.property(
        minuteSet.chain((minutes) =>
          fc.tuple(
            fc.constant(minutes),
            fc.shuffledSubarray(minutes, { minLength: minutes.length, maxLength: minutes.length }),
          ),
        ),
        count,
        ([sorted, shuffled], c) => {
          expect(millis(bucketTicks(toDates(shuffled), c))).toEqual(
            millis(bucketTicks(toDates(sorted), c)),
          )
        },
      ),
      runs,
    )
  })

  test('duplicated buckets do not change the ticks', () => {
    fc.assert(
      fc.property(minuteSet, count, (minutes, c) => {
        expect(millis(bucketTicks(toDates([...minutes, ...minutes]), c))).toEqual(
          millis(bucketTicks(toDates(minutes), c)),
        )
      }),
      runs,
    )
  })

  test('non-finite dates are dropped: they change nothing', () => {
    fc.assert(
      fc.property(minuteSet, count, (minutes, c) => {
        const dirty = [new Date(Number.NaN), ...toDates(minutes), new Date(Number.NaN)]
        expect(millis(bucketTicks(dirty, c))).toEqual(millis(bucketTicks(toDates(minutes), c)))
      }),
      runs,
    )
  })

  test('a regular one-minute grid gives evenly spaced ticks', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 40, max: 300 }),
        fc.integer({ min: 0, max: 1440 }),
        fc.integer({ min: 1, max: 4 }),
        (n, offset, c) => {
          const grid = Array.from({ length: n }, (_, i) => offset + i)
          const ticks = millis(bucketTicks(toDates(grid), c))
          const gaps = new Set(ticks.slice(1).map((t, i) => t - (ticks[i] as number)))
          expect(gaps.size).toBeLessThanOrEqual(1)
          // Snapping thins a dense grid; a bucketTicks that labels every bucket returns all n.
          expect(ticks.length).toBeLessThanOrEqual(n / 2)
        },
      ),
      runs,
    )
  })
})
