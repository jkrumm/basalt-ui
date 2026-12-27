/** Which drawn line a pointer is on: the hit test behind a chart's series focus. */

/** A point of the engine scene, in chart px; `datumIndex` is its row among those the line was given. */
export type LineHitPoint = { markId: string; datumIndex: number; x: number; y: number }

type Pointer = { x: number; y: number }

/** The distance from `p` to the segment `a`-`b`, px. */
function segmentDistance(p: Pointer, a: Pointer, b: Pointer): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = dx * dx + dy * dy
  const t =
    length === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length))
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}

/**
 * The line of `lines` (mark ids) nearest to the pointer within `reach` px, else `null`. A line is read
 * as the straight runs between points of neighbouring rows: a row with no point is a gap, as drawn.
 */
export function lineAt(
  points: readonly LineHitPoint[],
  lines: ReadonlySet<string>,
  pointer: Pointer,
  reach: number,
): string | null {
  const paths = new Map<string, LineHitPoint[]>()
  for (const point of points) {
    if (!lines.has(point.markId)) continue
    const path = paths.get(point.markId)
    if (path) path.push(point)
    else paths.set(point.markId, [point])
  }
  let found: string | null = null
  let best = reach
  for (const [id, path] of paths) {
    for (const [i, point] of path.entries()) {
      const next = path[i + 1]
      const joined = next !== undefined && next.datumIndex === point.datumIndex + 1
      const distance = segmentDistance(pointer, point, joined ? next : point)
      if (distance > best) continue
      best = distance
      found = id
    }
  }
  return found
}
