/**
 * The marks of the bar series of a chart: stacked, grouped or normalized bars on a band x scale,
 * the empty-bin ticks of a slotted chart and the log-axis guard. Ported from the 2.x `Bars` kind;
 * `CartesianChart` composes them with the line and dot marks.
 */
import { barY } from '@tanstack/charts/bar'
import { dot } from '@tanstack/charts/dot'
import { group } from '@tanstack/charts/group'
import { rect } from '@tanstack/charts/rect'
import { ruleY } from '@tanstack/charts/rule'
import { decorative } from '@tanstack/charts/mark/decorative'
import { stack } from '@tanstack/charts/stack'
import { CV } from '../core/theme'
import { arriving, pointedAtEnd } from './bar-arrival'
import { blockRows } from './bars-units'
import type { BlockRow } from './bars-units'
import { INK_STEP_DIM, dimmedPaint, emphasis, focusedPaint, isInkStep } from '../marks'
import { rowX } from '../types'
import type { ChartMarks, ChartSeries, ChartX, PlotContext, PlotRow } from '../types'

export type BarLayout = 'stacked' | 'grouped' | 'normalized'

export const DEFAULT_BAR_OPACITY = 0.85
/** The share of a bar slot kept between two grouped bars. */
const GROUP_PADDING = 0.1

/** One bar's slot in a grouped body of `count` bars, `2 * barHalf` wide: slot to slot, and the bar's width. */
export function groupSlot(barHalf: number, count: number): { step: number; width: number } {
  const step = (2 * barHalf) / (count - GROUP_PADDING)
  return { step, width: step * (1 - GROUP_PADDING) }
}
/** The empty-bin marker's radius, px: the plot's floor clips it to a 2px-high tick. */
const EMPTY_BIN_R = 2
/** The faintest shade told-apart-by-shade series step down to. */
const SHADE_FLOOR = 0.4

/**
 * Bar series that share one color and set no opacity of their own would draw identical bars. They
 * step down from full strength to `SHADE_FLOOR` in series order (the first is the strongest), so the
 * legend swatches and the plot tell them apart by more than the label. A chart with a per-datum
 * `opacity` keeps its own shades. Every bar series leaves with a `fillOpacity`.
 */
export function shadeBars<D>(
  bars: readonly ChartSeries<D>[],
  perDatum: boolean,
): readonly ChartSeries<D>[] {
  return bars.map((b) => {
    const same = bars.filter((o) => o.color === b.color)
    if (perDatum || same.length < 2)
      return { ...b, fillOpacity: b.fillOpacity ?? DEFAULT_BAR_OPACITY }
    const step = (1 - SHADE_FLOOR) / (same.length - 1)
    return { ...b, fillOpacity: 1 - same.indexOf(b) * step }
  })
}

export const paint = (color: string, opacity: number): string =>
  opacity >= 1 ? color : `color-mix(in srgb, ${color} ${Math.round(opacity * 100)}%, transparent)`

/**
 * A slotted chart has no axes to name the hovered bin, and an empty bin has no bar to light. Each bin
 * whose stack sums to zero gets a baseline mark (a half-dot on the plot's floor), hidden until that x
 * is hovered (the same `focus: 'x'` state that takes a drawn bar to full strength). A bin a `focus`
 * holds (keys, a list row) is lit the same way: the rest of the plot dims, so an empty bin must
 * not be the one place with no mark.
 */
function emptyBinTicks<D, X extends ChartX>(
  rows: readonly PlotRow<D, X>[],
  focused: D | null,
): ChartMarks {
  // A gap (`y: null` on every series) is an absence, not a zero: only a bin with a value counts.
  const sums = new Map<string, { row: PlotRow<D, X>; sum: number; values: number }>()
  for (const row of rows) {
    const key = String(row.x instanceof Date ? row.x.getTime() : row.x)
    const entry = sums.get(key) ?? { row, sum: 0, values: 0 }
    if (row.y !== null && Number.isFinite(row.y)) {
      entry.sum += Math.abs(row.y)
      entry.values += 1
    }
    sums.set(key, entry)
  }
  const empty = [...sums.values()].filter((e) => e.values > 0 && e.sum === 0).map((e) => e.row)
  if (empty.length === 0) return []
  const lit = (row: PlotRow<D, X>): boolean => focused !== null && row.datum === focused
  const tick = (group: PlotRow<D, X>[], id: string, fillOpacity: number) =>
    dot(group, {
      id,
      x: rowX,
      y: () => 0,
      r: EMPTY_BIN_R,
      fill: CV.inkMuted,
      fillOpacity,
      states: [{ when: { focus: 'x' }, style: { fillOpacity: 1 } }],
    })
  const held = empty.filter(lit)
  const rest = empty.filter((row) => !lit(row))
  return [
    ...(rest.length > 0 ? [tick(rest, 'empty-bins', 0)] : []),
    ...(held.length > 0 ? [tick(held, 'empty-bins:focused', 1)] : []),
  ]
}

const rowKey = (row: PlotRow<unknown, ChartX>): string =>
  String(row.x instanceof Date ? row.x.getTime() : row.x)

/** The rows by x, in first-seen order. */
function stacksOf<D>(rows: readonly PlotRow<D, ChartX>[]): PlotRow<D, ChartX>[][] {
  const byX = new Map<string, PlotRow<D, ChartX>[]>()
  for (const row of rows) byX.set(rowKey(row), [...(byX.get(rowKey(row)) ?? []), row])
  return [...byX.values()]
}

/** A segment of a clamped stack keeps at least this many px of height, so no part of the stack vanishes. */
export const MIN_SEGMENT_PX = 2

/**
 * The sizes of one side of a stack, fitted to `cap` in proportion: a segment the share would make
 * thinner than `min` keeps `min`, and the rest share out what is left. `floored` holds the segments
 * already at `min`. Returns the sizes in order.
 */
export function fitSegments(
  sizes: readonly number[],
  cap: number,
  min: number,
  floored: ReadonlySet<number> = new Set(),
): number[] {
  if (sizes.length * min >= cap) return sizes.map(() => cap / sizes.length)
  const free = sizes.reduce((acc, v, i) => (floored.has(i) ? acc : acc + v), 0)
  const share = (cap - floored.size * min) / free
  const thin = sizes.flatMap((v, i) => (!floored.has(i) && v * share < min ? [i] : []))
  if (thin.length > 0) return fitSegments(sizes, cap, min, new Set([...floored, ...thin]))
  return sizes.map((v, i) => (floored.has(i) ? min : v * share))
}

/**
 * A stack never draws past the plot's edge: a stack whose total passes a bounded domain is fitted to
 * the edge, its segments scaled in proportion, each (positive and negative part apart) kept at least
 * {@link MIN_SEGMENT_PX} tall, so the upper segments stay readable. A stack inside the domain is left
 * alone, and rows it does not change keep their identity. `plotHeight` is the px the domain spans.
 */
export function clampStacks<D>(
  rows: readonly PlotRow<D, ChartX>[],
  order: readonly string[],
  domain: readonly [number, number],
  plotHeight: number,
): PlotRow<D, ChartX>[] {
  const [lo, hi] = [Math.min(...domain), Math.max(...domain)]
  const min = plotHeight > 0 ? (MIN_SEGMENT_PX * (hi - lo)) / plotHeight : 0
  const cut = new Map<PlotRow<D, ChartX>, PlotRow<D, ChartX>>()
  for (const stack of stacksOf(rows)) {
    const live = stack.toSorted((a, b) => order.indexOf(a.series) - order.indexOf(b.series))
    const sides = [
      { parts: live.filter((r) => r.y !== null && r.y > 0), cap: Math.max(0, hi) },
      { parts: live.filter((r) => r.y !== null && r.y < 0), cap: Math.max(0, -lo) },
    ]
    for (const { parts, cap } of sides) {
      const sizes = parts.map((r) => Math.abs(r.y ?? 0))
      if (sizes.reduce((acc, v) => acc + v, 0) <= cap) continue
      const fitted = fitSegments(sizes, cap, min)
      for (const [i, row] of parts.entries()) {
        const size = fitted[i] ?? 0
        cut.set(row, { ...row, y: (row.y ?? 0) < 0 ? -size || 0 : size })
      }
    }
  }
  return rows.map((row) => cut.get(row) ?? row)
}

/** A bar of a non-zero value is drawn at least this tall, px, so one item never reads as none. */
const MIN_BAR_PX = 4

/**
 * The bars of a non-zero value drawn thinner than {@link MIN_BAR_PX} (a value a few hundredths of the
 * domain) as one bar mark of that height from the baseline, laid out like the bars so it is as wide as its
 * bar and on the side of its sign. A stack is judged by its total. Decorative: the
 * height is a drawing size, never the value the hover chip and the cursor read. A normalized stack has none.
 */
function minBars<D>(
  plot: PlotContext<D, ChartX>,
  rows: readonly PlotRow<D, ChartX>[],
  paint: BarPaint<D>,
  layout: BarLayout,
  order: readonly string[],
  delayOf: DelayOf<D> | undefined,
): ChartMarks {
  if (layout === 'normalized' || !floorIsZero(plot.yDomain) || plot.plotHeight <= 0) return []
  const [lo, hi] = [Math.min(...plot.yDomain), Math.max(...plot.yDomain)]
  const unit = (hi - lo) / plot.plotHeight
  const thin = (value: number): boolean => value !== 0 && Math.abs(value) < MIN_BAR_PX * unit
  const valued = rows.filter((row) => row.y !== null && Number.isFinite(row.y))
  const lifted = new Map<PlotRow<D, ChartX>, number>()
  if (layout === 'grouped') {
    for (const row of valued)
      if (thin(row.y ?? 0)) lifted.set(row, Math.sign(row.y ?? 0) * MIN_BAR_PX * unit)
  } else {
    for (const stack of stacksOf(valued)) {
      const values = stack.map((row) => row.y ?? 0)
      const total = values.reduce((acc, v) => acc + v, 0)
      // One side only: a stack with parts on both sides has a body on each and is never thin.
      if (values.some((v) => v * total < 0) || !thin(total)) continue
      const widest = stack.reduce((a, b) => (Math.abs(b.y ?? 0) > Math.abs(a.y ?? 0) ? b : a))
      lifted.set(widest, Math.sign(total) * MIN_BAR_PX * unit)
    }
  }
  if (lifted.size === 0) return []
  const drawn =
    layout === 'grouped'
      ? rows.map((row) => ({ ...row, y: lifted.get(row) ?? null }))
      : [...lifted].map(([row, y]) => ({ ...row, y }))
  return [
    decorative(
      timedBars(
        barY(drawn, {
          id: 'min-bars',
          x: rowX,
          y: 'y',
          z: 'series',
          fill: paint.fill,
          states: [{ when: { focus: 'x' }, style: { fill: paint.solid } }],
          layout: layout === 'grouped' ? group({ padding: GROUP_PADDING }) : stack({ order }),
        }),
        delayOf,
      ),
    ),
  ]
}

type DelayOf<D> = (d: D, key: string, block?: number) => number | undefined

/** `mark` with its bars timed by `delayOf`; as it is where no series sets one. */
function timedBars<D>(
  mark: ChartMarks[number],
  delayOf: DelayOf<D> | undefined,
): ChartMarks[number] {
  if (delayOf === undefined) return mark
  return arriving(mark, (datum) => {
    // The datum of a bar mark is the row it draws; a block's row carries its index.
    const row = datum as PlotRow<D, ChartX> & { block?: number }
    return delayOf(row.datum, row.series, row.block)
  })
}

/** How a bar row paints: at rest and dimmed (`fill`), at full strength on hover (`solid`). */
type BarPaint<D> = {
  fill: (row: PlotRow<D, ChartX>) => string
  solid: (point: { datum: PlotRow<D, ChartX> }) => string
}

export type BarMarksInput<D> = {
  /** The bar series (already through {@link shadeBars}). */
  bars: readonly ChartSeries<D>[]
  layout: BarLayout
  /** Per-datum opacity by series key; absent, the series' own `fillOpacity` draws. */
  opacityOf?: (d: D, key: string) => number | undefined
  /** The delay each bar arrives at, by datum and series key (`Series.enterDelay`); absent, the bars take no enter. */
  enterDelayOf?: DelayOf<D>
  /** In a visual slot, with the baseline on the plot: empty bins get a hover tick. */
  emptyTicks: boolean
  /** A slot axis (`x.end`): a datum's two ends as numbers. Each bar fills its slot on a continuous x. */
  slot?: ((d: D) => readonly [number, number]) | undefined
  /** A slot axis' bars that draw as a foot (`Series.foot`). */
  footOf?: ((d: D, key: string) => boolean) | undefined
  /** Moves the bar bodies to another paint path (the canvas, `../canvas`); ticks stay where they are. */
  bodies?: (mark: ChartMarks[number]) => ChartMarks[number]
}

export function barMarks<D>(plot: PlotContext<D, ChartX>, input: BarMarksInput<D>): ChartMarks {
  const { bars, layout, opacityOf, emptyTicks, bodies = (mark) => mark } = input
  const delayOf = input.enterDelayOf
  const sharedColor = bars.some((b, i) => bars.findIndex((o) => o.color === b.color) !== i)
  const byKey = new Map(bars.map((b) => [b.key, b]))
  const visibleBars = plot.visible.filter((s) => byKey.has(s.key))
  const rows = visibleBars.flatMap((s) => plot.rows(s.key))
  if (rows.length === 0) return []
  const h = plot.highlighted
  /** The series color, the brand accent for a highlighted datum. */
  const colorOf = (row: PlotRow<D, ChartX>): string | undefined => {
    const bar = byKey.get(row.series)
    if (bar?.highlight?.(row.datum)) return CV.brand
    return bar?.fillOf?.(row.datum) ?? bar?.color
  }
  /** The hovered bar: an ink-step bar rises through `focusedPaint`, as the focused one does, so it stands out from the bars that recede. */
  const solid = ({ datum }: { datum: PlotRow<D, ChartX> }): string => {
    const color = colorOf(datum)
    if (color === undefined) return 'transparent'
    return isInkStep(color) ? focusedPaint(color) : color
  }
  const fill = (row: PlotRow<D, ChartX>): string => {
    const bar = byKey.get(row.series)
    const color = colorOf(row)
    if (!bar || color === undefined) return 'transparent'
    const base = opacityOf?.(row.datum, row.series) ?? bar.fillOpacity ?? DEFAULT_BAR_OPACITY
    const strength = base * emphasis(h, { key: row.series })
    if (plot.focused === null) return paint(color, strength)
    // A `focus` holding a datum dims every other bar (`dimmedPaint`: the dark card's floor included)
    // and lifts the focused one past its resting color (`focusedPaint`).
    if (row.datum === plot.focused) return focusedPaint(color)
    // An ink-step bar fades by opacity (`INK_STEP_DIM`): `dimmedPaint`'s floor is its own color. It fades here, in its
    // paint, so a focus held outside the chart (a table row, a list) dims it as it dims a hue; a state the engine
    // resolves on its own hover never ran for such a focus.
    if (isInkStep(color)) return paint(color, strength * INK_STEP_DIM)
    return dimmedPaint(color, strength)
  }
  const order = visibleBars.map((s) => s.key)
  // The line the parts over and under it are read from.
  const underLine = visibleBars.some((s) => s.under === true)
    ? [decorative(ruleY([0], { id: 'under-line', stroke: CV.inkMuted, strokeWidth: 1 }))]
    : []
  if (input.slot !== undefined)
    return [
      ...slotBars(
        plot,
        rows,
        input.slot,
        { fill, solid },
        layout,
        order,
        delayOf,
        sharedColor,
        input.footOf,
        new Set(visibleBars.flatMap((s) => (s.under === true ? [s.key] : []))),
      ).map(bodies),
      ...underLine,
      ...(emptyTicks ? emptyBinTicks(rows, plot.focused) : []),
    ]
  // A floating bar (a waterfall step) spans its base to its value: no stack.
  const base = visibleBars.find((s) => s.base !== undefined)?.base
  if (base !== undefined)
    return [
      bodies(
        timedBars(
          barY(rows, {
            id: 'bars',
            x: rowX,
            y1: (row: PlotRow<D, ChartX>) => base(row.datum),
            y2: 'y',
            z: 'series',
            fill,
            states: [{ when: { focus: 'x' }, style: { fill: solid } }],
          }),
          delayOf,
        ),
      ),
    ]
  // A stack stops at the plot's edge: a total past a bounded domain would overrun it.
  // A zero value stays a row: a rect of no height paints nothing and keeps the keyboard and hover readout.
  const drawn =
    layout === 'stacked' ? clampStacks(rows, order, plot.yDomain, plot.plotHeight) : rows
  // Blocks count the value, so a share or a stack fitted to the edge draws solid.
  const blocks =
    layout !== 'normalized' && drawn.every((row, i) => row === rows[i])
      ? blockRows(plot, rows, visibleBars, order, layout === 'stacked')
      : undefined
  return [
    ...(blocks === undefined ? [] : [blockMarks(blocks, { fill, solid }, layout, delayOf, bodies)]),
    ((mark) => (blocks === undefined ? bodies(timedBars(mark, delayOf)) : mark))(
      barY(drawn, {
        id: 'bars',
        x: rowX,
        y: 'y',
        z: 'series',
        // Under blocks the solid bar is unpainted and still holds the points: hover, keyboard, tooltip.
        ...(blocks === undefined
          ? {
              fill,
              // Series of one color differ by shade alone: a surface hairline keeps stacked segments apart.
              ...(sharedColor && layout !== 'grouped' && { stroke: CV.surface, strokeWidth: 1 }),
              // The hovered x is its own highlight: the bar reads at full strength.
              states: [{ when: { focus: 'x' as const }, style: { fill: solid } }],
            }
          : { fill: 'transparent' }),
        layout:
          layout === 'grouped'
            ? group({ padding: GROUP_PADDING })
            : stack({ order, ...(layout === 'normalized' && { offset: 'normalize' }) }),
      }),
    ),
    ...underLine,
    ...(emptyTicks ? emptyBinTicks(rows, plot.focused) : []),
    ...minBars(plot, rows, { fill, solid }, layout, order, delayOf),
  ]
}

/** The height of a `foot` bar, px. */
const FOOT_PX = 6
/** The share of a slot's own length left free at each side of its bar. */
export const SLOT_GAP = 0.1

/**
 * The bars of a slot axis: each stands from its slot's start to its end, a tenth free at either side,
 * so a part hour is as wide as it is long. Stacked, grouped (side by side inside the slot) or
 * normalized as on a band.
 */
function slotBars<D>(
  plot: PlotContext<D, ChartX>,
  rows: readonly PlotRow<D, ChartX>[],
  slot: (d: D) => readonly [number, number],
  paint: BarPaint<D>,
  layout: BarLayout,
  order: readonly string[],
  delayOf: DelayOf<D> | undefined,
  sharedColor: boolean,
  footOf: ((d: D, key: string) => boolean) | undefined,
  hanging: ReadonlySet<string>,
): ChartMarks {
  const [lo, hi] = [Math.min(...plot.yDomain), Math.max(...plot.yDomain)]
  const unit = plot.plotHeight > 0 ? (hi - lo) / plot.plotHeight : 0
  const drawn =
    layout === 'stacked' ? clampStacks(rows, order, plot.yDomain, plot.plotHeight) : rows
  const boxes = stacksOf(drawn).flatMap((stack) => {
    const live = stack
      .filter((r) => r.y !== null && Number.isFinite(r.y))
      .toSorted((a, b) => order.indexOf(a.series) - order.indexOf(b.series))
    const sum = live.reduce((acc, r) => acc + Math.abs(r.y ?? 0), 0)
    const tops = { up: 0, down: 0 }
    return live.map((row) => {
      const [start, end] = slot(row.datum)
      const inner = [start + SLOT_GAP * (end - start), end - SLOT_GAP * (end - start)] as const
      const value = layout === 'normalized' ? (sum === 0 ? 0 : (row.y ?? 0) / sum) : (row.y ?? 0)
      const side = value < 0 ? 'down' : 'up'
      const from = layout === 'grouped' ? 0 : tops[side]
      tops[side] += value
      // A non-zero value is never drawn as nothing.
      const least = (live.length === 1 || layout === 'grouped' ? MIN_BAR_PX : MIN_SEGMENT_PX) * unit
      const foot = footOf?.(row.datum, row.series) === true
      const size = foot
        ? (hanging.has(row.series) || value < 0 ? -FOOT_PX : FOOT_PX) * unit
        : value === 0 || layout === 'normalized'
          ? value
          : Math.sign(value) * Math.max(Math.abs(value), least)
      let [x1, x2] = [inner[0], inner[1]]
      if (layout === 'grouped' && order.length > 1) {
        const { step, width } = groupSlot((inner[1] - inner[0]) / 2, order.length)
        x1 = inner[0] + order.indexOf(row.series) * step
        x2 = x1 + width
      }
      const date = row.x instanceof Date
      return {
        ...row,
        x1: date ? new Date(x1) : x1,
        x2: date ? new Date(x2) : x2,
        from: foot ? 0 : from,
        to: foot ? size : from + size,
      }
    })
  })
  type Box = (typeof boxes)[number]
  // A rect takes one paint, so the boxes that draw alike are one mark.
  const byPaint = new Map<string, Box[]>()
  for (const box of boxes) {
    const key = JSON.stringify([paint.fill(box), paint.solid({ datum: box })])
    byPaint.set(key, [...(byPaint.get(key) ?? []), box])
  }
  return [...byPaint].map(([key, alike], i) => {
    const [fill, solid] = JSON.parse(key) as [string, string]
    const boxed = pointedAtEnd(
      rect(alike, {
        id: `bars:${i}`,
        x: rowX,
        x1: 'x1',
        x2: 'x2',
        y: 'to',
        y1: 'from',
        y2: 'to',
        z: 'series',
        key: (box: Box) =>
          `${box.series}:${String(box.x instanceof Date ? box.x.getTime() : box.x)}`,
        inset: 0,
        fill,
        ...(sharedColor && layout !== 'grouped' && { stroke: CV.surface, strokeWidth: 1 }),
        states: [{ when: { focus: 'x' }, style: { fill: solid } }],
      }),
    ) as unknown as ChartMarks[number]
    return timedBars(boxed, delayOf)
  })
}

/** The blocks of a unit chart as one decorative mark, each its own rect with its own arrival. */
function blockMarks<D>(
  blocks: BlockRow<D>[],
  paint: BarPaint<D>,
  layout: BarLayout,
  delayOf: DelayOf<D> | undefined,
  bodies: (mark: ChartMarks[number]) => ChartMarks[number],
): ChartMarks[number] {
  return bodies(
    decorative(
      timedBars(
        barY(blocks, {
          id: 'bar-blocks',
          x: rowX,
          y1: 'from',
          y2: 'to',
          z: 'series',
          key: (row: BlockRow<D>) => `${row.series}:${String(row.x)}:${row.block ?? ''}`,
          fill: paint.fill,
          states: [{ when: { focus: 'x' }, style: { fill: paint.solid } }],
          ...(layout === 'grouped' && { layout: group({ padding: GROUP_PADDING }) }),
        }),
        delayOf,
      ),
    ),
  )
}

/** Whether the baseline (y = 0) is on the plot: not on a log axis, not in a domain that starts above it. */
export function floorIsZero(domain: readonly [number, number] | undefined): boolean {
  return domain === undefined || (domain[0] <= 0 && domain[1] >= 0)
}
