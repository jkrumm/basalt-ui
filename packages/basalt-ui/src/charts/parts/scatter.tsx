/**
 * `Scatter` — one mark per row on two numeric axes, over `CartesianChart`. The pointer focuses the
 * point nearest in both dimensions, named points carry a text label that never lies over another
 * label or a dot, and either axis runs linear or log, up or down.
 */
import { decorative } from '@tanstack/charts/mark/decorative'
import { text } from '@tanstack/charts/text'
import { useId } from 'react'
import type { ReactElement } from 'react'
import { BASALT } from '../../tokens'
import { useFormat } from '../../core/format'
import { EXACT_DIGITS } from '../../format/shared'
import { mark } from '../../core/messages/mark'
import { useMessages } from '../../core/messages/use-messages'
import type {
  CartesianChartBase,
  ChartMarks,
  ChartName,
  ChartTooltipConfig,
  ChartPlot,
  LegendEntry,
  Paint,
  Series,
  SeriesColor,
  XConfig,
  YConfig,
} from '../contract'
import { CV } from '../core/theme'
import { recordPlacedLabels } from '../label-obstacles'
import { placeWith } from '../label-place'
import type { LabelBox, PlacedLabel } from '../chart-labels'
import { measure } from '../label-widths'
import { cssColor } from './cartesian-adapt'
import { CartesianPlot } from './cartesian'
import type { PlotLayer } from './cartesian'

/** One group of points: its legend entry and color. */
export type ScatterSeries = { key: string; label: string; color?: SeriesColor }

/** A mark with its own legend entry: drawn while the reader leaves the entry on. */
export type ScatterMark<D> = {
  /** Unique among the marks and the `series` keys. */
  key: string
  label: string
  /** The mark's color, a pair from the series file. Default muted ink. */
  color?: SeriesColor
  /** The legend swatch. Default `'solid'`, a line. */
  swatch?: LegendEntry['swatch']
  /** The engine marks, as the function form of `marks` draws them; `ink` is `color` as CSS. */
  draw: (plot: ChartPlot<D>, ink: string) => ChartMarks
}

/** The x axis of a `Scatter`: a `CartesianChart` x whose values are numbers. */
export type ScatterX<D> = Omit<XConfig<D, number>, 'domain'> & {
  /**
   * `false` draws no x readout on the axis for any focused point; the ticks stay and the tooltip is
   * unchanged. Default `true`.
   */
  readout?: boolean
  /** A fixed `[from, to]`; `from` above `to` reverses the axis. Default: the data's extent. */
  domain?: readonly [number, number]
}

/** The y axis of a `Scatter`: the `CartesianChart` y, and the value of a row. */
export type ScatterY<D> = Omit<YConfig, 'side' | 'gutter' | 'domain'> & {
  /** A row without a y (`null`) is not drawn. */
  value: (d: D) => number | null
  /** A fixed `[from, to]`; `from` above `to` reverses the axis. Default: `CartesianChart`'s for dots. */
  domain?: [number, number]
}

export type ScatterProps<D> = Pick<
  CartesianChartBase<D>,
  | 'data'
  | 'zones'
  | 'refLines'
  | 'focus'
  | 'selection'
  | 'phase'
  | 'height'
  | 'initialSize'
  | 'summary'
  | 'table'
  | 'renderer'
> &
  ChartName & {
    x: ScatterX<D>
    y: ScatterY<D>
    /** A point's name: the tooltip title, and its text on the plot when `labelled`. */
    name: (d: D) => string
    /** The points that carry their name on the plot. A label with no free room is left out. */
    labelled?: (d: D) => boolean
    /** A point's radius in px. Default the kit's dot radius. */
    radius?: (d: D) => number
    /** A point's opacity, 0 to 1: a dimmed point. The focused point draws in full. Default 1. */
    opacity?: (d: D) => number
    /** A point drawn as a ring, not a disc: a value that stands apart, such as a fallback measure. */
    hollow?: (d: D) => boolean
    /**
     * What joins or circles the points. A function draws them always; a list gives each mark a legend
     * entry the reader toggles.
     */
    marks?: CartesianChartBase<D>['marks'] | readonly ScatterMark<D>[]
    /** The groups the points fall in, with `seriesOf`. Default: one series in neutral ink. */
    series?: readonly ScatterSeries[]
    /** The `key` of the group a row is in; a row of no listed group is not drawn. */
    seriesOf?: (d: D) => string
    /** A status per point, as a dot series takes it: the point draws in its tone. */
    paint?: Paint<D>
    /** The tooltip's rows for the focused point, under its name, in place of the y and x rows. */
    tooltip?: Required<Pick<ChartTooltipConfig<D>, 'rows'>>
  }

/** Room a log axis keeps past its end points, so a dot there is drawn whole. */
const LOG_PAD = 1.15
const LABEL_GAP = 3

/** A page's marks drawn but never focused or clicked: the pointer names the points alone. */
const inert = (marks: ChartMarks): ChartMarks => marks.map((m) => decorative(m))

/** A log x with no domain of its own, padded past its positive values. */
function logDomain<D>(data: readonly D[], x: (d: D) => number): [number, number] | undefined {
  let lo = Number.POSITIVE_INFINITY
  let hi = Number.NEGATIVE_INFINITY
  for (const d of data) {
    const v = x(d)
    if (!(v > 0) || !Number.isFinite(v)) continue
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  return lo > hi ? undefined : [lo / LOG_PAD, hi * LOG_PAD]
}

/**
 * The labels of the points `of` names, in the plot's px: the larger point first, each on the first of
 * eight spots that clears the plot's edge, every dot and every label placed before it.
 */
export function scatterLabels<D>(
  points: readonly { datum: D; x: number; y: number; r: number }[],
  of: { name: (d: D) => string; labelled: (d: D) => boolean },
  frame: { width: number; height: number },
): (PlacedLabel & { datum: D })[] {
  const size = BASALT.text.micro
  const taken: LabelBox[] = points.map((p) => ({
    left: p.x - p.r,
    top: p.y - p.r,
    width: 2 * p.r,
    height: 2 * p.r,
  }))
  const out: (PlacedLabel & { datum: D })[] = []
  const named = points.filter((p) => of.labelled(p.datum)).toSorted((a, b) => b.r - a.r)
  for (const p of named) {
    const { placed } = placeWith(
      measure,
      [{ key: String(out.length), text: of.name(p.datum), x: p.x, y: p.y }],
      frame,
      // Past the dot's own box: its radius is the gap's floor.
      { gap: p.r + LABEL_GAP, obstacles: taken, size },
    )
    const label = placed[0]
    if (label === undefined) continue
    taken.push(label)
    out.push({ ...label, datum: p.datum })
  }
  return out
}

/**
 * Points on two numeric axes: each row one dot, with a name, an optional radius and group. The
 * pointer (or a finger) focuses the point nearest in both dimensions, arrow keys step the points
 * from left to right, and `focus` links a table to them. `labelled` names the points that carry their
 * text on the plot, placed so no label lies over another or over a dot. Either axis takes
 * `scale: 'log'`, and a `domain` from high to low reverses it. `zones` with `axis: 'x'` mark ranges of x
 * with a caption. `tooltip.rows` gives a point's tooltip its own rows under its name, in place of the
 * y and x rows; `x.readout: false` also keeps the focused point's x off the axis.
 *
 * `marks` draws what joins or circles the points (a line per group, a frontier, rings), from the
 * engine marks of `basalt-ui/charts` on the plot's scales. They draw under the dots and take neither
 * the pointer nor a click; `plot.visible` names the series the legend shows. A list of
 * `{ key, label, color, swatch, draw }` instead of one function gives each mark a legend entry the
 * reader toggles. `opacity` dims single points and `hollow` draws them as rings. `selection` takes
 * a click or Enter on the point nearest the pointer.
 *
 * @useWhen two measures of the same things are compared, and which thing is which matters
 * @neverWhen x is time or a category and the order is the point (use Lines or Bars)
 * @instead CartesianChart, Lines, Bars
 *
 * @example
 * <Scatter
 *   label="Response time against request volume"
 *   data={routes}
 *   x={{ value: (d) => d.requests, scale: 'log', title: 'Requests a day' }}
 *   y={{ value: (d) => d.p95, title: 'p95 ms' }}
 *   name={(d) => d.route}
 *   labelled={(d) => d.p95 > 800}
 *   marks={(plot) => [lineY(plot.data, { x: (d) => d.requests, y: (d) => d.p95 })]}
 *   selection={{ selected: route, onSelect: setRoute }}
 * />
 */
export function Scatter<D>(props: ScatterProps<D>): ReactElement {
  const {
    x,
    y,
    name,
    labelled,
    radius,
    opacity,
    hollow,
    series,
    seriesOf,
    paint,
    tooltip,
    marks,
    data,
    ...rest
  } = props
  const layered = typeof marks === 'object' && marks.length > 0
  const id = useId()
  const t = useMessages(mark)
  // The tooltip, the table and the summary read the true value, never the axis' short form.
  const numbers = useFormat()
  const exact = (v: number): string => numbers.number(v, EXACT_DIGITS)
  const writeX = (v: number): string => x.format?.(v) ?? exact(v)
  const writeY = (v: number): string => y.format?.(v) ?? exact(v)
  const { value: yValue, ...yAxis } = y
  const [from, to] = y.domain ?? []
  const groups: readonly ScatterSeries[] = series ?? [
    { key: 'points', label: y.title ?? props.label },
  ]
  // The one unnamed series is no legend entry beside the marks' own.
  const unnamed = series === undefined && layered
  const groupOf = (d: D): string => seriesOf?.(d) ?? (groups[0] as ScatterSeries).key
  // The plotted y: a value past a fixed domain sits on its edge, and the cursor names it there.
  const turnedY = from !== undefined && to !== undefined && from > to
  const plottedY = (d: D): number | null => {
    // A row of no listed group, or with no place on a log x, is no point.
    if (!groups.some((g) => g.key === groupOf(d)) || (x.scale === 'log' && !(x.value(d) > 0)))
      return null
    const v = yValue(d)
    if (v === null || from === undefined || to === undefined) return v
    return Math.min(Math.max(v, Math.min(from, to)), Math.max(from, to))
  }
  const domain = x.domain ?? (x.scale === 'log' ? logDomain(data, x.value) : undefined)
  const dots: Series<D>[] = groups.map((g) => ({
    ...g,
    mark: 'dot',
    y: (d) => (groupOf(d) === g.key ? yValue(d) : null),
    format: writeY,
    ...(unnamed && { legend: false as const }),
    // Own rows replace the series' y row too.
    ...(tooltip !== undefined && { tooltip: false as const }),
    ...(radius !== undefined && { r: radius }),
    ...(paint !== undefined && { paint }),
  }))

  // `plot.y` maps an ascending domain; on a reversed one the same value sits mirrored.
  const turned = (plot: ChartPlot<D>): ChartPlot<D> =>
    turnedY ? { ...plot, y: (v, axis) => plot.plotHeight - plot.y(v, axis) } : plot
  const labels = labelled
    ? (plot: ChartPlot<D>) => {
        // A series' rows are the whole data, so a row is read once, under the group it is in.
        const shown = new Set(plot.visible.map((s) => s.key))
        const pixelY = turned(plot).y
        const points = plot.data.flatMap((d) => {
          const v = plottedY(d)
          const px = plot.x(x.value(d))
          return v === null || px === null || !shown.has(groupOf(d))
            ? []
            : [{ datum: d, x: px, y: pixelY(v), r: radius?.(d) ?? BASALT.dotR }]
        })
        const placed = scatterLabels(
          points,
          { name, labelled },
          {
            width: plot.plotWidth,
            height: plot.plotHeight,
          },
        )
        // The zone and rule captions, placed after the marks, keep clear of these.
        recordPlacedLabels(placed)
        return placed.map((l) =>
          decorative(
            text([l.datum], {
              id: `scatter-label-${l.key}`,
              x: x.value,
              y: (d: D) => plottedY(d) as number,
              text: () => l.text,
              dx: l.dx,
              dy: l.dy,
              anchor: l.textAnchor,
              fontSize: l.size,
              fill: CV.ink,
            }),
          ),
        )
      }
    : undefined

  const drawn = (draw: (plot: ChartPlot<D>) => ChartMarks) => (plot: ChartPlot<D>) =>
    inert(draw(turned(plot)))
  const layers: PlotLayer<D>[] | undefined =
    typeof marks === 'object'
      ? marks.map((m) => {
          const color = m.color === undefined ? CV.inkMuted : cssColor(m.color)
          return {
            key: m.key,
            label: m.label,
            color,
            swatch: m.swatch ?? 'solid',
            draw: drawn((plot) => m.draw(plot, color)),
          }
        })
      : undefined

  const { title: xName, readout: xReadout, ...xAxis } = x
  const describe = (): string => {
    const extent = (read: (d: D) => number | null, write: (v: number) => string, title: string) => {
      const values = data.flatMap((d) => read(d) ?? [])
      if (values.length === 0) return ''
      const lo = values.reduce((a, b) => Math.min(a, b))
      const hi = values.reduce((a, b) => Math.max(a, b))
      return `${title}: ${t('mark.rangeBetween', write(lo), write(hi))}.`
    }
    return [extent(x.value, writeX, xName ?? 'x'), extent(yValue, writeY, y.title ?? 'y')]
      .filter(Boolean)
      .join(' ')
  }
  const summary = rest.summary ?? describe()

  return (
    <CartesianPlot<D>
      {...rest}
      data={data}
      // The axis' formatters are typed over numbers; the host calls them with what `x.value` returns.
      x={
        {
          ...xAxis,
          ...(xName !== undefined && { title: xName }),
          ...(domain && { domain }),
        } as CartesianChartBase<D>['x']
      }
      y={yAxis}
      series={dots}
      summary={summary}
      // A cursor group of its own: a point is named by x and y, which no other chart shares.
      cursor={`scatter-${id}`}
      tooltip={{
        // The group is this chart's own, so a cursor set by its arrow keys paints the tooltip too.
        follow: true,
        formatHeader: name,
        rows: tooltip?.rows ?? ((d) => [{ label: xName ?? 'x', value: writeX(x.value(d)) }]),
      }}
      nearest={{ y: plottedY, descending: domain !== undefined && domain[0] > domain[1] }}
      rowName={name}
      {...(xReadout === false && { xReadout })}
      {...(labels && { marks: labels })}
      {...(typeof marks === 'function' && { underlay: drawn(marks) })}
      {...(layers && { layers })}
      {...((opacity || hollow) && { dotLook: { opacity, hollow } })}
    />
  )
}
