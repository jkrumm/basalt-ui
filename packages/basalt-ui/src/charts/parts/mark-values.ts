/**
 * `tooltip={{ at: 'marks' }}`: each series writes its value on its own mark at the focused x, in place
 * of the box. Every x's labels are placed once, apart from each other, and stay unpainted until the
 * engine focuses that x (pointer, key, tap, shared cursor) or a `focus` holds its datum.
 */
import { decorative } from '@tanstack/charts/mark/decorative'
import { text } from '@tanstack/charts/text'
import { BASALT } from '../../tokens'
import type { Series } from '../contract'
import { BAR_BODY, CV } from '../core/theme'
import { estimateWidth } from '../label-place'
import { plotScales } from '../seams/plot-scales'
import { rowX } from '../types'
import type { ChartMarks, ChartX, PlotContext, PlotRow } from '../types'
import { groupSlot, SLOT_GAP } from './bars-marks'

const SIZE = BASALT.text.micro
/** From one label's middle to the next's, px: the font's box and a pixel of air. */
const ROW_PX = SIZE + 3
/** From a mark's value up to its label's middle, px. */
const LIFT_PX = SIZE / 2 + 3

/**
 * The labels of one x, apart: their wanted middles in px from the plot's top, moved the least that
 * keeps them `ROW_PX` apart inside `height`. `null` drops a label the height has no row for. Returns
 * the middles in the order given.
 */
export function apart(wanted: readonly number[], height: number): (number | null)[] {
  const [first, last] = [SIZE / 2, Math.max(SIZE / 2, height - SIZE / 2)]
  const rows = Math.max(1, Math.floor((last - first) / ROW_PX) + 1)
  const order = wanted.map((y, i) => ({ y, i })).toSorted((a, b) => a.y - b.y || a.i - b.i)
  const kept = order.slice(0, rows)
  const out: (number | null)[] = wanted.map(() => null)
  const placed: number[] = []
  for (const { y } of kept)
    placed.push(Math.max(Math.min(Math.max(y, first), last), (placed.at(-1) ?? -Infinity) + ROW_PX))
  // Pushed past the floor: back up from the bottom.
  for (let k = placed.length - 1, floor = last; k >= 0; k -= 1) {
    placed[k] = Math.min(placed[k] as number, floor)
    floor = (placed[k] as number) - ROW_PX
  }
  kept.forEach(({ i }, k) => (out[i] = placed[k] as number))
  return out
}

/** How far bar `index` of `count` stands from the middle of a grouped body `body` wide. */
export function groupShift(index: number, count: number, body: number): number {
  const { step, width } = groupSlot(body / 2, count)
  return -body / 2 + index * step + width / 2
}

/** The width of a row's grouped body, as a share of the plot: its slot's, else its band's. */
function bodyOf<D>(
  plot: PlotContext<D, ChartX>,
  bars: readonly string[],
  slot: ((d: D) => readonly [number, number]) | undefined,
): (row: PlotRow<D, ChartX>) => number {
  if (slot !== undefined)
    return (row) => {
      const [from, to] = slot(row.datum).map((at) =>
        plot.xFraction(row.x instanceof Date ? new Date(at) : at),
      )
      return ((to ?? 0) - (from ?? 0)) * (1 - 2 * SLOT_GAP)
    }
  const at = [
    ...new Set(bars.flatMap((key) => plot.rows(key).map((r) => plot.xFraction(r.x) ?? 0))),
  ].toSorted((a, b) => a - b)
  const steps = at.slice(1).map((v, i) => v - (at[i] as number))
  const band = (steps.length === 0 ? 1 : Math.min(...steps)) * BAR_BODY
  return () => band
}

type Label<D> = PlotRow<D, ChartX> & {
  text: string
  /** The value the label hangs from, on its series' axis. */
  at: number
  right: boolean
  wanted: number
  dx: number
  dy: number
  anchor: 'start' | 'middle' | 'end'
}

export function markValues<D>(
  plot: PlotContext<D, ChartX>,
  input: {
    series: readonly Series<D>[]
    /** The bar series stand on one another: a label hangs from its segment's top. */
    stacked: boolean
    /** Those segments are shares of their x: a label hangs from its share's top. */
    normalized: boolean
    /** A bar series with `values` writes labels of its own, which a slot axis does not. */
    ownLabels: boolean
    /** Bars side by side: each label stands over its own. `slot` on a slot axis. */
    grouped?: { slot: ((d: D) => readonly [number, number]) | undefined } | undefined
    format: (series: Series<D>, value: number, datum: D) => string
    between: (from: string, to: string) => string
    /** A datum whose labels stay painted beside the focused one's: a tapped slot. */
    held?: D | null
  },
): ChartMarks {
  const { series, stacked, format, between } = input
  const { plotWidth, plotHeight } = plot
  if (plotWidth <= 0 || plotHeight <= 0) return []
  const scaleOf = (right: boolean) =>
    plotScales(
      {
        plotWidth,
        plotHeight,
        yDomain: right ? (plot.y2Domain ?? plot.yDomain) : plot.yDomain,
        ...((right ? plot.y2Log : plot.yLog) === true && { yLog: true }),
      },
      [0, 1],
    )
  const [left, right] = [scaleOf(false), scaleOf(true)]
  const tops = new Map<string, number>()
  const columns = new Map<string, Label<D>[]>()
  const shown = new Set(plot.visible.map((s) => s.key))
  const totals = new Map<string, number>()
  if (input.normalized)
    for (const s of series) {
      if (s.mark !== 'bar' || !shown.has(s.key)) continue
      for (const row of plot.rows(s.key)) {
        const column = String(row.x instanceof Date ? row.x.getTime() : row.x)
        totals.set(column, (totals.get(column) ?? 0) + Math.abs(row.y ?? 0))
      }
    }
  const bars = series.filter((s) => s.mark === 'bar' && shown.has(s.key)).map((s) => s.key)
  const body = input.grouped === undefined ? undefined : bodyOf(plot, bars, input.grouped.slot)
  for (const s of series) {
    if (!shown.has(s.key)) continue
    // A bar series with `values` has its labels, and they stand where these would.
    const silent =
      s.tooltip === false ||
      (input.ownLabels && s.mark === 'bar' && s.values !== undefined && s.values !== false)
    const onRight = s.axis === 'right'
    const [lo, hi] = [onRight ? (plot.y2Domain ?? plot.yDomain) : plot.yDomain].flatMap((d) => [
      Math.min(...d),
      Math.max(...d),
    ]) as [number, number]
    for (const row of plot.rows(s.key)) {
      if (row.y === null || !Number.isFinite(row.y)) continue
      const column = String(row.x instanceof Date ? row.x.getTime() : row.x)
      const value = row.y
      let at = value
      if (s.mark === 'bar' && (stacked || input.normalized)) {
        const side = `${value < 0}:${column}`
        const share = input.normalized ? value / (totals.get(column) || 1) : value
        at = (tops.get(side) ?? 0) + share
        tops.set(side, at)
      }
      // A zero bar is no mark to hang a value on; every other series has its point at zero.
      if (silent || (s.mark === 'bar' && value === 0)) continue
      at = Math.min(Math.max(at, lo), hi)
      const low = s.mark === 'band' ? s.low(row.datum) : undefined
      // A band with either edge missing is a gap: nothing is drawn, so nothing is written.
      if (low !== undefined && (low === null || !Number.isFinite(low))) continue
      const words =
        low === undefined
          ? format(s, value, row.datum)
          : between(format(s, low, row.datum), format(s, value, row.datum))
      const dx =
        s.mark === 'bar' && body !== undefined
          ? groupShift(bars.indexOf(s.key), bars.length, body(row)) * plotWidth
          : 0
      const x = (plot.xFraction(row.x) ?? 0) * plotWidth + dx
      const half = estimateWidth(words, SIZE) / 2
      const labels = columns.get(column) ?? []
      labels.push({
        ...row,
        text: words,
        at,
        right: onRight,
        wanted: (onRight ? right : left).y(at) - LIFT_PX,
        dx,
        dy: 0,
        anchor: x < half ? 'start' : x > plotWidth - half ? 'end' : 'middle',
      })
      columns.set(column, labels)
    }
  }
  const placed = [...columns.values()].flatMap((labels) => {
    const ys = apart(
      labels.map((l) => l.wanted),
      plotHeight,
    )
    return labels.flatMap((label, i) => {
      const y = ys[i]
      return y === null || y === undefined
        ? []
        : // The text stands on its value's own pixel, moved by what the placing asked.
          [{ ...label, dy: y - (label.wanted + LIFT_PX) }]
    })
  })
  const held = (label: Label<D>): boolean =>
    label.datum === plot.focused || label.datum === input.held
  return (
    [
      { id: 'mark-values', lit: false, onRight: false },
      { id: 'mark-values:held', lit: true, onRight: false },
      { id: 'mark-values-y2', lit: false, onRight: true },
      { id: 'mark-values-y2:held', lit: true, onRight: true },
    ] as const
  ).flatMap(({ id, lit, onRight }) => {
    const rows = placed.filter((l) => l.right === onRight && held(l) === lit)
    if (rows.length === 0) return []
    return [
      decorative(
        text(rows, {
          id,
          x: rowX,
          y: 'at',
          ...(onRight && plot.y2 !== undefined && { yScale: plot.y2 }),
          text: 'text',
          key: (l: Label<D>) => `${l.series}:${String(l.x instanceof Date ? l.x.getTime() : l.x)}`,
          dx: (l: Label<D>) => l.dx,
          dy: (l: Label<D>) => l.dy,
          anchor: (l: Label<D>) => l.anchor,
          fontSize: SIZE,
          fontWeight: 600,
          fill: lit ? CV.ink : 'transparent',
          ...(!lit && { states: [{ when: { focus: 'x' }, style: { fill: CV.ink } }] }),
        }),
      ),
    ]
  }) as unknown as ChartMarks
}
