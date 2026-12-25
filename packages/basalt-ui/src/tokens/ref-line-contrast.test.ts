/**
 * Reference lines (`--basalt-{good,bad,warn}-ref`) are the status solid at `REF_LINE_ALPHA`% over the
 * page. A dashed 1 px line has no label to lean on, so its composite must stay visible against
 * the surface it crosses in BOTH schemes. The old 20–30%
 * left light-scheme `warn` at 1.25:1.
 */
import { describe, expect, test } from 'bun:test'
import { REF_LINE_ALPHA, buildPaletteCss } from './core'
import { contrastRatio } from './hct'
import { PALETTE_DATA } from './palette'

const REF_CONTRAST_MIN = 2
const channels = (hex: string): number[] =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))

/** `c = a·fg + (1−a)·bg` per channel — what `color-mix(in srgb, fg a%, transparent)` paints. */
function composite(fg: string, bg: string, alpha: number): string {
  const base = channels(bg)
  const mixed = channels(fg).map((c, i) =>
    Math.round(alpha * c + (1 - alpha) * (base[i] as number)),
  )
  return `#${mixed.map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

describe('reference lines stay visible in both schemes', () => {
  test('the shipped defaults clear 2:1', () => {
    for (const kind of ['good', 'bad', 'warn'] as const) {
      for (const side of ['light', 'dark'] as const) {
        for (const stop of ['bg', 'panel'] as const) {
          const surface = PALETTE_DATA.SURFACE[stop][side]
          const line = composite(PALETTE_DATA.SEMANTIC[kind][side], surface, REF_LINE_ALPHA / 100)
          expect(contrastRatio(line, surface)).toBeGreaterThanOrEqual(REF_CONTRAST_MIN)
        }
      }
    }
  })
})

describe('reference lines are not louder than what they annotate', () => {
  test('in the dark scheme a ref line is fainter than its solid and than the primary line', () => {
    const data = PALETTE_DATA
    const panel = data.SURFACE.panel.dark
    const primary = contrastRatio(data.NEUTRAL.line.dark, panel)
    for (const kind of ['good', 'bad', 'warn'] as const) {
      const solid = data.SEMANTIC[kind].dark
      const line = contrastRatio(composite(solid, panel, REF_LINE_ALPHA / 100), panel)
      expect(line).toBeLessThan(contrastRatio(solid, panel))
      expect(line).toBeLessThan(primary)
    }
  })
})

describe('the palette CSS', () => {
  test('the ref tokens are the only declarations that carry the ref alpha', () => {
    const css = buildPaletteCss()
    const refs = css.split('\n').filter((line) => /--basalt-[a-z]+-ref:/.test(line))
    expect(refs.map((line) => line.trim())).toEqual(
      (['good', 'bad', 'warn'] as const).map(
        (k) =>
          `--basalt-${k}-ref: color-mix(in srgb, var(--basalt-${k}-solid) ${REF_LINE_ALPHA}%, transparent);`,
      ),
    )
    expect(css.split(`${REF_LINE_ALPHA}%, transparent`).length - 1).toBe(refs.length)
  })
})
