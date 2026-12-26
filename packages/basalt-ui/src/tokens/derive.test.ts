/**
 * `derive.ts`'s laws on the 2.x palette: the accent fill, the ink ramp, the status solids and the
 * hover step. See the law comment above `FILL_LUMINANCE` in `derive.ts`.
 */
import { describe, expect, test } from 'bun:test'
import { contrastRatio, hexToHct } from './hct'
import { DEFAULT_DERIVE_CONFIG, deriveTokens } from './derive'
import type { DerivedPalette, SurfaceKey } from './derive'
import {
  STATUS_HUE,
  STATUS_TEXT_CONTRAST_MIN,
  STATUS_TEXT_SURFACES,
  statusHexAtStep,
} from './status-text'

describe('the accent fill', () => {
  test('the default config pins the accentFill hex', () => {
    expect(deriveTokens(DEFAULT_DERIVE_CONFIG).accentFill.light).toBe('#4374a6')
  })
})

describe('the ink ramp clears WCAG AA on every text surface', () => {
  const data = deriveTokens(DEFAULT_DERIVE_CONFIG)
  const TEXT_SURFACES = ['bg', 'panel', 'panelHover', 'elevated', 'subtle', 'field'] as const

  for (const side of ['light', 'dark'] as const) {
    for (const key of ['ink', 'ink2', 'muted', 'faint'] as const) {
      test(`${side} ${key} ≥ 4.5:1`, () => {
        for (const surface of TEXT_SURFACES) {
          expect(
            contrastRatio(data.ink[key][side], data.surface[surface][side]),
          ).toBeGreaterThanOrEqual(4.5)
        }
      })
    }
  }
})

describe('the status solids clear WCAG AA as text on every text surface', () => {
  const data = deriveTokens(DEFAULT_DERIVE_CONFIG)
  const TEXT_SURFACES = ['bg', 'panel', 'panelHover', 'elevated', 'subtle', 'field'] as const

  // `DeltaBadge` paints `var(--basalt-status-good|bad)` as text and a toned `breakdown` row paints
  // `warn`; a fill-less delta has no tint to lean on, so the solid itself carries the ratio.
  for (const side of ['light', 'dark'] as const) {
    for (const key of ['good', 'warn', 'bad'] as const) {
      test(`${side} ${key} ≥ 4.5:1`, () => {
        for (const surface of TEXT_SURFACES) {
          expect(
            contrastRatio(data.status[key][side], data.surface[surface][side]),
          ).toBeGreaterThanOrEqual(4.5)
        }
      })
    }
  }
})

describe('the status solids are derived per surface (Wave 34)', () => {
  const NEUTRALS = ['zinc', 'neutral', 'stone', 'slate'] as const
  // 8-bit hex quantization near black plus the gamut edge: the measured worst case is 3.84°.
  const HUE_TOLERANCE = 5
  const STATUS_KEYS = Object.keys(STATUS_HUE) as (keyof typeof STATUS_HUE)[]
  const TEXT_SURFACES = (Object.keys(STATUS_TEXT_SURFACES) as SurfaceKey[]).filter(
    (key) => STATUS_TEXT_SURFACES[key],
  )
  const clears = (hex: string, derived: DerivedPalette, side: 'light' | 'dark'): boolean =>
    TEXT_SURFACES.every(
      (surface) => contrastRatio(hex, derived.surface[surface][side]) >= STATUS_TEXT_CONTRAST_MIN,
    )

  // Wave 37 moved three: the row surfaces joined the solve (good light #327a4d, warn light #966200,
  // bad dark #f97d74 before). `MIGRATING.md` § Unreleased lists them.
  test('the default config pins every status hex', () => {
    expect(deriveTokens(DEFAULT_DERIVE_CONFIG).status).toEqual({
      good: { light: '#2c7549', dark: '#52c07c' },
      warn: { light: '#8f5c00', dark: '#e6a53d' },
      bad: { light: '#b43f3d', dark: '#fe8178' },
    })
  })

  test('every neutral clears the floor, keeps its hue, and moves no further than needed', () => {
    for (const neutral of NEUTRALS) {
      const derived = deriveTokens({ ...DEFAULT_DERIVE_CONFIG, neutral })
      for (const key of STATUS_KEYS) {
        for (const side of ['light', 'dark'] as const) {
          const hex = derived.status[key][side]
          expect(clears(hex, derived, side)).toBe(true)
          const delta = Math.abs(hexToHct(hex).hue - STATUS_HUE[key])
          expect(Math.min(delta, 360 - delta)).toBeLessThan(HUE_TOLERANCE)
          // Minimality: one step back toward the calibrated stop fails the floor.
          let step = 0
          while (statusHexAtStep(key, side, step) !== hex) step++
          if (step > 0) {
            expect(clears(statusHexAtStep(key, side, step - 1), derived, side)).toBe(false)
          }
        }
      }
    }
  })

  test('vibrancy extremes do not move the status solids', () => {
    const base = deriveTokens(DEFAULT_DERIVE_CONFIG).status
    for (const vibrancy of [-5, 5]) {
      expect(deriveTokens({ ...DEFAULT_DERIVE_CONFIG, vibrancy }).status).toEqual(base)
    }
  })
})

describe('the filled accent hover step', () => {
  /** A step that reads at button size: the old 4.8 was indistinguishable from rest (Wave 45-46). */
  const MIN_HOVER_STEP_TONE = 8
  const LABEL_CONTRAST_MIN = 4.5

  test(`hover is at least ${MIN_HOVER_STEP_TONE} tone darker and keeps the white label at 4.5:1`, () => {
    const { accentFill, accentFillHover } = deriveTokens(DEFAULT_DERIVE_CONFIG)
    for (const side of ['light', 'dark'] as const) {
      const step = hexToHct(accentFill[side]).tone - hexToHct(accentFillHover[side]).tone
      expect(step).toBeGreaterThanOrEqual(MIN_HOVER_STEP_TONE)
      expect(contrastRatio('#ffffff', accentFill[side])).toBeGreaterThanOrEqual(LABEL_CONTRAST_MIN)
      expect(contrastRatio('#ffffff', accentFillHover[side])).toBeGreaterThanOrEqual(
        LABEL_CONTRAST_MIN,
      )
    }
  })

  test('the step is pinned: 10 tone at the default seed (old 4.8)', () => {
    const { accentFill, accentFillHover } = deriveTokens(DEFAULT_DERIVE_CONFIG)
    const step = hexToHct(accentFill.light).tone - hexToHct(accentFillHover.light).tone
    expect(step).toBeGreaterThan(9.5)
    expect(step).toBeLessThan(10.5)
  })

  // A spread of hues: the label floor is the band's law, the hover only ever darkens, so it holds.
  const SEEDS = ['#0077bd', '#c2410c', '#16a34a', '#7c3aed', '#db2777', '#ca8a04']
  for (const accent of SEEDS) {
    test(`seed ${accent}: the hover fill keeps the white label at 4.5:1 in both schemes`, () => {
      const { accentFill, accentFillHover } = deriveTokens({ ...DEFAULT_DERIVE_CONFIG, accent })
      for (const side of ['light', 'dark'] as const) {
        expect(contrastRatio('#ffffff', accentFill[side])).toBeGreaterThanOrEqual(
          LABEL_CONTRAST_MIN,
        )
        expect(contrastRatio('#ffffff', accentFillHover[side])).toBeGreaterThanOrEqual(
          LABEL_CONTRAST_MIN,
        )
      }
    })
  }
})

describe('deriveTokens rejects a malformed accent seed', () => {
  for (const accent of ['red', '#12', '#zzzzzz']) {
    test(`${accent} throws`, () => {
      expect(() => deriveTokens({ ...DEFAULT_DERIVE_CONFIG, accent })).toThrow()
    })
  }
})
