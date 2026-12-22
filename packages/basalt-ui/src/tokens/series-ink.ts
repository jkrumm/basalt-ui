/**
 * Series ink solver: the `--basalt-<group>-<key>-ink` that `tokens:css --extra` writes beside every series
 * color. A series color is a fill (3:1 is enough for a mark); its ink is the same hue walked along
 * the lightness axis (light darkens, dark lightens) to the first tone that clears WCAG AA as text.
 *
 * The app sheet does not know the neutral preset of the identity sheet beside it, so an ink clears
 * the text surfaces of all four presets, with their hover and selected mixes.
 */
import type { ColorPair } from './core'
import { DEFAULT_DERIVE_V3_CONFIG, deriveV3, statusBackgrounds } from './derive'
import type { NeutralV3 } from './derive'
import { contrastRatio, hexToHct } from './hct'
import { solveStatusV3, STATUS_TEXT_CONTRAST_MIN } from './status-text'

type Side = 'light' | 'dark'

const NEUTRALS: Record<NeutralV3, true> = { zinc: true, neutral: true, stone: true, slate: true }

const backgroundsOfSide = (side: Side): string[] =>
  (Object.keys(NEUTRALS) as NeutralV3[]).flatMap((neutral) => {
    const { colors } = deriveV3({ ...DEFAULT_DERIVE_V3_CONFIG, neutral })
    return statusBackgrounds({
      side,
      surfaces: {
        canvas: colors.canvas[side],
        inset: colors.inset[side],
        card: colors.card[side],
        'card-face': colors['card-face'][side],
        raised: colors.raised[side],
      },
      ink: colors.ink[side],
      tone: colors.ink[side],
    })
      .filter(({ surface }) => !surface.startsWith('tint-'))
      .map(({ hex }) => hex)
  })

let cached: Record<Side, readonly string[]> | undefined

/** Every background a series ink is read on, per scheme; derived once, on the first call. */
export function seriesInkBackgrounds(): Record<Side, readonly string[]> {
  cached ??= { light: backgroundsOfSide('light'), dark: backgroundsOfSide('dark') }
  return cached
}

/** `#rgb`, `#rgba` and `#rrggbbaa` as `#rrggbb`: an ink is opaque, so an alpha is dropped. */
function opaqueHex(hex: string): string {
  const digits = hex.slice(1)
  const full = digits.length <= 4 ? [...digits].map((d) => d + d).join('') : digits
  return `#${full.slice(0, 6).toLowerCase()}`
}

/** The ink of one series color: the color itself where it already clears every text surface. */
export function seriesInkPair(pair: ColorPair): ColorPair {
  const solve = (side: Side): string => {
    const hex = opaqueHex(pair[side])
    const backgrounds = seriesInkBackgrounds()[side]
    if (backgrounds.every((bg) => contrastRatio(hex, bg) >= STATUS_TEXT_CONTRAST_MIN)) return hex
    const { hue, chroma, tone } = hexToHct(hex)
    return solveStatusV3({
      label: hex,
      side,
      hue,
      stop: { tone, chroma },
      backgroundsOf: () => backgrounds,
    })
  }
  return { light: solve('light'), dark: solve('dark') }
}
