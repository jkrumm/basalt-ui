/**
 * S5: the engine scales replace `d3-scale` in core. Core writes the two the engine lacks: `quantize`
 * (Heatmap's fill buckets) and `scaleLog`, held to d3's answers.
 */
import { describe, expect, test } from 'bun:test'
import { scaleLog as d3ScaleLog } from 'd3-scale'
import { quantize, scaleLog, xScaleFor, yScaleFor } from './scales'
import type { LogScale } from './scales'

describe('quantize', () => {
  const q = quantize([0, 10], ['a', 'b', 'c', 'd', 'e'] as const)

  test('splits the domain into equal buckets, one per range value', () => {
    expect(q(0)).toBe('a')
    expect(q(1.99)).toBe('a')
    expect(q(2)).toBe('b')
    expect(q(5)).toBe('c')
    expect(q(9.99)).toBe('e')
    expect(q(10)).toBe('e')
  })

  test('clamps outside the domain', () => {
    expect(q(-5)).toBe('a')
    expect(q(50)).toBe('e')
    expect(q(Infinity)).toBe('e')
    expect(q(-Infinity)).toBe('a')
  })

  test('a flat domain maps every value to the first bucket', () => {
    expect(quantize([3, 3], ['x', 'y'] as const)(3)).toBe('x')
  })
})

/** Decades, parts of a decade, one short stretch, the far ends and a fractional pair. */
const DOMAINS: readonly (readonly [number, number])[] = [
  [1, 10],
  [1, 1000],
  [0.001, 1],
  [0.00003, 0.7],
  [3, 7],
  [98, 104],
  [0.95, 1.05],
  [20, 45_000],
  [1.7, 230.4],
  [1e-9, 1e9],
  [1, 1e15],
  [5, 5],
]
const turn = ([a, b]: readonly [number, number]): [number, number] => [b, a]

/** Equal to the last few bits: the two add the same terms in a different order. */
function near(actual: number | undefined, expected: number | undefined): void {
  if (actual === undefined || expected === undefined) return expect(actual).toBe(expected)
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(Math.max(Math.abs(expected), 1) * 1e-11)
}

/** One of our scales against d3's for the same domain, on both directions of a pixel range. */
function sameAsD3(ours: LogScale, domain: readonly [number, number]): void {
  expect(ours.domain()).toEqual([...domain])
  for (const range of [
    [0, 640],
    [320, 0],
  ] as const) {
    const mine = ours.copy().range(range)
    const d3 = d3ScaleLog().domain(domain).range(range)
    expect(mine.range()).toEqual([...range])
    for (const count of [0, 1, 2, 3, 5, 8, 10, 20]) {
      const [got, want] = [mine.ticks(count), d3.ticks(count)]
      expect({ domain, count, n: got.length }).toEqual({ domain, count, n: want.length })
      got.forEach((tick, i) => near(tick / (want[i] as number), 1))
    }
    for (const value of [...domain, Math.sqrt(domain[0] * domain[1]), domain[0] * 3, domain[1] / 7])
      near(mine(value), d3(value))
    for (const px of [-40, 0, 1, 160, 333.3, 640]) near(mine.invert(px) / d3.invert(px), 1)
  }
}

describe('scaleLog', () => {
  const grid = [...DOMAINS, ...DOMAINS.map(turn)]

  test('answers as d3 does over a grid of domains', () => {
    for (const domain of grid) sameAsD3(scaleLog(domain), domain)
  })

  test('is the y scale of a log axis, either way round', () => {
    for (const domain of grid) sameAsD3(yScaleFor({ scale: 'log' }, domain) as LogScale, domain)
  })

  test('is the x scale of a log axis, ascending and turned by a descending xDomain', () => {
    for (const domain of grid) {
      if (domain[0] === domain[1]) continue
      const model = xScaleFor([...domain], false, domain, true, undefined, true)
      expect(model.reversed === true).toBe(domain[0] > domain[1])
      sameAsD3(model.scale as unknown as LogScale, domain)
    }
  })

  test('a missing value has no position', () => {
    for (const value of [null, undefined, Number.NaN]) expect(scaleLog()(value)).toBeUndefined()
  })

  test('a copy keeps its own domain and range', () => {
    const base = scaleLog([1, 100], [0, 50])
    base.copy().domain([2, 20]).range([9, 0])
    expect(base.domain()).toEqual([1, 100])
    expect(base.range()).toEqual([0, 50])
  })
})
