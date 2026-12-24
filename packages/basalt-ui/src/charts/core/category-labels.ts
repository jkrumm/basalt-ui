/**
 * How a category axis keeps its names whole when they do not fit side by side: two lines at a space or a
 * soft hyphen, else two alternating rows. Pure: the axis guide measures and places, this decides.
 */

const SOFT_HYPHEN = '\u00ad'

/** One label as placed on the axis, px from the plot's left edge. */
export type LabelSpan = { left: number; width: number }

/** The name as printed on one line: its soft hyphens say where it may break, they are not text. */
export const wholeName = (name: string): string => name.replaceAll(SOFT_HYPHEN, '')

/** The two lines of `name` whose wider one is narrowest, or `null` where it has no space or soft hyphen. */
export function twoLines(
  name: string,
  widthOf: (text: string) => number,
): readonly [string, string] | null {
  let best: readonly [string, string] | null = null
  let room = Number.POSITIVE_INFINITY
  for (const { index, 0: at } of name.matchAll(/[ \u00ad]/g)) {
    const head = wholeName(name.slice(0, index)).trimEnd()
    const tail = wholeName(name.slice(index + 1)).trimStart()
    if (head === '' || tail === '') continue
    const first = at === SOFT_HYPHEN ? `${head}-` : head
    const width = Math.max(widthOf(first), widthOf(tail))
    if (width < room) [best, room] = [[first, tail], width]
  }
  return best
}

/** Whether no two labels of a row come closer than `gap`, the labels dealt out over `rows` rows in turn. */
export function rowsFit(spans: readonly LabelSpan[], rows: 1 | 2, gap: number): boolean {
  return spans.every((span, i) => {
    const before = spans[i - rows]
    return before === undefined || span.left >= before.left + before.width + gap
  })
}
