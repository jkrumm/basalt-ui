/**
 * The direct-label collision pass, over a width function the caller brings. `chartLabels` runs it
 * with the measured glyph table (`chart-labels-widths.gen.ts`); the kinds' own value labels run it
 * with a per-glyph estimate, so a chart that labels its bars does not carry the 8 KB table.
 */
import type { ChartLabel, LabelBox, LabelSpot, LabelWeight, PlacedLabel } from './chart-labels'
import { hostObstacles, isDotBox, recordLabelTies, recordPlacedLabels } from './label-obstacles'

/** A text's width in px at a size and weight. */
export type MeasureText = (text: string, size: number, weight: LabelWeight) => number

const SPOTS: readonly LabelSpot[] = [
  'right',
  'left',
  'above',
  'below',
  'above-right',
  'above-left',
  'below-right',
  'below-left',
]

/** A label box is this many times its font size tall. */
const LINE_HEIGHT_RATIO = 1.2

/** The alphabetic baseline sits this share of the font size below the box's vertical centre. */
const BASELINE_OFFSET = 0.35

/** Default distance in px between the anchor and the label box. */
const DEFAULT_GAP = 4

/**
 * A glyph's advance as a share of the font size: the chart face's tabular figures are 0.6 em, so a
 * value label errs a hair wide. An estimate, not the measured table, which would put 8 KB into
 * every chart that labels its bars.
 */
const VALUE_GLYPH_EM = 0.62

/** A text's width in px by the per-glyph estimate, for the labels a kind draws itself. */
export const estimateWidth = (text: string, size: number): number =>
  [...text].length * size * VALUE_GLYPH_EM

export const lineHeight = (size: number): number => size * LINE_HEIGHT_RATIO

function boxFor(
  spot: LabelSpot,
  x: number,
  y: number,
  width: number,
  height: number,
  gap: number,
): Pick<PlacedLabel, 'left' | 'top' | 'textAnchor'> {
  const centredTop = y - height / 2
  const centredLeft = x - width / 2
  switch (spot) {
    case 'right':
      return { left: x + gap, top: centredTop, textAnchor: 'start' }
    case 'left':
      return { left: x - gap - width, top: centredTop, textAnchor: 'end' }
    case 'above':
      return { left: centredLeft, top: y - gap - height, textAnchor: 'middle' }
    case 'below':
      return { left: centredLeft, top: y + gap, textAnchor: 'middle' }
    case 'above-right':
      return { left: x + gap, top: y - gap - height, textAnchor: 'start' }
    case 'above-left':
      return { left: x - gap - width, top: y - gap - height, textAnchor: 'end' }
    case 'below-right':
      return { left: x + gap, top: y + gap, textAnchor: 'start' }
    case 'below-left':
      return { left: x - gap - width, top: y + gap, textAnchor: 'end' }
  }
}

/**
 * A box held inside the frame along the edge it overflows, when sliding it keeps its anchor beside
 * it: a centred spot (above, below) slides sideways, a side spot (right, left) up or down by at
 * most half its height, so a label on a point at the plot's edge still lands on it.
 */
function slid(spot: LabelSpot, box: LabelBox, frame: { width: number; height: number }): LabelBox {
  const centred = spot === 'above' || spot === 'below'
  const beside = spot === 'right' || spot === 'left'
  const left = centred ? Math.min(Math.max(box.left, 0), frame.width - box.width) : box.left
  const top = beside ? Math.min(Math.max(box.top, 0), frame.height - box.height) : box.top
  const reach = box.height / 2
  return Math.abs(top - box.top) <= reach ? { ...box, left, top } : { ...box, left }
}

/** The ring of a crowded anchor: the first distance (px past the gap) a label tries, the step and the farthest. */
const RING_FROM = 8
const RING_STEP = 6
const RING_FAR = 84
/** The directions tried at each distance of the ring, in turns of a circle (a ring starts to the right, then goes round). */
const RING_DIRECTIONS = 16

/** `label` set in `box` away from its anchor, with a hairline from the anchor to the box. */
export function farPlaced<K extends string>(
  label: ChartLabel<K>,
  box: LabelBox,
  size: number,
): PlacedLabel<K> {
  const { width, height } = box
  const textAnchor = box.left >= label.x ? 'start' : box.left + width <= label.x ? 'end' : 'middle'
  const textX =
    textAnchor === 'start'
      ? box.left
      : textAnchor === 'end'
        ? box.left + width
        : box.left + width / 2
  // The leader leaves the anchor for the nearest point of the box.
  const to = {
    x: Math.min(Math.max(label.x, box.left), box.left + width),
    y: Math.min(Math.max(label.y, box.top), box.top + height),
  }
  return {
    ...label,
    size,
    spot:
      box.left >= label.x
        ? 'right'
        : box.left + width <= label.x
          ? 'left'
          : box.top > label.y
            ? 'below'
            : 'above',
    ...box,
    textAnchor,
    baselineY: box.top + height / 2 + size * BASELINE_OFFSET,
    textX,
    dx: textX - label.x,
    dy: box.top + height / 2 - label.y,
    leader: { from: { x: label.x, y: label.y }, to },
  }
}

/** Whether the segment from `a` to `b` runs through `box`, sampled every 2 px. */
function crosses(a: { x: number; y: number }, b: { x: number; y: number }, box: LabelBox): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2))
  for (let i = 0; i <= steps; i++) {
    const x = a.x + ((b.x - a.x) * i) / steps
    const y = a.y + ((b.y - a.y) * i) / steps
    if (x > box.left && x < box.left + box.width && y > box.top && y < box.top + box.height)
      return true
  }
  return false
}

export const overlaps = (a: LabelBox, b: LabelBox): boolean =>
  a.left < b.left + b.width &&
  b.left < a.left + a.width &&
  a.top < b.top + b.height &&
  b.top < a.top + a.height

const inside = (box: LabelBox, frame: { width: number; height: number }): boolean =>
  box.left >= 0 &&
  box.top >= 0 &&
  box.left + box.width <= frame.width &&
  box.top + box.height <= frame.height

/** Whether `text` fits `box` on one line, with `pad` px kept free on every side. */
export function fitsWith(
  measure: MeasureText,
  text: string,
  box: { width: number; height?: number },
  options: { size: number; weight?: LabelWeight; pad?: number },
): boolean {
  const pad = options.pad ?? 0
  if (measure(text, options.size, options.weight ?? 400) > box.width - 2 * pad) return false
  return box.height === undefined || lineHeight(options.size) <= box.height - 2 * pad
}

/**
 * Place each label on the first free spot, highest `priority` first (ties keep input order). A
 * spot is free when its box lies fully inside `frame` and overlaps no placed label, no obstacle and
 * nothing the host published (`hostObstacles`).
 *
 * A dense cloud leaves no free spot: every one of the eight meets a dot. With `pointMarks` (a page's
 * own `chartLabels.place`), an obstacle the page passes
 * that is no taller or wider than a label line is a point mark (a dot, a tick), and a label with no
 * free spot lands on the spot that meets the fewest of them, beside its anchor, as long as it clears
 * everything else (placed labels, bars, captions, the host's boxes). Only a label whose every spot
 * meets something larger is returned in `dropped`.
 */
export function placeWith<K extends string>(
  measure: MeasureText,
  labels: readonly ChartLabel<K>[],
  frame: { width: number; height: number },
  options: {
    gap?: number
    obstacles?: readonly LabelBox[]
    size: number
    pointMarks?: boolean
    /** Air each placed label keeps from the labels placed after it, px: two values never touch. Default 0. */
    air?: number
  },
): { placed: PlacedLabel<K>[]; dropped: ChartLabel<K>[] } {
  const gap = options.gap ?? DEFAULT_GAP
  const reach = lineHeight(options.size)
  // Only a page's own call (`chartLabels.place`) says its small obstacles are point marks: the kinds
  // pass placed labels as obstacles, and those stay hard.
  const isPoint = (box: LabelBox): boolean =>
    options.pointMarks === true && box.width <= reach && box.height <= reach
  // The dots the host drew (a spread series') are point marks of a page's own pass as well: in a dense
  // cloud a label lands where it meets the fewest of them rather than drop.
  const hostDots = (b: LabelBox): boolean => options.pointMarks === true && isDotBox(b)
  // Hard boxes stop a label for good; point marks only count against a spot.
  const points: LabelBox[] = [
    ...(options.obstacles ?? []).filter(isPoint),
    ...hostObstacles().filter(hostDots),
  ]
  const taken: LabelBox[] = [
    ...(options.obstacles ?? []).filter((b) => !isPoint(b)),
    ...hostObstacles().filter((b) => !hostDots(b)),
  ]
  const placed: PlacedLabel<K>[] = []
  const plates: LabelBox[] = []
  const dropped: ChartLabel<K>[] = []
  const ranked = labels
    .map((label, index) => ({ label, index }))
    .toSorted((a, b) => (b.label.priority ?? 0) - (a.label.priority ?? 0) || a.index - b.index)

  for (const { label } of ranked) {
    const size = label.size ?? options.size
    const width = measure(label.text, size, label.weight ?? 400)
    const height = lineHeight(size)
    let landed: PlacedLabel<K> | undefined
    // The spot that clears everything hard and meets the fewest point marks, for a crowded anchor.
    let crowded: { spot: LabelSpot; box: LabelBox; met: number } | undefined
    const land = (spot: LabelSpot, box: LabelBox): PlacedLabel<K> => {
      const at = boxFor(spot, label.x, label.y, width, height, gap)
      const textX =
        at.textAnchor === 'start'
          ? box.left
          : at.textAnchor === 'end'
            ? box.left + width
            : box.left + width / 2
      return {
        ...label,
        size,
        spot,
        ...box,
        textAnchor: at.textAnchor,
        baselineY: box.top + height / 2 + size * BASELINE_OFFSET,
        textX,
        dx: textX - label.x,
        dy: box.top + height / 2 - label.y,
      }
    }
    const nudged = (): PlacedLabel<K> | undefined => {
      for (const spot of (label.spots ?? SPOTS).filter((s) => s === 'right' || s === 'left')) {
        const at = boxFor(spot, label.x, label.y, width, height, gap)
        for (let dy = 1; dy <= height / 2; dy++) {
          for (const sign of [-1, 1]) {
            const box = { left: at.left, top: at.top + sign * dy, width, height }
            if (inside(box, frame) && !taken.some((other) => overlaps(box, other)))
              return land(spot, box)
          }
        }
      }
      return undefined
    }
    // The first box clear of every dot, bar, line and placed label, at a growing distance from the
    // anchor, round it; the label is joined to the anchor by a leader.
    const ring = (): PlacedLabel<K> | undefined => {
      for (let d = gap + RING_FROM; d <= gap + RING_FAR; d += RING_STEP) {
        for (let k = 0; k < RING_DIRECTIONS; k++) {
          const turn = (2 * Math.PI * k) / RING_DIRECTIONS
          const [cx, cy] = [Math.cos(turn), Math.sin(turn)]
          // The box sits past the point d along the direction, on the side that faces away from the anchor.
          const centreX = label.x + cx * d + Math.sign(cx) * (Math.abs(cx) > 0.3 ? width / 2 : 0)
          const centreY = label.y + cy * d + Math.sign(cy) * (Math.abs(cy) > 0.3 ? height / 2 : 0)
          const box = { left: centreX - width / 2, top: centreY - height / 2, width, height }
          if (!inside(box, frame) || taken.some((other) => overlaps(box, other))) continue
          if (points.some((other) => overlaps(box, other))) continue
          // The hairline never runs through a label already placed.
          const to = {
            x: Math.min(Math.max(label.x, box.left), box.left + width),
            y: Math.min(Math.max(label.y, box.top), box.top + height),
          }
          if (placed.some((p) => crosses({ x: label.x, y: label.y }, to, p))) continue
          return farPlaced(label, box, size)
        }
      }
      return undefined
    }
    for (const spot of label.spots ?? SPOTS) {
      const at = boxFor(spot, label.x, label.y, width, height, gap)
      const box = slid(spot, { left: at.left, top: at.top, width, height }, frame)
      if (!inside(box, frame) || taken.some((other) => overlaps(box, other))) continue
      const met = points.filter((other) => overlaps(box, other)).length
      if (met === 0) {
        landed = land(spot, box)
        break
      }
      if (crowded === undefined || met < crowded.met) crowded = { spot, box, met }
    }
    // A crowded anchor: a farther ring with a leader back to it beats a label that lies over dots.
    if (landed === undefined && crowded !== undefined) {
      const far = ring()
      if (far !== undefined) landed = far
    }
    // Dots are everywhere within reach: the fewest-dots spot, on a surface plate so the text reads.
    if (landed === undefined && crowded !== undefined) {
      landed = land(crowded.spot, crowded.box)
      plates.push(crowded.box)
    }
    // Still nothing: a spot beside the anchor slides up or down, by at most half its height, to
    // squeeze between what blocks it (a rule a pixel too close, the plot's edge).
    if (landed === undefined) landed = nudged()
    if (landed === undefined) {
      dropped.push(label)
      continue
    }
    const air = options.air ?? 0
    taken.push(
      air === 0
        ? landed
        : {
            left: landed.left - air,
            top: landed.top - air,
            width: landed.width + 2 * air,
            height: landed.height + 2 * air,
          },
    )
    placed.push(landed)
  }
  if (options.pointMarks === true) {
    recordPlacedLabels(placed)
    recordLabelTies({
      leaders: placed.flatMap((p) => (p.leader === undefined ? [] : [p.leader])),
      plates,
    })
  }
  return { placed, dropped }
}
