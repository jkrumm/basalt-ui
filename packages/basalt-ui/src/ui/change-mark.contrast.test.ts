/**
 * Every state of a change mark clears 3:1 (WCAG 1.4.11) on the page and on a well, hovered or not, in
 * both schemes and every neutral.
 */
import { describe, expect, test } from 'bun:test'
import { deriveV3, DEFAULT_DERIVE_V3_CONFIG, mixHex } from '../tokens/derive'
import type { DeriveV3Config } from '../tokens/derive'
import { contrastRatio } from '../tokens/hct'
import { changeMarkVariants } from './change-mark'

const FLOOR = 3
const SHIPPED_PCT = 70
const NEUTRALS: readonly DeriveV3Config['neutral'][] = ['zinc', 'neutral', 'stone', 'slate']
const SURFACES = ['canvas', 'card', 'card-face', 'inset'] as const

describe('change marks on the page and in a well', () => {
  for (const [neutral, surfaces] of NEUTRALS.flatMap((n) => [
    [n, 'default'] as const,
    [n, 'bright'] as const,
  ])) {
    const { colors, mix } = deriveV3({ ...DEFAULT_DERIVE_V3_CONFIG, neutral, surfaces })
    for (const side of ['light', 'dark'] as const) {
      // A hovered station swaps its ground for the selected wash over the page.
      const hovered = (['canvas', 'card-face'] as const).map((surface) =>
        mixHex(colors[surface][side], colors.ink[side], mix.selected[side] / 100),
      )
      const grounds = [...SURFACES.map((surface) => colors[surface][side]), ...hovered]
      test(`${neutral} ${surfaces} ${side}`, () => {
        for (const over of grounds) {
          const inks = {
            shipped: mixHex(over, colors['ink-muted'][side], SHIPPED_PCT / 100),
            working: colors.ink[side],
            ready: colors.ink[side],
            blocked: colors['ink-muted'][side],
            stuck: colors.warn[side],
            asks: colors.brand[side],
          }
          for (const [state, ink] of Object.entries(inks)) {
            expect({ state, over, clears: contrastRatio(ink, over) >= FLOOR }).toEqual({
              state,
              over,
              clears: true,
            })
          }
        }
      })
    }
  }

  test('the shipped class spells the share the contrast is measured at', () => {
    expect(changeMarkVariants({ state: 'shipped' })).toContain(`bg-muted-foreground/${SHIPPED_PCT}`)
  })
})
