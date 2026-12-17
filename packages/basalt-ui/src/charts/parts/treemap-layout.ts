/**
 * The pure half of `Treemap`: the hierarchy the engine tiles, the tiler that reserves a group
 * header, and the label ladder of a tile. No React, no engine import beyond a type.
 */
import type { TreemapTile } from '@tanstack/charts/hierarchy/treemap'
import { treemapSquarify } from 'd3-hierarchy'
import { measureChartText } from '../text-measure'

/** One row of the tiled hierarchy: the synthetic root, a group or a leaf. */
export type TreemapRow<D> = {
  key: string
  parent: string | null
  name: string
  /** The leaf's size; 0 for the root and a group, which sum their leaves. */
  size: number
  datum: D | undefined
}

export const ROOT_KEY = 'root'

/**
 * The rows the engine tiles: one root (it throws on more), a row per group, a row per datum with a
 * positive size. A datum other data name as their parent is a group, named by `name` and never
 * drawn as a tile; a parent key that names no datum is a group of that name.
 */
export function treemapRows<D>(
  data: readonly D[],
  read: {
    id: (d: D) => string
    parent: ((d: D) => string | null) | undefined
    name: (d: D) => string
    value: (d: D) => number | null
  },
): TreemapRow<D>[] {
  const parentOf = new Map(data.map((d) => [d, read.parent?.(d) ?? null]))
  const groups = new Set([...parentOf.values()].filter((p) => p !== null))
  const names = new Map(data.map((d) => [read.id(d), read.name(d)]))
  const used = new Set<string>()
  const leaves = data.flatMap((d): TreemapRow<D>[] => {
    const id = read.id(d)
    const size = read.value(d)
    if (groups.has(id) || size === null || !Number.isFinite(size) || size <= 0) return []
    const group = parentOf.get(d) ?? null
    if (group !== null) used.add(group)
    const parent = group === null ? ROOT_KEY : `group:${group}`
    return [{ key: `tile:${id}`, parent, name: read.name(d), size, datum: d }]
  })
  if (leaves.length === 0) return []
  return [
    { key: ROOT_KEY, parent: null, name: '', size: 0, datum: undefined },
    ...[...used].map((group): TreemapRow<D> => {
      const name = names.get(group) ?? group
      return { key: `group:${group}`, parent: ROOT_KEY, name, size: 0, datum: undefined }
    }),
    ...leaves,
  ]
}

/** A group's header row, in the layout's own pixels (before the plot offset). */
export type HeaderBox = { x: number; y: number; width: number; height: number; value: number }

/** The height a group header takes off its group, px. */
export const HEADER_HEIGHT = 18
/** The area a tiny leaf is weighted as, px²: a long tail stays visible and reachable. */
export const MIN_TILE_AREA = 100
/** The thinnest a tile is painted, px: an area floor alone can still be a hairline strip. */
export const MIN_TILE_SIDE = 4
/** The gap the mark takes out between two tiles, px. */
export const TILE_GAP = 2
/** Air between two groups beyond the gap between two tiles, px: a group reads as one block. */
const GROUP_GAP = 4
/** How often a tile still too thin is given twice the weight before the box is left as it is. */
const WIDENINGS = 10
const GOLDEN = (1 + Math.sqrt(5)) / 2
const squarify = treemapSquarify.ratio(GOLDEN)

type Box = { value: number; x0: number; y0: number; x1: number; y1: number; children?: Box[] }

/** A node's layout weight: a leaf at least `floor`, a group the sum of its leaves' weights. */
const weightOf = (node: Box, floor: number): number =>
  node.children
    ? node.children.reduce((sum, child) => sum + weightOf(child, floor), 0)
    : Math.max(node.value, floor)

const thin = (box: Box): boolean =>
  Math.min(box.x1 - box.x0, box.y1 - box.y0) < MIN_TILE_SIDE + TILE_GAP

/**
 * Squarify, with two additions: a group tall enough gives its top to a header (recorded in
 * `headers` by group key), and no leaf is weighted under `MIN_TILE_AREA` or laid out thinner than
 * `MIN_TILE_SIDE`, in a group or out of one. Both floors move only the geometry: the node values are restored, so every
 * reading stays the true one.
 */
export function treemapTiler<D>(headers: Map<string, HeaderBox>): TreemapTile<TreemapRow<D>> {
  const plot = { right: 0, bottom: 0, floor: 0 }
  return (node, x0, y0, right, bottom) => {
    const own = node as unknown as Box
    if (node.depth === 0) {
      plot.right = right
      plot.bottom = bottom
      const area = (right - x0) * (bottom - y0)
      // A plot too small for a floor per tile gives the floors half of itself at most.
      const least = Math.min(MIN_TILE_AREA, area / (2 * node.leaves().length))
      plot.floor = area > 0 ? (own.value * least) / area : 0
    }
    const grouped = node.depth === 1
    // A group gives up air on the sides another group follows.
    const x1 = grouped && right < plot.right - 1 ? right - GROUP_GAP : right
    const y1 = grouped && bottom < plot.bottom - 1 ? bottom - GROUP_GAP : bottom
    const children = own.children ?? []
    const total = own.value
    const headed = grouped && y1 - y0 >= HEADER_HEIGHT * 2.5
    const top = headed ? y0 + HEADER_HEIGHT : y0
    if (headed)
      headers.set(node.data.id, {
        x: x0,
        y: y0,
        width: x1 - x0,
        height: HEADER_HEIGHT,
        value: total,
      })
    else headers.delete(node.data.id)
    const saved = children.map((c) => c.value)
    const weights = children.map((c) => weightOf(c, plot.floor))
    for (let attempt = 0; attempt <= WIDENINGS; attempt++) {
      own.value = 0
      for (const [i, child] of children.entries()) own.value += child.value = weights[i] as number
      squarify(node, x0, top, x1, y1)
      const hairlines = children.flatMap((child, i) => (thin(child) ? [i] : []))
      if (hairlines.length === 0) break
      for (const i of hairlines) weights[i] = (weights[i] as number) * 2
    }
    for (const [i, child] of children.entries()) child.value = saved[i] as number
    own.value = total
    // Squarify's running sums drift a few 1e-12 past the box, more than the mark tolerates.
    for (const box of children) {
      box.x1 = Math.min(box.x1, x1)
      box.y1 = Math.min(box.y1, y1)
    }
  }
}

/** One line of a label: its text and type. */
export type LabelLine = { text: string; size: number; weight: number }

export const textWidth = (line: LabelLine): number =>
  measureChartText(line.text, {
    fontSize: line.size,
    fontWeight: line.weight,
    fontScale: 1,
    letterSpacing: 0,
    anchor: 'start',
    baseline: 'middle',
    direction: 'ltr',
    fontFamily: '',
    fontStyle: 'normal',
    fontStretch: 'normal',
  }).width

/** Air a line takes over its type size, px. */
const LEADING = 4
export const lineHeight = (line: LabelLine): number => line.size + LEADING

/** The pieces a name breaks between: each ends at an underscore, a dot or a space. */
const BREAKABLE = /[^_.\s]*[_.]|[^_.\s]*\s+|[^_.\s]+$/g

/**
 * A name on as few lines as fit `width`, broken after `_` and `.` and at a space, never inside a
 * word. `undefined` when one piece is wider than `width` on its own: text is never cut.
 */
export function wrapName(name: LabelLine, width: number): readonly LabelLine[] | undefined {
  const lines: LabelLine[] = []
  let row = ''
  for (const piece of name.text.match(BREAKABLE) ?? [name.text]) {
    if (row === '' || textWidth({ ...name, text: (row + piece).trimEnd() }) <= width) {
      row += piece
      continue
    }
    lines.push({ ...name, text: row.trimEnd() })
    row = piece
  }
  lines.push({ ...name, text: row.trimEnd() })
  return lines.every((line) => textWidth(line) <= width) ? lines : undefined
}

/**
 * A tile's label that fits its box: the name (wrapped, see {@link wrapName}) with every line after
 * it, then with one fewer, down to the name alone; then the first line after the name (the count)
 * alone; then nothing. Text is never cut: a box too narrow for a piece of the name stays blank.
 */
export function fitLabel(
  name: LabelLine,
  rest: readonly LabelLine[],
  width: number,
  height: number,
): readonly LabelLine[] {
  const named = wrapName(name, width)
  // A line after the name that is wider than the box ends the ladder there: it is dropped, not cut.
  const wide = rest.findIndex((line) => textWidth(line) > width)
  const reach = wide === -1 ? rest.length : wide
  if (named !== undefined)
    for (let count = reach; count >= 0; count--) {
      const kept = [...named, ...rest.slice(0, count)]
      if (kept.reduce((sum, line) => sum + lineHeight(line), 0) <= height) return kept
    }
  return fitLines(rest.slice(0, 1), width, height)
}

/**
 * The lines that fit a box, dropping from the end: every line, then one fewer, down to none. Text
 * is never cut: a box narrower than its first line stays blank.
 */
export function fitLines(
  lines: readonly LabelLine[],
  width: number,
  height: number,
): readonly LabelLine[] {
  for (let count = lines.length; count > 0; count--) {
    const kept = lines.slice(0, count)
    const tall = kept.reduce((sum, line) => sum + lineHeight(line), 0)
    if (tall <= height && kept.every((line) => textWidth(line) <= width)) return kept
  }
  return []
}
