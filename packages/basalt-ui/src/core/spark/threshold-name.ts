/**
 * Which edge a sparkline's threshold name takes: the start or the end of its rule. The roomier edge is
 * tried first (the one whose end of the line lies farther from the rule), then the other; the first
 * whose text box no drawn segment of the line crosses wins. Pure. Every size is in px: the caller passes
 * them only where the plot's px size is known.
 */
export type ThresholdEdge = 'start' | 'end'

type Point = { x: number; y: number }
type Box = { left: number; top: number; right: number; bottom: number }

/** A segment is sampled at this many steps; a corner a box only grazes between two samples can be missed. */
const SAMPLES = 32

// core/spark keeps its own segment test rather than import the label pass: the sparkline's byte budget
// does not carry the label placer.
function crossesBox(a: Point, b: Point, box: Box): boolean {
  for (let i = 0; i <= SAMPLES; i++) {
    const x = a.x + ((b.x - a.x) * i) / SAMPLES
    const y = a.y + ((b.y - a.y) * i) / SAMPLES
    if (x > box.left && x < box.right && y > box.top && y < box.bottom) return true
  }
  return false
}

/**
 * The first edge a name fits on, or null when every edge meets the line (the caller keeps the start).
 * `points` are the drawn points in order, `null` a gap the line breaks at; `air` is the space the name
 * keeps from the rule, and `below` says the name sits under the rule.
 */
export function thresholdNameEdge(input: {
  points: readonly (Point | null)[]
  ruleY: number
  plotWidth: number
  textWidth: number
  textHeight: number
  air: number
  below: boolean
}): ThresholdEdge | null {
  const { points, ruleY, plotWidth, textWidth, textHeight, air, below } = input
  const segments: [Point, Point][] = []
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    if (a && b) segments.push([a, b])
  }
  const present = points.filter((p): p is Point => p !== null)
  const reach = (p: Point | undefined): number => (p === undefined ? 0 : Math.abs(p.y - ruleY))
  const roomier: ThresholdEdge = reach(present.at(-1)) > reach(present[0]) ? 'end' : 'start'
  const order: ThresholdEdge[] = roomier === 'end' ? ['end', 'start'] : ['start', 'end']
  const top = below ? ruleY + air : ruleY - air - textHeight
  const boxOf = (edge: ThresholdEdge): Box => {
    const left = edge === 'start' ? 0 : plotWidth - textWidth
    return { left, top, right: left + textWidth, bottom: top + textHeight }
  }
  return order.find((edge) => !segments.some(([a, b]) => crossesBox(a, b, boxOf(edge)))) ?? null
}
