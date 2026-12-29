/**
 * The marks of the line series of a chart: area fade, the line, a lone dot, markers and end labels.
 * Ported from the 2.x `Lines` kind; `CartesianChart` composes them with the bar and dot marks.
 */
import { areaY } from '@tanstack/charts/area'
import { dot } from '@tanstack/charts/dot'
import { decorative } from '@tanstack/charts/mark/decorative'
import { text } from '@tanstack/charts/text'
import { areaGradientId, defaultNumberFormat, rampGradientId } from '../core/compile'
import { CV } from '../core/theme'
import { BASALT } from '../../tokens'
import { chartCurve } from '../core/curves'
import type { LabelBox, LabelSpot } from '../chart-labels'
import { estimateWidth, lineHeight, overlaps, placeWith } from '../label-place'
import { insideTicksOf } from '../label-obstacles'
import { claimLabelBoxes, endLabelMarks, endLabelPlan } from '../labels'
import type { LinesNaming } from '../labels'
import { drawnRows, lineMark, linePaint, loneDots, markersOf, yScaleOf } from '../marks'
import { rowX } from '../types'
import type { ChartMarks, ChartSeries, ChartX, PlotContext, PlotRow } from '../types'

const timeOf = (x: unknown): unknown => (x instanceof Date ? x.getTime() : x)

/**
 * A dot on every visible line at the x of the focused datum: the line's own "full strength" while
 * its rest dims (`lineMark`). A focused datum no row of a line shares an x with marks nothing there.
 */
function focusDots<D>(plot: PlotContext<D, ChartX>, lines: readonly ChartSeries<D>[]): ChartMarks {
  const focused = plot.focused
  if (focused === null) return []
  const at = plot.visible.flatMap((s) => plot.rows(s.key)).find((r) => r.datum === focused)?.x
  if (at === undefined) return []
  const out: ChartMarks[number][] = []
  for (const s of lines) {
    const row = plot.rows(s.key).find((r) => r.y !== null && timeOf(r.x) === timeOf(at))
    if (row === undefined) continue
    const yScale = yScaleOf(plot, s)
    out.push(
      decorative(
        dot([row], {
          id: `${s.key}-focus`,
          x: rowX,
          y: 'y',
          r: BASALT.dotR,
          fill: s.color,
          stroke: CV.surface,
          strokeWidth: 1.5,
          ...(yScale !== undefined && { yScale }),
        }),
      ),
    )
  }
  return out
}

const hasValue = <T, X extends ChartX>(r: PlotRow<T, X>): boolean => r.y !== null

/** The most lines `auto` names with end labels (and so the most a legend gives way for). */
export const AUTO_END_LABELS = 3

export type LineMarksInput<D> = {
  /** Every engine series of the chart, in order: the area gradient ids index into it. */
  all: readonly ChartSeries<D>[]
  /** The keys of the line series this call draws. */
  keys: ReadonlySet<string>
  naming: LinesNaming
  /** Values of the left-axis reference lines: a label must not sit on one. */
  rules: readonly number[]
  /** The captions of a series' highest and lowest point, in the reader's language. */
  extremeWords: ExtremeWords
  /** The extreme captions placed so far, shared by the calls of one chart: each places round them. */
  captionBoxes?: LabelBox[]
}

type ExtremeWords = { readonly high: string; readonly low: string }

export function lineMarks<D>(plot: PlotContext<D, ChartX>, input: LineMarksInput<D>): ChartMarks {
  const { all, keys, naming, rules } = input
  const lines = plot.visible.filter((s) => keys.has(s.key))
  const plotted = lines.filter((s) => plot.rows(s.key).some(hasValue))
  const out: ChartMarks[number][] = []
  // The extreme captions of the series drawn so far: the next series places its own round them.
  const captionBoxes = input.captionBoxes ?? []
  for (const s of lines) {
    if (!s.area) continue
    const yScale = yScaleOf(plot, s)
    out.push(
      decorative(
        areaY(drawnRows(plot, s), {
          id: `${s.key}-area`,
          x: rowX,
          y2: 'y',
          y1: () => 0,
          fill: `url(#${areaGradientId(all.findIndex((o) => o.key === s.key))})`,
          fillOpacity: 1,
          curve: chartCurve(s.curve ?? 'linear'),
          ...(yScale !== undefined && { yScale }),
        }),
      ),
    )
  }
  for (const s of lines) {
    const yScale = yScaleOf(plot, s)
    const ramp = s.colorBy && `url(#${rampGradientId(all.findIndex((o) => o.key === s.key))})`
    out.push(lineMark(plot, s, ramp))
    out.push(...loneDots(s, drawnRows(plot, s), yScale, plot.highlighted))
    out.push(...markersOf(s, plot.rows(s.key), yScale))
    if (s.extremes === true) out.push(...extremeMarks(plot, s, input.extremeWords, captionBoxes))
  }
  out.push(...focusDots(plot, plotted))
  const labelled = plotted.filter((s) => s.role !== 'reference')
  const plan = endLabelPlan(plot, labelled, naming, rules)
  claimLabelBoxes(
    plot,
    plan.map((p) => p.box),
  )
  out.push(...endLabelMarks(plan, (color) => linePaint(plot, color)))
  return out
}

/** Air between an extreme's dot and its caption, px. */
const EXTREME_DX = 8
/** Drops a caption's baseline so its text centres on the point, px. */
const EXTREME_DY = 4
/** A caption right of a point past this share of the plot would run off it: it goes left. */
const EXTREME_FLIP = 0.72
/** Within this many px of the plot's top or bottom a caption moves inside by as much. */
const EXTREME_EDGE = 10

/** The spots an extreme's caption tries, its side of the point first. */
const CAPTION_SPOTS: readonly LabelSpot[] = [
  'right',
  'left',
  'above-right',
  'below-right',
  'above-left',
  'below-left',
  'above',
  'below',
]
/** A caption flipped at the right edge tries the left side first. */
const FLIPPED_CAPTION_SPOTS: readonly LabelSpot[] = [
  'left',
  'right',
  'above-left',
  'below-left',
  'above-right',
  'below-right',
  'above',
  'below',
]

type CaptionPos = { anchor: 'start' | 'middle' | 'end'; dx: number; dy: number }

/** Air a caption keeps from an inside y label, px. */
const TICK_AIR = 4

/** How far right of its point a caption centred `mid` px down must start to clear the inside y labels. */
function clearOfTicks(plot: object, x: number, mid: number): number {
  let dx = EXTREME_DX
  for (const t of insideTicksOf(plot)) {
    if (Math.abs(t.top + t.height / 2 - mid) < t.height + TICK_AIR / 2) {
      dx = Math.max(dx, t.left + t.width + TICK_AIR - x)
    }
  }
  return dx
}

/** A caption as it lands: its words, the offsets of its `text` mark, and the box it lands in (none where it keeps today's spot). */
export type ExtremeCaption<D> = {
  id: string
  label: string
  row: PlotRow<D, ChartX>
  anchor: 'start' | 'middle' | 'end'
  dx: number
  dy: number
  box: LabelBox | undefined
}

/** Where a caption's text lands, in the plot's px: the engine centres a text mark on its y. */
function captionBox(
  point: { x: number; y: number },
  label: string,
  { anchor, dx, dy }: CaptionPos,
): LabelBox {
  const width = estimateWidth(label, BASALT.text.micro)
  const height = lineHeight(BASALT.text.micro)
  const lead = anchor === 'start' ? 0 : anchor === 'end' ? width : width / 2
  return { left: point.x + dx - lead, top: point.y + dy - height / 2, width, height }
}

/**
 * The offsets of a caption with no clear spot: today's, unless that lies over a dot, an inside y
 * label or a caption already placed. Then it steps down or up by whole lines to the nearest free one inside the plot, and keeps
 * today's spot when there is none.
 */
function stepOff(
  today: CaptionPos,
  boxOf: (pos: CaptionPos) => LabelBox,
  blocked: readonly LabelBox[],
  plotHeight: number,
): CaptionPos {
  const free = (box: LabelBox): boolean => !blocked.some((other) => overlaps(box, other))
  const start = boxOf(today)
  if (free(start)) return today
  for (let step = start.height; step <= plotHeight; step += start.height) {
    for (const move of [step, -step]) {
      const pos = { ...today, dy: today.dy + move }
      const box = boxOf(pos)
      if (box.top < 0 || box.top + box.height > plotHeight) continue
      if (free(box)) return pos
    }
  }
  return today
}

/** The highest and the lowest drawn point of a series, with the captions placed beside them. */
export type ExtremePlan<D> = {
  high: PlotRow<D, ChartX>
  low: PlotRow<D, ChartX>
  captions: ExtremeCaption<D>[]
  /** Where each caption is drawn, today's spot included: what the next series' captions avoid. */
  drawn: LabelBox[]
}

/**
 * The highest and the lowest drawn point of a line inside the x domain, each with a ringed dot and a
 * caption (`High 69.0k`, `Low 3.2k`) beside it, on the side of the point the plot has room on: a
 * point on the plot's top or bottom edge keeps its caption inside, and one level with a y label
 * standing inside the plot starts right of that label.
 * The captions go through the shared label pass against the host's boxes (the line, the rules, the bars)
 * and both dots: a caption takes the first clear spot, today's side first, and one with no clear spot
 * keeps today's spot, so it is never dropped. `taken` are the captions of the series already placed: a
 * caption keeps clear of them. One with no clear spot whose today's spot lies over a dot or a placed
 * caption steps down or up by whole lines while the plot has a line free.
 * A flat line, or one with fewer than two points in view, names neither: `undefined`.
 */
export function extremePlan<D>(
  plot: PlotContext<D, ChartX>,
  s: ChartSeries<D>,
  words: ExtremeWords,
  taken: readonly LabelBox[] = [],
): ExtremePlan<D> | undefined {
  const inView = plot.rows(s.key).filter((r) => {
    const f = plot.xFraction(r.x)
    return r.y !== null && Number.isFinite(r.y) && f !== null && f >= 0 && f <= 1
  })
  if (inView.length < 2) return undefined
  let high = inView[0] as PlotRow<D, ChartX>
  let low = high
  for (const r of inView) {
    if ((r.y as number) > (high.y as number)) high = r
    if ((r.y as number) < (low.y as number)) low = r
  }
  if (high.y === low.y) return undefined
  const format = (r: PlotRow<D, ChartX>): string => {
    const v = s.getValue(r.datum) ?? (r.y as number)
    return s.formatValue ? s.formatValue(v, r.datum) : defaultNumberFormat(v, plot.locale)
  }
  // Where a point sits down the plot, 0 at the top: a caption level with a point at an edge would cross
  // the axis or leave the plot, so it moves inside, under a top point and over a bottom one.
  const right = s.axis === 'right' && plot.y2Domain !== undefined
  const [lo, hi] = right ? (plot.y2Domain as readonly [number, number]) : plot.yDomain
  const warp = (v: number): number =>
    (right ? plot.y2Log : plot.yLog) === true ? Math.log10(Math.max(v, Number.MIN_VALUE)) : v
  const depthPx = (v: number): number =>
    warp(hi) === warp(lo) ? 0 : ((warp(hi) - warp(v)) / (warp(hi) - warp(lo))) * plot.plotHeight
  const dyAt = (v: number): number => {
    const depth = depthPx(v)
    if (depth < EXTREME_EDGE) return EXTREME_DY + EXTREME_EDGE
    if (plot.plotHeight - depth < EXTREME_EDGE) return EXTREME_DY - EXTREME_EDGE
    return EXTREME_DY
  }
  const pointAt = (r: PlotRow<D, ChartX>): { x: number; y: number } => ({
    x: (plot.xFraction(r.x) ?? 0) * plot.plotWidth,
    y: depthPx(r.y as number),
  })
  // Today's spot: beside its point, flipped at the right edge, and moved inside at a plot edge.
  const fixed = (r: PlotRow<D, ChartX>): CaptionPos => {
    const fraction = plot.xFraction(r.x) ?? 0
    const flip = fraction > EXTREME_FLIP
    const dy = dyAt(r.y as number)
    // A flipped caption runs left from the far side of the plot: it never reaches the y labels.
    const dx = flip
      ? -EXTREME_DX
      : clearOfTicks(plot, fraction * plot.plotWidth, depthPx(r.y as number) + dy - EXTREME_DY)
    return { anchor: flip ? 'end' : 'start', dx, dy }
  }
  const captions = [
    { row: high, word: words.high, id: `${s.key}-high` },
    { row: low, word: words.low, id: `${s.key}-low` },
  ]
  const reach = BASALT.dotR + 1.5
  const dotBoxes = [high, low].map((r) => {
    const p = pointAt(r)
    return { left: p.x - reach, top: p.y - reach, width: 2 * reach, height: 2 * reach }
  })
  // The pass anchors on today's height, so its first spot is the box today's caption is drawn in.
  const anchorOf = (r: PlotRow<D, ChartX>): { x: number; y: number } => {
    const p = pointAt(r)
    return { x: p.x, y: p.y + dyAt(r.y as number) }
  }
  const { placed } = placeWith(
    estimateWidth,
    captions.map(({ row, word, id }) => ({
      key: id,
      text: `${word} ${format(row)}`,
      ...anchorOf(row),
      size: BASALT.text.micro,
      spots: (plot.xFraction(row.x) ?? 0) > EXTREME_FLIP ? FLIPPED_CAPTION_SPOTS : CAPTION_SPOTS,
    })),
    { width: plot.plotWidth, height: plot.plotHeight },
    {
      gap: EXTREME_DX,
      size: BASALT.text.micro,
      obstacles: [...dotBoxes, ...insideTicksOf(plot), ...taken],
    },
  )
  const drawn: LabelBox[] = placed.map(({ left, top, width, height }) => ({
    left,
    top,
    width,
    height,
  }))
  return {
    high,
    low,
    drawn,
    captions: captions.map(({ row, word, id }) => {
      const hit = placed.find((p) => p.key === id)
      if (hit === undefined) {
        const label = `${word} ${format(row)}`
        const boxOf = (pos: CaptionPos): LabelBox => captionBox(pointAt(row), label, pos)
        const pos = stepOff(
          fixed(row),
          boxOf,
          [...dotBoxes, ...insideTicksOf(plot), ...drawn, ...taken],
          plot.plotHeight,
        )
        drawn.push(boxOf(pos))
        return { id, label, row, ...pos, box: undefined }
      }
      return {
        id,
        label: `${word} ${format(row)}`,
        row,
        anchor: hit.textAnchor,
        dx: hit.dx,
        // The engine centres a text mark on its y: the box's middle, from the point.
        dy: hit.top + hit.height / 2 - pointAt(row).y,
        box: { left: hit.left, top: hit.top, width: hit.width, height: hit.height },
      }
    }),
  }
}

export function extremeMarks<D>(
  plot: PlotContext<D, ChartX>,
  s: ChartSeries<D>,
  words: ExtremeWords,
  taken: LabelBox[] = [],
): ChartMarks {
  const plan = extremePlan(plot, s, words, taken)
  if (plan === undefined) return []
  taken.push(...plan.drawn)
  const yScale = yScaleOf(plot, s)
  return [
    decorative(
      dot([plan.high, plan.low], {
        id: `${s.key}-extremes`,
        x: rowX,
        y: 'y',
        r: BASALT.dotR,
        fill: CV.surface,
        stroke: CV.ink,
        strokeWidth: 1.5,
        ...(yScale !== undefined && { yScale }),
      }),
    ),
    ...plan.captions.map((c) =>
      decorative(
        text([c.row], {
          id: c.id,
          x: rowX,
          y: 'y',
          text: () => c.label,
          fill: CV.ink,
          fontSize: BASALT.text.micro,
          anchor: c.anchor,
          dx: c.dx,
          dy: c.dy,
          ...(yScale !== undefined && { yScale }),
        }),
      ),
    ),
  ]
}

/** Whether a series' last non-null point exists and sits inside the chart's x domain. */
export function lastIsPlaceable<D>(
  data: readonly D[],
  x: (d: D) => ChartX,
  xDomain: readonly [ChartX, ChartX] | undefined,
  s: ChartSeries<D>,
): boolean {
  const last = data.findLast((d) => s.getValue(d) !== null)
  if (last === undefined) return false
  if (xDomain === undefined) return true
  const at = +x(last) // a Date's timestamp, or the number itself
  return Number.isNaN(at) || (at >= +xDomain[0] && at <= +xDomain[1])
}
