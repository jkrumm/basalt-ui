/**
 * Text width from the checked-in advance table (`chart-labels-widths.gen.ts`): no canvas and no DOM,
 * so a server render measures what the browser does. Its own module so the engine host
 * (`text-measure.ts`) carries the table and nothing of `chartLabels`.
 */
import { GLYPHS, WIDTHS } from './chart-labels-widths.gen'

export type TableWeight = keyof typeof WIDTHS

const INDEX = new Map<string, number>([...GLYPHS].map((ch, i) => [ch, i]))

/**
 * East Asian full-width glyphs (Han, kana, Hangul, their punctuation and the full-width forms): every
 * CJK face draws them one em wide, so they are not the table's Latin mean, which lets ticks touch.
 */
const FULL_WIDTH =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff01-\uff60\uffe0-\uffe6]/u

/**
 * The advance width in px of `text` at `size` px; a glyph the table lacks counts as one em when it is
 * full-width, else as the table's mean.
 */
export function measure(text: string, size: number, weight: TableWeight): number {
  const table = WIDTHS[weight]
  let em = 0
  for (const ch of text) {
    const i = INDEX.get(ch)
    if (i !== undefined) em += table.advances[i] ?? table.mean
    else em += FULL_WIDTH.test(ch) ? 1 : table.mean
  }
  return em * size
}
