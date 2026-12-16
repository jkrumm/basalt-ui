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
/** The smallest area a tile is laid out with, px²: a long tail stays visible and reachable. */
export const MIN_TILE_AREA = 100
/** Air between two groups beyond the gap between two tiles, px: a group reads as one block. */
const GROUP_GAP = 4
const GOLDEN = (1 + Math.sqrt(5)) / 2
const squarify = treemapSquarify.ratio(GOLDEN)

type Sized = { value: number }

/**
 * Squarify, with two additions: a group tall enough gives its top to a header (recorded in
 * `headers` by group key), and a child below `MIN_TILE_AREA` is tiled as if it had it. The floor
 * moves only the geometry: the node values are restored, so every reading stays the true one.
 */
export function treemapTiler<D>(headers: Map<string, HeaderBox>): TreemapTile<TreemapRow<D>> {
  const plot = { right: 0, bottom: 0 }
  return (node, x0, y0, right, bottom) => {
    if (node.depth === 0) [plot.right, plot.bottom] = [right, bottom]
    const grouped = node.depth === 1
    // A group gives up air on the sides another group follows.
    const x1 = grouped && right < plot.right - 1 ? right - GROUP_GAP : right
    const y1 = grouped && bottom < plot.bottom - 1 ? bottom - GROUP_GAP : bottom
    const own = node as unknown as Sized
    const children = (node.children ?? []) as unknown as Sized[]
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
    const area = (x1 - x0) * (y1 - top)
    // A box too small for a floor per child shares it evenly instead.
    const floor = area > 0 ? (total * Math.min(MIN_TILE_AREA, area / children.length)) / area : 0
    const saved = children.map((c) => c.value)
    let sum = 0
    for (const child of children) sum += child.value = Math.max(child.value, floor)
    own.value = sum
    squarify(node, x0, top, x1, y1)
    for (const [i, child] of children.entries()) child.value = saved[i] as number
    own.value = total
    // Squarify's running sums drift a few 1e-12 past the box, more than the mark tolerates.
    for (const box of node.children ?? []) {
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
