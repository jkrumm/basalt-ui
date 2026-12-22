import { describe, expect, it } from 'bun:test'

import { chartVars } from './chart-vars'
import type { ColorPair } from './core'
import { DEFAULT_DERIVE_V3_CONFIG, deriveV3, VIBRANCY_RANGE_V3 } from './derive'
import type { ColorNameV3, NeutralV3 } from './derive'
import { contrastRatio, hexToHct } from './hct'
import { RAMPS, rampPair } from './ramps'
import type { RampHue, RampStep } from './ramps'
import { seriesInkBackgrounds, seriesInkPair } from './series-ink'

const SIDES = ['light', 'dark'] as const
const STEPS: readonly RampStep[] = [0, 1, 2, 3, 4]
const NEUTRALS: readonly NeutralV3[] = ['zinc', 'neutral', 'stone', 'slate']
const SURFACES: readonly ColorNameV3[] = ['canvas', 'inset', 'card', 'card-face', 'raised']

/** Every hue the package ships as a series color: each ramp at each step, and `chart-1` to `chart-5`. */
const SHIPPED: readonly (readonly [string, ColorPair])[] = [
  ...(Object.keys(RAMPS) as RampHue[]).flatMap((hue) =>
    STEPS.map((step) => [`${hue}-${step}`, rampPair(hue, { light: step, dark: step })] as const),
  ),
  ...Object.entries(chartVars(deriveV3())).filter(([name]) => name.startsWith('chart-')),
]

describe('seriesInkPair', () => {
  it.each(SHIPPED)('%s clears 4.5:1 on every text surface in both schemes', (_name, pair) => {
    const ink = seriesInkPair(pair)
    for (const side of SIDES)
      for (const bg of seriesInkBackgrounds()[side])
        expect(contrastRatio(ink[side], bg), `${side} on ${bg}`).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps a color that already clears, and drops an alpha', () => {
    const clears = { light: '#262626', dark: '#ececec' }
    expect(seriesInkPair(clears)).toEqual(clears)
    expect(seriesInkPair({ light: '#222', dark: '#eeeeee80' })).toEqual({
      light: '#222222',
      dark: '#eeeeee',
    })
  })

  it('darkens in light, lightens in dark and keeps the hue', () => {
    const pair = { light: '#ca6e00', dark: '#8a4b00' }
    const ink = seriesInkPair(pair)
    expect(hexToHct(ink.light).tone).toBeLessThan(hexToHct(pair.light).tone)
    expect(hexToHct(ink.dark).tone).toBeGreaterThan(hexToHct(pair.dark).tone)
    for (const side of SIDES)
      expect(Math.abs(hexToHct(ink[side]).hue - hexToHct(pair[side]).hue)).toBeLessThan(8)
  })

  it('holds on the surfaces of every neutral preset, accent and vibrancy', () => {
    const inks = SHIPPED.map(([, pair]) => seriesInkPair(pair))
    for (const neutral of NEUTRALS)
      for (const accent of [DEFAULT_DERIVE_V3_CONFIG.accent, '#c2410c'])
        for (const vibrancy of [VIBRANCY_RANGE_V3.min, VIBRANCY_RANGE_V3.max]) {
          const { colors } = deriveV3({ ...DEFAULT_DERIVE_V3_CONFIG, neutral, accent, vibrancy })
          for (const side of SIDES) {
            const worst = Math.min(
              ...inks.flatMap((ink) =>
                SURFACES.map((s) => contrastRatio(ink[side], colors[s][side])),
              ),
            )
            expect(worst, `${neutral} ${accent} ${vibrancy} ${side}`).toBeGreaterThanOrEqual(4.5)
          }
        }
  })
})
