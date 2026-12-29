import { describe, expect, test } from 'bun:test'

import { ACCENTS } from './accents'
import { COLOR_NAMES_V3, DEFAULT_DERIVE_V3_CONFIG, deriveV3, VIBRANCY_RANGE_V3 } from './derive'
import type { ColorNameV3, DeriveV3Config } from './derive'
import { checkGates } from './gates'
import { contrastRatio } from './hct'

const SURFACE_ROLES: readonly ColorNameV3[] = [
  'canvas',
  'inset',
  'field',
  'card',
  'card-face',
  'raised',
  'segment',
]
const bright = (config: Partial<DeriveV3Config> = {}) =>
  deriveV3({ ...DEFAULT_DERIVE_V3_CONFIG, ...config, surfaces: 'bright' })

describe('bright surfaces', () => {
  test('are the named values in zinc', () => {
    const { colors } = bright()
    expect(colors.card).toEqual({ light: '#fcfcff', dark: '#323235' })
    expect(colors.inset).toEqual({ light: '#f1f1f5', dark: '#28282b' })
    expect(colors.raised.light).toBe('#ffffff')
    expect(colors.field.light).toBe('#ffffff')
  })

  test.each(['zinc', 'neutral', 'stone', 'slate'] as const)(
    'keep frame, page and well apart in %s',
    (neutral) => {
      const { colors } = bright({ neutral })
      for (const scheme of ['light', 'dark'] as const) {
        expect(contrastRatio(colors.card[scheme], colors.canvas[scheme])).toBeGreaterThanOrEqual(
          1.12,
        )
        expect(contrastRatio(colors.inset[scheme], colors.card[scheme])).toBeGreaterThanOrEqual(1.1)
      }
    },
  )

  test('pass every gate and move no color but the surfaces', () => {
    for (const accent of Object.values(ACCENTS))
      for (const neutral of ['zinc', 'neutral', 'stone', 'slate'] as const)
        for (let vibrancy = VIBRANCY_RANGE_V3.min; vibrancy <= VIBRANCY_RANGE_V3.max; vibrancy++)
          for (const contrast of ['standard', 'more'] as const) {
            const config = { ...DEFAULT_DERIVE_V3_CONFIG, accent, neutral, vibrancy, contrast }
            const plain = deriveV3(config)
            const derived = bright(config)
            expect(checkGates(derived).map((f) => f.message)).toEqual([])
            for (const name of COLOR_NAMES_V3.filter((n) => !SURFACE_ROLES.includes(n)))
              expect(derived.colors[name]).toEqual(plain.colors[name])
          }
  }, 60_000)
})
