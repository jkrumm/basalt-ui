/** A series entry's `{ hue, light?, dark? }` resolves as `p()` picks from `BP`. */
import { describe, expect, test } from 'bun:test'
import { BP, p } from './palette'
import { RAMPS, rampPair } from './ramps'
import type { RampHue } from './ramps'

describe('ramps', () => {
  test('rampPair defaults to p()`s light 2 / dark 3 and takes explicit steps', () => {
    for (const hue of Object.keys(RAMPS) as RampHue[]) {
      expect(rampPair(hue)).toEqual(p(BP[hue as keyof typeof BP] as readonly string[]))
    }
    expect(rampPair('blue', { light: 3, dark: 4 })).toEqual(p(BP.blue, 3, 4))
  })

  test('every family has five steps', () => {
    for (const ramp of Object.values(RAMPS)) expect(ramp).toHaveLength(5)
  })
})
