import { useCallback, useState } from 'react'

/**
 * Which edge a sparkline's threshold name takes: the start or the end of its rule. The roomier edge is
 * tried first (the one whose end of the line lies farther from the rule), then the other; the first
 * whose text box no drawn segment of any line crosses wins. Pure, every size in px: a fluid plot and the
 * name's real width are known to layout only, so `useNameBoxes` reads both off the drawn name.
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
 * `lines` are the drawn lines, the series' own first (it names the roomier edge), each its points in order,
 * `null` a gap it breaks at; `air` is the space the name
 * keeps from the rule, and `below` says the name sits under the rule.
 */
export function thresholdNameEdge(input: {
  lines: readonly (readonly (Point | null)[])[]
  ruleY: number
  plotWidth: number
  textWidth: number
  textHeight: number
  air: number
  below: boolean
}): ThresholdEdge | null {
  const { lines, ruleY, plotWidth, textWidth, textHeight, air, below } = input
  const segments: [Point, Point][] = []
  for (const points of lines) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]
      const b = points[i]
      if (a && b) segments.push([a, b])
    }
  }
  const present = (lines[0] ?? []).filter((p): p is Point => p !== null)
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

/** The plot's px size and the name's, as layout drew them. */
export type NameBoxes = {
  plotWidth: number
  plotHeight: number
  textWidth: number
  textHeight: number
  /** A right-to-left plot: the start edge is the right one, while the drawing keeps its direction. */
  mirrored: boolean
}

const SIZES = ['plotWidth', 'plotHeight', 'textWidth', 'textHeight', 'mirrored'] as const

/**
 * A ref for the threshold name that reads its box and its plot's, again whenever either resizes. `null`
 * until the name is laid out, so a server render keeps the start edge.
 */
export function useNameBoxes(): [(name: HTMLElement | null) => void, NameBoxes | null] {
  const [boxes, setBoxes] = useState<NameBoxes | null>(null)
  const ref = useCallback((name: HTMLElement | null) => {
    const plot = name?.parentElement
    if (!name || !plot) return undefined
    const read = (): void => {
      const next = {
        plotWidth: plot.clientWidth,
        plotHeight: plot.clientHeight,
        textWidth: name.offsetWidth,
        textHeight: name.offsetHeight,
        mirrored: getComputedStyle(name).direction === 'rtl',
      }
      setBoxes((old) => (old !== null && SIZES.every((k) => old[k] === next[k]) ? old : next))
    }
    read()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(read)
    observer.observe(plot)
    observer.observe(name)
    return () => observer.disconnect()
  }, [])
  return [ref, boxes]
}
