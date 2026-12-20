/**
 * The horizon recipe: a value of 2.5 steps folds into 1, 1 and 0.5 steps over the three bands, and
 * a value below zero draws as zero.
 */
import { describe, expect, test } from 'bun:test'
import { fold, horizon } from './horizon'
import type { Sample } from './horizon'

const STEP = 20
const color = { light: 'black', dark: 'white' }
const sample = (value: number): Sample => ({ at: new Date(0), value })

describe('horizon recipe', () => {
  test('three series read a value of 2.5 steps back as 1, 1 and 0.5 steps', () => {
    const series = horizon(color, STEP)
    expect(series).toHaveLength(3)
    const read = series.map((s) => (s.mark === 'custom' ? s.y(sample(2.5 * STEP)) : undefined))
    expect(read).toEqual([STEP, STEP, 0.5 * STEP])
  })

  test('a value below zero draws as zero in every band', () => {
    expect([0, 1, 2].map((band) => fold(-5, band, STEP))).toEqual([0, 0, 0])
  })

  test('the first band tooltip names the true value, the others stay out of it', () => {
    const [first, second, third] = horizon(color, STEP)
    expect(first?.format?.(STEP, sample(2.5 * STEP))).toBe(String(2.5 * STEP))
    expect(second?.tooltip).toBe(false)
    expect(third?.tooltip).toBe(false)
  })
})
