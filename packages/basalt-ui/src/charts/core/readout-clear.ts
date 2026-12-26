/**
 * Keeping the axis hover readout off the tick labels. The crosshair draws the focused x and y value
 * on the axes at the pointer (`crosshairMarks`); a tick label under it reads as one garbled string
 * (`18194`, `Apr Apr 2`). The engine hands a tick label's opacity callback the live focus after
 * layout (it restores the base opacity when focus clears and never re-thins), so a label whose box the
 * readout would cover is blanked while it is focused: the readout replaces the tick it lands on.
 *
 * A tick goes only where the chip lands on it: both boxes are measured with the engine's own width
 * table and the chip's grows by its halo, so a neighbour the chip stands clear of keeps its label.
 */
import type { ChartValue } from '@tanstack/charts/types/core'
import { captionWidth } from '../axis-gaps'
import { measureChartText } from '../text-measure'
import { wholeName } from './category-labels'

type Anchor = 'start' | 'middle' | 'end'
type Span = readonly [from: number, to: number]

/** The part of the engine's focus a tick label reads: where the readouts sit and the values they name. */
export type ReadoutFocus = {
  readonly primary: {
    readonly x: number
    readonly y: number
    readonly xValue: ChartValue
    /** The focused datum's own y (the engine's `FocusItem.yValue`). */
    readonly yValue?: ChartValue
    /** The engine's `FocusItem.yInterval` and `y2Value`: a difference interval's y chip prints its `y2Value`, its end. */
    readonly yInterval?: 'range' | 'difference'
    readonly y2Value?: ChartValue
  }
} | null

/** The y value the engine's y chip prints: a difference interval's end (`y2Value`), else the datum's `yValue`. */
function chipYValue(point: NonNullable<ReadoutFocus>['primary']): ChartValue | undefined {
  return point.yInterval === 'difference' && point.y2Value !== undefined
    ? point.y2Value
    : point.yValue
}

/** Where a value sits along its axis: 0 at the plot's left (x) or bottom (y) edge, 1 at the far edge; `null` when unknown. */
export type EdgeShare = (value: ChartValue) => number | null

/**
 * The plot's lower-left corner: the x chip at the left edge reaches the y gutter's lowest tick, and the
 * y chip at the floor reaches the x tick row, so each cross-axis tick is blanked only where the other
 * axis' chip lands on it, in px of the laid-out plot.
 */
export type Corner = {
  x: EdgeShare
  y: EdgeShare
  /** The laid-out plot's size, px, read when the hover asks. */
  plot: () => { width: number; height: number }
  /** What the x and the y chip print. */
  xText: (value: ChartValue) => string
  yText: (value: number) => string
  /** Whether the y labels sit inside the plot: they stand above their line, clear of the x chip, and under the y chip. */
  inside: boolean
  /** Whether this chart draws an x chip now (it labels its x axis and does not follow another chart); default yes. */
  xChip?: () => boolean
}

/** The reach of a chip's 6 px halo, which paints over whatever is under it, px. */
const CHIP_HALO = 3
/** The engine's gap between the plot's edge and a chip (the crosshair label's `offset`), px. */
const CHIP_OFFSET = 5
/** How far above the plot's floor a y label's line still reaches into the x chip's row, px. */
const X_CHIP_REACH = 5
/** How far above the plot's floor the y chip still reaches into the x tick row with its halo, px. */
const Y_CHIP_REACH = 6

/** Air kept beside a readout, px: its halo and one clear pixel. */
const READOUT_AIR = CHIP_HALO + 1
/** Air round a chip that is dropped for a tick, px: a platform's glyphs run wider than the estimate. */
const DROPPED_CHIP_AIR = 5
/** Air a band name's chip keeps from the tick labels beside it, px: a chip bolder than its tick never touches the neighbour the thinning placed against the regular name. */
const BAND_CHIP_GAP = 1
/** The inset the engine keeps between a readout and the chart's edge, px (`clampLabel`). */
const EDGE_INSET = 2
/** The weight of the crosshair's chip, which the engine draws bolder than a tick label. */
const CHIP_WEIGHT = 600

/** A caption's width as the engine measures it for its anchor (centred text takes extra room) (its table plus the room a Linux Chrome adds), px: what its thinning placed the names apart by. */
const measuredWidth = (
  text: string,
  fontSize: number,
  fontWeight: number,
  anchor: Anchor = 'middle',
): number =>
  measureChartText(text, {
    fontSize,
    fontScale: 1,
    fontFamily: '',
    fontStyle: 'normal',
    fontStretch: 'normal',
    fontWeight,
    letterSpacing: 0,
    anchor,
    baseline: 'middle',
    direction: 'ltr',
  }).width

/** A readout's line box as a multiple of its font size (Nunito's ascent plus descent, rounded up): what a tick label above or below it must clear. */
const LINE_BOX = 1.37

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi)

/** Whether `value` sits within `reach` px of the plot's floor. */
const atFloor = (corner: Corner, value: ChartValue, reach: number): boolean => {
  const share = corner.y(value)
  return share !== null && share * corner.plot().height <= reach
}

const spanOf = (at: number, width: number, anchor: Anchor): Span =>
  anchor === 'start'
    ? [at, at + width]
    : anchor === 'end'
      ? [at - width, at]
      : [at - width / 2, at + width / 2]

const meet = (a: Span, b: Span): boolean => a[0] < b[1] && b[0] < a[1]

/** One x tick label as the axis draws it: its value, its text, and the anchor and shift that move it off its tick. */
export type XTickLabel = {
  value: ChartValue
  text: string
  /** The whole name, where the axis prints it over two lines and `text` is the wider one. */
  name?: string | undefined
  anchor: Anchor | undefined
  dx: number | undefined
}

const sameValue = (a: ChartValue, b: ChartValue): boolean =>
  a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b

/**
 * Whether the readout of `value` only repeats a tick label: a tick at the same value prints the same text
 * (a band axis names each band, so the focused band's own tick is its reading). The tick then stands as
 * the readout: no tick next to it is blanked for it, and a chart that cannot blank the tick draws no chip.
 */
export const chipRepeatsTick = (
  value: ChartValue,
  readoutText: string,
  ticks: readonly XTickLabel[],
): boolean =>
  ticks.some(
    (t) => sameValue(t.value, value) && wholeName(t.name ?? t.text) === wholeName(readoutText),
  )

/** What one tick label needs to know to find its own box. */
export type XTickText = {
  /** The tick text the axis prints for a value. */
  text: (value: ChartValue) => string
  anchor: (value: ChartValue) => Anchor | undefined
  dx: (value: ChartValue) => number | undefined
}

/**
 * The opacity callback of an x axis: `1`, or `0` while the focused x readout would land on this label.
 * `readoutText` is what the crosshair prints for an x (`null`: it prints none); `width` the chart's, so a readout the engine
 * pushes in from the edge is measured where it is drawn.
 */
export function xTickOpacity(opts: {
  tick: XTickText
  readoutText: (value: ChartValue) => string | null
  fontSize: number
  width: number | undefined
  /** Given, the first tick is also blanked while the y chip sits at the plot's bottom. */
  corner?: Corner | undefined
  /** The axis' tick labels: a readout that only repeats one of them blanks none. */
  ticks?: readonly XTickLabel[] | undefined
}): (context: { value: ChartValue; position: number; focus: ReadoutFocus }) => number {
  const { tick, readoutText, fontSize, width, corner } = opts
  return ({ value, position, focus }) => {
    if (focus === null) return 1
    const { x, xValue } = focus.primary
    if (!Number.isFinite(x)) return 1
    const anchor = tick.anchor(value) ?? 'middle'
    const labelWidth = measuredWidth(tick.text(value), fontSize, 400, anchor)
    const dx = tick.dx(value) ?? 0
    const text = readoutText(xValue)
    if (text !== null) {
      const half = measuredWidth(text, fontSize, CHIP_WEIGHT) / 2
      // A readout that only repeats a tick of its own value sits exactly where that tick does: it replaces it
      // and a neighbour, which the thinning already holds apart from it, needs no air for it.
      const repeats = opts.ticks !== undefined && chipRepeatsTick(xValue, text, opts.ticks)
      // A band name repeated as the readout is drawn where its tick is (a name, not a date or a number, whose
      // chip the engine pushes in from the chart edge).
      const band = repeats && typeof xValue === 'string'
      const centre =
        width === undefined || band
          ? x
          : clamp(x, EDGE_INSET + half, Math.max(EDGE_INSET + half, width - EDGE_INSET - half))
      const air = repeats ? (band ? BAND_CHIP_GAP : 0) : READOUT_AIR
      const readout: Span = [centre - half - air, centre + half + air]
      if (meet(readout, spanOf(position + dx, labelWidth, anchor))) return 0
      // The chip prints the name its own tick prints, though it stands where the pointer is (over the bar of a
      // group, not its band's centre): that tick gives way, so the name is on screen once.
      if (repeats && sameValue(value, xValue)) return 0
    }
    const yValue = chipYValue(focus.primary)
    if (corner === undefined || typeof yValue !== 'number') return 1
    const share = corner.x(value)
    if (share === null || !atFloor(corner, yValue, Y_CHIP_REACH)) return 1
    // Both measured from the plot's left edge: the y chip ends in the gutter, or, with the labels inside
    // the plot, the engine pushes it in from the chart's edge over them.
    const chipEnd = corner.inside
      ? EDGE_INSET + measuredWidth(corner.yText(yValue), fontSize, CHIP_WEIGHT, 'end')
      : -CHIP_OFFSET
    const labelStart = spanOf(share * corner.plot().width + dx, labelWidth, anchor)[0]
    return labelStart < chipEnd + CHIP_HALO ? 0 : 1
  }
}

/**
 * Whether the x readout of `value` would cover one of the tick labels. The engine blanks a tick under the
 * readout only for a chart that holds the focus: a chart that merely follows the shared cursor (the
 * labelled pane under panes with no x axis, a chart the keys moved) is handed no focus, so its readout
 * is dropped where it would cover a tick label: one of those `drawn` on the laid-out plot, else of the
 * axis' own `ticks` placed by their shares of `plotWidth`.
 */
export function chipCoversTick(
  opts: {
    value: ChartValue
    readoutText: string
    fontSize: number
    plotWidth: number
    share: EdgeShare
  } & (
    | { ticks: readonly XTickLabel[]; drawn?: undefined }
    | {
        /** The axis as laid out: where the plot starts in the chart, the chart's width and each label's span from the plot's left edge, px. */
        drawn: { left: number; width: number; labels: readonly Span[] }
      }
  ),
): boolean {
  const { value, readoutText, fontSize, plotWidth, share, drawn } = opts
  const at = share(value)
  if (at === null || plotWidth <= 0) return false
  // Against drawn labels the chip is measured as they were, by the engine's table at its own weight.
  const half =
    drawn === undefined
      ? captionWidth(readoutText, fontSize) / 2
      : measuredWidth(readoutText, fontSize, CHIP_WEIGHT) / 2
  let centre = at * plotWidth
  if (drawn !== undefined) {
    // The engine pushes a chip in from the chart's edge (`clampLabel`).
    const low = EDGE_INSET + half
    centre =
      clamp(drawn.left + centre, low, Math.max(low, drawn.width - EDGE_INSET - half)) - drawn.left
  }
  const readout: Span = [centre - half - DROPPED_CHIP_AIR, centre + half + DROPPED_CHIP_AIR]
  if (drawn !== undefined) return drawn.labels.some((label) => meet(readout, label))
  return opts.ticks.some((tick) => {
    const position = share(tick.value)
    if (position === null) return false
    return meet(
      readout,
      spanOf(
        position * plotWidth + (tick.dx ?? 0),
        captionWidth(tick.text, fontSize),
        tick.anchor ?? 'middle',
      ),
    )
  })
}

/**
 * The opacity callback of a y axis: `0` while the focused y readout, drawn beside the axis, is on this
 * tick's row (`chip`), and for the lowest tick while the x chip sits at the plot's left edge (`corner`).
 */
export function yTickOpacity(opts: {
  fontSize: number
  /** The hover pins its y value beside this axis. */
  chip: boolean
  corner?: Corner | undefined
  /** Where a label stands from its grid line, px: a label inside the plot is on the chip's row by its own place, not its line's. */
  shift?: ((position: number, value: ChartValue) => number) | undefined
}): (context: { value: ChartValue; position: number; focus: ReadoutFocus }) => number {
  const { fontSize, chip, corner, shift } = opts
  // Centres a line box apart or more, the chip and the label do not meet.
  const reach = fontSize * LINE_BOX
  return ({ value, position, focus }) => {
    if (focus === null) return 1
    if (
      chip &&
      Number.isFinite(focus.primary.y) &&
      Math.abs(position + (shift?.(position, value) ?? 0) - focus.primary.y) < reach
    )
      return 0
    if (corner === undefined || corner.inside || corner.xChip?.() === false) return 1
    const { xValue } = focus.primary
    const share = corner.x(xValue)
    if (share === null || !atFloor(corner, value, X_CHIP_REACH)) return 1
    // The x chip, centred on the focus, runs left of the plot's edge into the labels' gutter.
    const half = measuredWidth(corner.xText(xValue), fontSize, CHIP_WEIGHT) / 2
    return share * corner.plot().width < half + CHIP_HALO - 2 ? 0 : 1
  }
}
