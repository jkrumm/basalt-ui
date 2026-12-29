/**
 * `Strips` — one strip per row over a shared linear or logarithmic axis: every value a dot, the middle
 * half of a row as a band, its median as a line with the figure over it. A row of fewer than five values
 * is its dots alone. The dots are spread a little across the band's height, the same way on every draw,
 * so a dense row reads as a density. Built like `IntervalTrack`: its own definition on `core/compile` and
 * the host, because `CartesianChart` has no band y. Past 2,000 dots they paint on the canvas. A dot is
 * chosen by `selection` and offers `actions`.
 */
import { dot } from '@tanstack/charts/dot'
import { decorative } from '@tanstack/charts/mark/decorative'
import { rect } from '@tanstack/charts/rect'
import { ruleX } from '@tanstack/charts/rule'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { text } from '@tanstack/charts/text'
import type { ChartBuildContext, ChartPoint, StoredChartSpec } from '@tanstack/charts/types/core'
import { lazy, Suspense, useId, useMemo, useRef } from 'react'
import type { ReactElement } from 'react'
import type { BasaltProps } from '../../common/props'
import type { Action } from '../../core/action'
import type { ContextPoint } from '../../core/context-trigger'
import type { PointMenu as PointMenuOf } from '../../core/point-menu'
import { reportOnce } from '../../common/validate'
import type { FocusSource } from '../../core/focus-store'
import type { Empty } from '../../core/phase'
import type { Phase, QueryStateLike } from '../../core/ports'
import { useIntl } from '../../core/provider-props'
import { EXACT_DIGITS, numberFormat } from '../../format/shared'
import { BASALT } from '../../tokens'
import { resolveContainerClass } from '../../tokens/size-classes'
import { HEIGHT_MIN } from '../box'
import { onCanvas, useCanvasPaint, wantsCanvas } from '../canvas'
import type { ChartName, ChartSelection } from '../contract'
import { engineRow, xGuide } from '../core/compile'
import type { CartesianDefinition } from '../core/compile'
import { engineTooltip } from '../core/cursor'
import { cardPortal } from '../core/portal'
import { scaleLog, xScaleFor } from '../core/scales'
import { CHART_THEME, CV, GRID_LINE } from '../core/theme'
import { useFocusHandle } from '../focus'
import type { ScenePoint } from '../host'
import type { ChartTooltipRow, ResponsiveChartHeight } from '../types'
import { toChartState } from './cartesian-adapt'
import { fitLabel, slackWidth } from './interval-layout'
import { RowPlot, RowRoot, rowAxis } from './row-plot'
import { stepTrack } from './interval-track'
import { stripStats } from './strip-stats'
import type { StripStats } from './strip-stats'

export type StripsProps<D> = BasaltProps &
  ChartName & {
    /** One datum per dot, in any order. */
    data: readonly D[]
    /** The row a datum sits on (a product, a host). */
    getRow: (d: D) => string
    /** Explicit row order, top to bottom. Default: first seen in `data`. A row with no data still draws. */
    rows?: readonly string[] | undefined
    /** A row's axis label. Default: the row key. Cut with an ellipsis where it does not fit. */
    formatRow?: ((row: string) => string) | undefined
    /** The dot's value on the x axis; `null` draws none. On a log axis a value of 0 or less draws none. */
    getValue: (d: D) => number | null
    /** What a dot is called: the title of its tooltip. Default: the row. */
    getName?: ((d: D) => string) | undefined
    /** `'log'` for values over several orders of size (minutes to weeks). Default `'linear'`. */
    scale?: 'linear' | 'log' | undefined
    /** `[min, max]` of the axis. Default: the extent of the values. */
    domain?: readonly [number, number] | undefined
    /** Tick, median and tooltip text for a value. */
    format?: ((v: number) => string) | undefined
    /** The exact tick values. Default: round ones by the container class. */
    xTicks?: readonly number[] | undefined
    /** The x axis name with its unit. */
    xTitle?: string | undefined
    /** A figure at the end of each row (how many values), right aligned. */
    rowEnd?: ((row: string) => string) | undefined
    /** Rows after the value row (a split of it). `false` turns the tooltip off. */
    tooltip?:
      | false
      | { rows?: ((d: D) => readonly Omit<ChartTooltipRow, 'status'>[]) | undefined }
      | undefined
    /**
     * `useChartFocus(data, …)`: pointing at a dot or stepping with the arrow keys focuses it and it takes a
     * ring. The chart stays one tab stop. With `pinBy` a click on a dot and Enter pin it.
     */
    focus?: FocusSource<D> | undefined
    /**
     * A click, a tap and Enter propose the dot under the pointer or focus, a click on blank ground
     * `null`; the selected dot takes a ring in the brand color. To open a dot, keep `selected` at
     * `null` and open what `onSelect` hands over.
     */
    selection?: ChartSelection<D> | undefined
    /**
     * What a dot offers, in a menu on a right click, a long press and Shift+F10: the same list a
     * `DataTable` takes as `rowActions`. An action with `confirm` runs only under an
     * `ActionRunScope`.
     */
    actions?: readonly Action<D>[] | undefined
    /**
     * Whether a row draws its middle half and median. `false`, or a function answering `false` for a
     * row, leaves the dots alone: a row that pools several groups has no one median. Default `true`.
     */
    stats?: boolean | ((row: string) => boolean) | undefined
    /** A fixed height, or `'fill'` (a `ChartCard` box) to take the parent's. Default: by row count. */
    height?: number | ResponsiveChartHeight | 'fill' | undefined
    /** The load state, as on every data part: a `Phase` or a query result. */
    phase?: Phase | QueryStateLike | undefined
    /** The measured-empty state once the query settled; `cause` is the line the tile prints. */
    empty?: Empty | null | undefined
  }

/** A row's natural height. */
const ROW_PX = 34
/** A row squeezed under this (a card's box) has no room over its line: the median's figure moves to the row's end. */
const TIGHT_PX = 27
/** Where a row's dots centre, from its top, in rows: the median figure takes the room over them. */
const CENTRE = 0.66
/** The band's and the median line's height: these px, or this share of a squeezed row. */
const BAND_PX = 12
const BAND_SHARE = 0.55
const MEDIAN_PX = 2
const MEDIAN_HIGH_PX = 16
const MEDIAN_SHARE = 0.75
const DOT_R = 3
const FOCUS_R = 5
const DOT_OPACITY = 0.55
const MARGIN_TOP = 4
const LABEL_SIZE = BASALT.text.micro
const X_AXIS_PX = LABEL_SIZE + 14
const X_TITLE_PX = LABEL_SIZE + 8
const ROW_LABEL_SHARE = 0.3
const AIR = 8
/** How near a pointer must be to a dot to name it, px. */
const REACH = 12
const SELECT_PX = 2
/** The dot menu, loaded for a chart that was given actions. */
const PointMenu = lazy(() =>
  import('../../core/point-menu').then((m) => ({ default: m.PointMenu })),
) as typeof PointMenuOf
const TICKS = { micro: 2, narrow: 3, regular: 5, wide: 8 } as const
/** The golden ratio's fraction: successive dots land far apart across the band. */
const GOLDEN = 0.618_033_988_75
/** A log axis ends this factor past its end values, so their dots are whole. */
const LOG_AIR = 1.15

type Dot<D> = { id: number; d: D; datum: D; row: number; start: number; y: number }
type Band = { id: number; x1: number; x2: number; y1: number; y2: number }
type Figure = { id: number; x: number; y: number; text: string; anchor: 'start' | 'middle' | 'end' }

/** The axis of the values: round ends on a linear one, air past the end dots on a log one. */
function axisOf(values: readonly number[], log: boolean): [number, number] {
  // A loop, not `Math.min(...values)`: a spread of a large series overflows the argument limit.
  let lo = Number.POSITIVE_INFINITY
  let hi = Number.NEGATIVE_INFINITY
  for (const v of values) {
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  if (lo > hi) return log ? [1, 10] : [0, 1]
  if (log) return [lo / LOG_AIR, hi * LOG_AIR]
  const [from, to] = scaleLinear()
    .domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi])
    .nice()
    .domain() as [number, number]
  return [from, to]
}

/**
 * Round ticks of a log axis, dropping each one whose label would touch the one before it.
 */
function spaced(
  ticks: readonly number[],
  at: (v: number) => number,
  width: (v: number) => number,
): number[] {
  const out: number[] = []
  let edge = Number.NEGATIVE_INFINITY
  for (const v of ticks) {
    const half = width(v) / 2
    if (at(v) - half < edge + AIR) continue
    out.push(v)
    edge = at(v) + half
  }
  return out
}

/**
 * Every value of a row as a dot, with the middle half and the median.
 *
 * @useWhen each single value matters and its spread too: durations by product, sizes by team, response times by host
 * @neverWhen the values are points over time (use Lines or Scatter), or one total per row is the answer (use Bars)
 * @instead Scatter, Bars
 *
 * @example
 * <Strips
 *   label="Time to live by product"
 *   data={changes}
 *   getRow={(c) => c.product}
 *   getValue={(c) => c.minutes}
 *   getName={(c) => c.name}
 *   scale="log"
 *   format={duration}
 * />
 */
export function Strips<D>(props: StripsProps<D>): ReactElement {
  const {
    data,
    getRow,
    formatRow = String,
    getValue,
    getName,
    scale = 'linear',
    domain,
    format,
    xTicks,
    xTitle,
    rowEnd,
    tooltip,
    focus: focusSource,
    selection,
    actions,
    stats: showStats = true,
    height,
    phase,
    empty,
    className,
    style,
  } = props
  const ariaLabel = props.label
  const focus = useFocusHandle(focusSource)
  const state = toChartState(phase, empty)
  const chartId = useId()
  const { locale } = useIntl()
  const focused = focus?.datum ?? null
  const selected = selection?.selected ?? null
  // The engine's own reading of the pointer (and of its keys, without a `focus`), and the dots as drawn.
  const hovered = useRef<D | null>(null)
  const points = useRef<readonly ScenePoint[]>([])
  const ownsKeys = focus !== undefined
  const log = scale === 'log'
  const showTooltip = tooltip !== false
  const tooltipRows = tooltip === false ? undefined : tooltip?.rows
  const rows = useMemo(
    () => props.rows ?? [...new Set(data.map(getRow))],
    [props.rows, data, getRow],
  )
  const model = useMemo(() => {
    const rowIndex = new Map(rows.map((r, i) => [r, i]))
    const seen = rows.map(() => 0)
    const dots = data.flatMap((d, id): Dot<D>[] => {
      const row = rowIndex.get(getRow(d))
      const v = getValue(d)
      if (row === undefined || v === null || !Number.isFinite(v)) return []
      if (log && v <= 0) {
        reportOnce('strips-log', '[basalt] Strips: a log axis draws no value of 0 or less')
        return []
      }
      const k = seen[row] ?? 0
      seen[row] = k + 1
      return [{ id, d, datum: d, row, start: v, y: ((k * GOLDEN + 0.5) % 1) - 0.5 }]
    })
    const stats = rows.map((row, r): StripStats | null =>
      (typeof showStats === 'function' ? showStats(row) : showStats)
        ? stripStats(dots.flatMap((p) => (p.row === r ? [p.start] : [])))
        : null,
    )
    return { dots, stats }
  }, [data, rows, getRow, getValue, log, showStats])

  /** A dot chosen (a click, a tap, Enter): the focus pins it where it pins, the app is told. */
  const select = (d: D | null): void => {
    if (d !== null && focus !== undefined) {
      const index = focus.items.indexOf(d)
      // `pin` does nothing on a focus with no `pinBy`.
      if (index >= 0) focus.pin(focus.pinned === index ? null : index)
    }
    selection?.onSelect(d)
  }
  /** The datum of the dot at a viewport point, or of the focused dot for a key (`at` is `null`). */
  const dotAt = (at: ContextPoint | null, host: Element): D | null => {
    if (at === null) return focused ?? hovered.current
    const box = host.querySelector('.basalt-chart')?.getBoundingClientRect()
    if (box === undefined) return null
    let best: D | null = null
    let near = REACH
    for (const p of points.current) {
      const distance = Math.hypot(p.x - (at.x - box.left), p.y - (at.y - box.top))
      if (distance > near) continue
      near = distance
      best = (p.datum as Dot<D>).d
    }
    return best
  }

  const canvas = useCanvasPaint(wantsCanvas('auto', model.dots.length))
  const fill = height === 'fill'
  const boxHeight =
    height ??
    Math.max(
      HEIGHT_MIN,
      Math.round(rows.length * ROW_PX + MARGIN_TOP + X_AXIS_PX + (xTitle ? X_TITLE_PX : 0)),
    )

  const definition = useMemo<CartesianDefinition>(() => {
    const { dots, stats } = model
    const values = dots.map((p) => p.start)
    const xModel = xScaleFor<number>(
      values.length > 0 ? values : [log ? 1 : 0, log ? 10 : 1],
      false,
      domain ?? axisOf(values, log),
      log,
    )
    const [lo, hi] = xModel.extent ?? [0, 1]
    const say = (v: number): string =>
      format ? format(v) : numberFormat(locale, EXACT_DIGITS).format(v)

    const tooltipOptions = showTooltip
      ? {
          use: engineTooltip,
          portal: cardPortal('card'),
          placement: ['bottom', 'top'] as const,
          content: (points: readonly ChartPoint[]) => {
            const p = points[0]?.datum as Dot<D> | undefined
            if (p === undefined) return { rows: [] }
            const row = formatRow(rows[p.row] ?? '')
            const head: ChartTooltipRow = { label: row, value: say(p.start) }
            return {
              title: getName?.(p.d) ?? row,
              rows: [head, ...(tooltipRows?.(p.d) ?? [])].map(engineRow),
            }
          },
        }
      : (false as const)

    return {
      chart: ({ width, height: boxPx }: ChartBuildContext): StoredChartSpec => {
        const cls = resolveContainerClass(width)
        const measure = (s: string): number => slackWidth(s, LABEL_SIZE)
        const room = Math.max(24, width * ROW_LABEL_SHARE)
        const rowText = rows.map((r) => fitLabel(formatRow(r), room, LABEL_SIZE))
        const left = Math.ceil(Math.max(0, ...rowText.map(measure))) + AIR
        const bottom = X_AXIS_PX + (xTitle ? X_TITLE_PX : 0)
        const rowPx = Math.max(1, (boxPx - MARGIN_TOP - bottom) / Math.max(1, rows.length))
        const tight = rowPx < TIGHT_PX
        const ends = rows.map((r, i) => {
          const s = stats[i]
          const median = tight && s ? say(s.median) : null
          return [median, rowEnd?.(r)]
            .filter((part) => part !== undefined && part !== null && part !== '')
            .join(' · ')
        })
        const widestEnd = Math.ceil(Math.max(0, ...ends.map(measure)))
        const endRoom = widestEnd > 0 ? widestEnd + AIR : 0
        const right = Math.max(Math.ceil(measure(say(hi)) / 2) + 2, endRoom)
        const plotW = Math.max(1, width - left - right)
        const share = log
          ? (v: number): number => Math.log(v / lo) / Math.log(hi / lo || Math.E)
          : (v: number): number => (v - lo) / (hi - lo || 1)
        const at = (v: number): number => share(v) * plotW
        const ticks =
          xTicks ??
          (log
            ? spaced(scaleLog([lo, hi]).ticks(TICKS[cls]), at, (v) => measure(say(v)))
            : scaleLinear().domain([lo, hi]).ticks(TICKS[cls]))
        // A dot's offset across the band, in rows, held inside the band.
        const bandPx = Math.min(BAND_PX, rowPx * BAND_SHARE)
        const medianPx = Math.min(MEDIAN_HIGH_PX, rowPx * MEDIAN_SHARE)
        const spread = Math.max(0, bandPx - 2 * DOT_R) / rowPx
        const centre = (row: number): number => row + (tight ? 0.5 : CENTRE)
        const bands: Band[] = []
        const medians: Band[] = []
        const figures: Figure[] = []
        const half = (px: number): number => px / 2 / rowPx
        const xAt = (px: number): number => {
          const s = Math.min(1, Math.max(0, px / plotW))
          return log ? lo * (hi / lo) ** s : lo + s * (hi - lo)
        }
        for (const [r, s] of stats.entries()) {
          if (s === null) continue
          const c = centre(r)
          bands.push({ id: r, x1: s.q1, x2: s.q3, y1: c - half(bandPx), y2: c + half(bandPx) })
          const m = at(s.median)
          medians.push({
            id: r,
            x1: xAt(m - MEDIAN_PX / 2),
            x2: xAt(m + MEDIAN_PX / 2),
            y1: c - half(medianPx),
            y2: c + half(medianPx),
          })
          if (tight) continue
          const label = say(s.median)
          const wide = measure(label)
          const anchor = m < wide / 2 ? 'start' : m > plotW - wide / 2 ? 'end' : 'middle'
          const y = c - half(medianPx) - (LABEL_SIZE / 2 + 1) / rowPx
          figures.push({ id: r, x: s.median, y, text: label, anchor })
        }
        const AT_BOX = { x1: 'x1', x2: 'x2', y1: 'y1', y2: 'y2', key: 'id' } as const
        const dotMark = (list: readonly Dot<D>[], id: string, r: number, on: boolean) =>
          dot(list, {
            id,
            x: (p: Dot<D>) => p.start,
            y: (p: Dot<D>) => centre(p.row) + p.y * spread,
            key: (p: Dot<D>) => p.id,
            r,
            fill: on ? CV.ink : CV.inkMuted,
            fillOpacity: on ? 1 : DOT_OPACITY,
          })
        const all = dotMark(dots, 'dots', DOT_R, false)
        const held = focused === null ? [] : dots.filter((p) => p.d === focused)
        const picked = selected === null ? [] : dots.filter((p) => p.d === selected)
        const marks = [
          decorative(
            ruleX(ticks as number[], {
              id: 'grid',
              x: (v: number) => v,
              stroke: CV.grid,
              ...GRID_LINE,
            }),
          ),
          decorative(
            rect(bands, { id: 'middle-half', ...AT_BOX, radius: 3, fill: CV.grid, inset: 0 }),
          ),
          canvas === undefined ? all : onCanvas(all, canvas),
          decorative(rect(medians, { id: 'median', ...AT_BOX, fill: CV.ink, inset: 0 })),
          ...(held.length > 0 ? [decorative(dotMark(held, 'dot:focused', FOCUS_R, true))] : []),
          ...(picked.length > 0
            ? [
                decorative(
                  dot(picked, {
                    id: 'selection',
                    x: (p: Dot<D>) => p.start,
                    y: (p: Dot<D>) => centre(p.row) + p.y * spread,
                    key: (p: Dot<D>) => p.id,
                    r: FOCUS_R + SELECT_PX / 2,
                    fill: 'none',
                    stroke: CV.brand,
                    strokeWidth: SELECT_PX,
                  }),
                ),
              ]
            : []),
          decorative(
            text(figures, {
              id: 'median-figures',
              x: 'x',
              y: 'y',
              key: 'id',
              text: 'text',
              fill: CV.ink,
              anchor: (f: Figure) => f.anchor,
              fontSize: LABEL_SIZE,
            }),
          ),
          ...(widestEnd > 0
            ? [
                decorative(
                  text(
                    ends.map((value, r) => ({ id: r, x: hi, y: centre(r), text: value })),
                    {
                      id: 'row-ends',
                      x: 'x',
                      y: 'y',
                      key: 'id',
                      text: 'text',
                      fill: CV.ink,
                      anchor: 'end',
                      dx: right,
                      fontSize: LABEL_SIZE,
                    },
                  ),
                ),
              ]
            : []),
        ]
        const centres = rows.map((_, r) => centre(r))
        return {
          marks,
          margin: { left, right, top: MARGIN_TOP, bottom },
          scales: {
            x: {
              scale: xModel.scale,
              ...xGuide({
                model: xModel,
                xTicks: ticks as number[],
                format: (v) => say(Number(v)),
                title: xTitle,
                cls,
                width,
              }),
            },
            y: rowAxis(Math.max(1, rows.length), centres, rowText, LABEL_SIZE),
          },
          theme: CHART_THEME,
        } as StoredChartSpec
      },
      tooltip: tooltipOptions,
      maxFocusDistance: REACH,
      ...(ownsKeys && { keyboard: false as const }),
    }
  }, [
    model,
    rows,
    formatRow,
    getName,
    domain,
    format,
    log,
    xTicks,
    xTitle,
    rowEnd,
    showTooltip,
    tooltipRows,
    focused,
    selected,
    ownsKeys,
    canvas,
    locale,
  ])

  const engineHeight = fill ? 'fill' : boxHeight
  return (
    <RowRoot
      kind="strips"
      fill={fill}
      renderer={canvas === undefined ? 'svg' : 'canvas'}
      {...(className !== undefined && { className })}
      {...(style !== undefined && { style })}
    >
      <RowPlot
        definition={definition}
        label={ariaLabel}
        state={state}
        height={engineHeight}
        chartId={chartId}
        focus={focus}
        onHover={(datum) => {
          hovered.current = (datum as Dot<D> | null)?.d ?? null
        }}
        {...((selection !== undefined || focus !== undefined) && {
          onSelectDatum: (datum: unknown) => select((datum as Dot<D> | null)?.d ?? null),
        })}
        {...(actions !== undefined && {
          onPoints: (next: readonly ScenePoint[]) => {
            points.current = next
          },
        })}
        onKey={(key, index) => {
          const at = index === null ? undefined : focus?.items[index]
          // The wrapper owns the keys, so Enter chooses the focused dot here.
          if (key === 'Enter') {
            if (at === undefined) return undefined
            select(at)
            return index
          }
          return stepTrack(model.dots, key, at, (d) => (focus?.items ?? []).indexOf(d))
        }}
      />
      {actions !== undefined && (
        <Suspense fallback={null}>
          <PointMenu actions={actions} recordAt={dotAt} />
        </Suspense>
      )}
    </RowRoot>
  )
}
