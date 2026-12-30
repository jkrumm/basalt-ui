import { describe, expect, test } from 'bun:test'

import { ACCENTS } from './accents'
import { DEFAULT_DERIVE_V3_CONFIG, deriveV3, VIBRANCY_RANGE_V3 } from './derive'
import type { ColorNameV3, DeriveV3Config } from './derive'
import { checkGates } from './gates'
import { contrastRatio } from './hct'

const NEUTRALS = ['zinc', 'neutral', 'stone', 'slate'] as const
/** Frame, page, well, raised card. */
const GROUNDS: readonly ColorNameV3[] = ['canvas', 'card', 'inset', 'raised']
const derive = (surfaces: 'bright' | 'deep', config: Partial<DeriveV3Config> = {}) =>
  deriveV3({ ...DEFAULT_DERIVE_V3_CONFIG, ...config, surfaces })

describe('deep surfaces', () => {
  test('are the named values in zinc dark', () => {
    const { colors, mix } = derive('deep')
    const dark = (name: ColorNameV3) => colors[name].dark
    expect(GROUNDS.map(dark)).toEqual(['#0f0f11', '#17171a', '#1f1f23', '#232327'])
    expect(dark('card-face')).toBe('#17171a')
    expect(dark('field')).toBe('#1f1f23')
    expect((['ink', 'ink-muted', 'ink-faint'] as const).map(dark)).toEqual([
      '#ededf0',
      '#b4b4ba',
      '#8f8f96',
    ])
    expect(mix.hairline.dark).toBe(10)
  })

  test('are bright in light', () => {
    for (const neutral of NEUTRALS) {
      const [deep, bright] = [derive('deep', { neutral }), derive('bright', { neutral })]
      for (const [name, pair] of Object.entries(bright.colors))
        expect(deep.colors[name as ColorNameV3].light).toBe(pair.light)
      expect(deep.mix.hairline.light).toBe(bright.mix.hairline.light)
    }
  })

  test.each(NEUTRALS)('keep four dark steps and readable text and lines in %s', (neutral) => {
    const { colors } = derive('deep', { neutral })
    for (let step = 1; step < GROUNDS.length; step++)
      expect(
        contrastRatio(colors[GROUNDS[step]!].dark, colors[GROUNDS[step - 1]!].dark),
      ).toBeGreaterThanOrEqual(1.04)
    for (const ground of GROUNDS) {
      expect(contrastRatio(colors['ink-muted'].dark, colors[ground].dark)).toBeGreaterThanOrEqual(
        4.5,
      )
      for (const line of ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5'] as const)
        expect(contrastRatio(colors[line].dark, colors[ground].dark)).toBeGreaterThanOrEqual(3)
    }
  })

  test('pass every gate', () => {
    for (const accent of Object.values(ACCENTS))
      for (const neutral of NEUTRALS)
        for (let vibrancy = VIBRANCY_RANGE_V3.min; vibrancy <= VIBRANCY_RANGE_V3.max; vibrancy++)
          for (const contrast of ['standard', 'more'] as const)
            expect(
              checkGates(derive('deep', { accent, neutral, vibrancy, contrast })).map(
                (f) => f.message,
              ),
            ).toEqual([])
  }, 60_000)
})
