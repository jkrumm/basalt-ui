/**
 * The type a diagram sets, and how wide its text runs. A README is read in the reader's own font, so the
 * fit is measured in the widest face of the stack: Arial and Helvetica share these advance widths (one
 * thousandth of an em, printable ASCII from space to tilde). Bold stands for every weight from 600 up.
 * Nothing renders here: the numbers are the metric, and a character outside ASCII counts as a full em.
 */

export const DIAGRAM_TYPE = {
  label: { size: 15, weight: 650 },
  sub: { size: 12.5, weight: 400 },
} as const

export type DiagramType = { size: number; weight: number }

/** Space to tilde, Helvetica regular. */
const REGULAR = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
  556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
  611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
  667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
  222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]

/** Space to tilde, Helvetica bold. */
const BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
  556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667,
  611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
  667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556,
  278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
]

/** Printable ASCII is 32 to 126: one entry per character, so the table has 95. */
const FIRST = 32
const LAST = 126
const EM_FALLBACK = 1000

/** The width of `text` in CSS pixels at `type`. */
export function textWidth(text: string, type: DiagramType): number {
  const table = type.weight >= 600 ? BOLD : REGULAR
  let thousandths = 0
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    const width = code >= FIRST && code <= LAST ? table[code - FIRST] : undefined
    thousandths += width ?? EM_FALLBACK
  }
  return (thousandths / 1000) * type.size
}

/** A line of text on the canvas: its left, right, top and bottom. */
export type TextBox = { x0: number; x1: number; y0: number; y1: number }

/**
 * The box a line of text covers: centred on `x` or starting at it, with the baseline at `baseline`. The
 * cap height sits above the baseline and the descent below it.
 */
export function textBox(
  text: string,
  type: DiagramType,
  anchor: 'start' | 'middle',
  x: number,
  baseline: number,
): TextBox {
  const width = textWidth(text, type)
  const x0 = anchor === 'middle' ? x - width / 2 : x
  return { x0, x1: x0 + width, y0: baseline - 0.72 * type.size, y1: baseline + 0.22 * type.size }
}
