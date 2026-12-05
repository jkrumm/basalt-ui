/**
 * The small marks' two strengths over the two surfaces a mark sits on: a full mark clears 3:1 (WCAG
 * 1.4.11, a graphic that carries meaning) and a quiet one clears 2:1, the floor `dim-bar` holds, so
 * the common state still reads as marks. Both schemes, every neutral seed. A failure here is the one
 * case that earns a token, through the derive config.
 */
import { describe, expect, test } from 'bun:test'
import { deriveV3, DEFAULT_DERIVE_V3_CONFIG, mixHex } from '../tokens/derive'
import type { DeriveV3Config } from '../tokens/derive'
import { contrastRatio } from '../tokens/hct'
import { MARK_FULL, MARK_QUIET, MARK_QUIET_PCT, isQuietTone, markFill } from './mark-tone'
import type { Tone } from './ports'

const FULL_FLOOR = 3
const QUIET_FLOOR = 2
const NEUTRALS: readonly DeriveV3Config['neutral'][] = ['zinc', 'neutral', 'stone', 'slate']

/** Each tone's color token: the one its `bg-*` class paints. */
const TOKEN = {
  neutral: 'ink-muted',
  accent: 'brand',
  good: 'good',
  warn: 'warn',
  bad: 'bad',
  info: 'info',
} as const satisfies Record<Tone, string>

const TONES = Object.keys(TOKEN) as Tone[]

describe('mark tones on card, card face and inset', () => {
  for (const neutral of NEUTRALS) {
    const { colors } = deriveV3({ ...DEFAULT_DERIVE_V3_CONFIG, neutral })
    for (const side of ['light', 'dark'] as const) {
      for (const tone of TONES) {
        for (const surface of ['card', 'card-face', 'inset'] as const) {
          test(`${neutral} ${side} ${tone} on ${surface}`, () => {
            const over = colors[surface][side]
            const ink = colors[TOKEN[tone]][side]
            const full = contrastRatio(ink, over)
            const quiet = contrastRatio(mixHex(over, ink, MARK_QUIET_PCT / 100), over)
            expect(full).toBeGreaterThanOrEqual(FULL_FLOOR)
            expect(quiet).toBeGreaterThanOrEqual(QUIET_FLOOR)
            // the exception stands out of the common state
            expect(full / quiet).toBeGreaterThan(1.5)
          })
        }
      }
    }
  }

  test('the quiet classes spell the share the contrast is measured at', () => {
    for (const tone of TONES) expect(MARK_QUIET[tone]).toBe(`${MARK_FULL[tone]}/${MARK_QUIET_PCT}`)
  })

  test('neutral and the common tone are quiet, every other tone full', () => {
    expect(TONES.filter((tone) => isQuietTone(tone))).toEqual(['neutral', 'good'])
    expect(TONES.filter((tone) => isQuietTone(tone, 'neutral'))).toEqual(['neutral'])
    expect(markFill('bad')).toBe(MARK_FULL.bad)
    expect(markFill('good')).toBe(MARK_QUIET.good)
    expect(markFill('good', 'neutral')).toBe(MARK_FULL.good)
  })
})
