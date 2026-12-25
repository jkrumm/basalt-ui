/** The shipped palette data: the derived exports, held to what their JSDoc claims. */
import { describe, expect, test } from 'bun:test'
import { contrastRatio } from './hct'
import { ACCENT, STATUS, SURFACE } from './palette'

describe('the accent fill', () => {
  test('takes a white label', () => expect(ACCENT.onAccent.light).toBe('#ffffff'))
})

describe('STATUS.excellent is a fill, not a text color', () => {
  // Keeps the "fill-only" JSDoc and `basalt/status-fill-as-text` honest: if a retune ever lifts the
  // light `excellent` to AA this fails, and the guard's premise is up for review. Dark clears AA by
  // accident of the forest ramp; the guard is scheme-blind because the light side does not.
  test('light excellent misses 4.5:1 on the panel; good clears it on both sides', () => {
    expect(contrastRatio(STATUS.excellent.light, SURFACE.panel.light)).toBeLessThan(4.5)
    for (const side of ['light', 'dark'] as const) {
      expect(contrastRatio(STATUS.good[side], SURFACE.panel[side])).toBeGreaterThanOrEqual(4.5)
    }
  })
})
