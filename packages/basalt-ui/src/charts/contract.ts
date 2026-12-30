/**
 * Charts contract: the public types of `CartesianChart`, `Sparkline`, `MiniBars` and `ChartCard`.
 * Types only, no value symbols. Sketched in docs/v3/concepts/charts-cards-kanban.md
 * section 4 (the `src/charts/contract.ts` block, plus the frame types it names).
 */
import type {
  CardMenu,
  FrameFigure,
  FrameFooter,
  FrameHead,
  FrameState,
  FrameStrip,
  FrameTabs,
  HeadActions,
  HeadControls,
  LegendEntry,
} from '../core/phase'
import type { BoxSlot, LinkHref, Phase, QueryStateLike, Tone, Verdict } from '../core/ports'
import type { KeyboardEvent, PointerEvent, ReactElement } from 'react'
import type { ChartMarks } from './types'
import type { FocusScope, FocusSource } from '../core/focus-store'

// ---- Frame types ---------------------------------------------------------------------------

// One declaration holds each: `core/phase.ts`, exported from `basalt-ui/cards` alone.

// ---- Series -------------------------------------------------------------------------------

// minimal; concept elides it (one `series.<group>.<key>` pair of the app's `basalt.tokens.ts`)
export type SeriesColor = { light: string; dark: string }

// minimal; concept elides it
export type CurveName = 'monotone' | 'linear' | 'step' | 'stepAfter' | 'stepBefore'

/**
 * A point marker (`getMarker`): a dot on the datum, in the series color unless `tone` names a
 * status. Closed to the tone set: a marker takes no free color.
 */
export type Marker = {
  /** The marker in a status tone; default the series color. */
  tone?: Tone
  /** The radius in px. Default the kit's dot radius. */
  r?: number
  /** A ring in the surface color round the dot, so it stands off the line under it. Default `true`. */
  ring?: boolean
  /** The fill's opacity, 0 to 1 (a faint dot behind the line). Default 1. */
  opacity?: number
}

// minimal; concept elides it
export type Extent = readonly [number, number]

export type SeriesBase<D> = {
  key: string
  label: string
  /**
   * The series color, a pair from the app's series file. Color separates: leave it out for a lone
   * series, which draws in neutral ink (the accent marks the answer, with `highlight` or a mark's
   * own tone). A chart with several series gives each its pair; one left out takes the next
   * categorical step of the token sheet. An explicit pair always wins.
   */
  color?: SeriesColor
  /** Partial data: legend reads unavailable, nothing is drawn, phase stays ready. */
  failed?: boolean
  axis?: 'left' | 'right'
  note?: string
  /**
   * On a slot axis (`x.end`): the value as of now, a dot at the right end of the axis at its own
   * height, beside marks that hold each slot's mean. The y domain holds it. Say the unit under the
   * chart (`x.title`).
   */
  now?: number | undefined
  role?: 'series' | 'overlay' | 'reference'
  legend?: false
  tooltip?: false
  format?: (v: number, d: D) => string
  getMarker?: (d: D) => Marker | null
  /**
   * A second reading of the datum, shown muted under this series' tooltip row: a target, a moving
   * mean, the same day last year. A `null` reading shows nothing at that datum.
   *
   * @example
   * { key: 'weight', …, compare: { label: '7-day mean', y: (d) => d.mean } }
   */
  compare?: { label: string; y: (d: D) => number | null }
  /** A tone and a word for the value at a datum (`on target`, `over budget`), shown in its tooltip row. */
  status?: (v: number, d: D) => Verdict | undefined
}

/**
 * A line colored point by point by a second value of the datum, through a ramp: by default the
 * status ramp, the low end of `domain` in the good tone, the middle in warn, the high end in bad
 * (`ramp: 'bad-good'` reverses it); or a ramp from the series file, two or more `{ light, dark }`
 * pairs from the low end up (a sequential ramp of two, a diverging one of three, a spectrum of five
 * or more), blended between neighbours. The legend draws the ramp with its two ends, the tooltip
 * names the reading (no row of its own where another series of the chart already reads the same
 * value), and the cursor dot takes the point's color. A `null` reading draws the series color there.
 */
export type ColorBy<D> = {
  value: (d: D) => number | null
  domain: readonly [number, number]
  /** The reading's name in the legend and the tooltip (`CBBI`). */
  label: string
  /** Default `'good-bad'`; or the stops of a ramp from the series file, low end first. */
  ramp?: 'good-bad' | 'bad-good' | readonly [SeriesColor, SeriesColor, ...SeriesColor[]]
  format?: (v: number) => string
}

/**
 * A dated event on the x axis (a release, a halving, an outage): a dashed rule with its caption at
 * the top, a dot on the axis line, and a tooltip row while the cursor is on the datum nearest it.
 */
export type ChartEvent = {
  at: number | Date | string
  label: string
  /** The tooltip row's value. Default: the event's x, formatted as the axis formats it. */
  note?: string
  /**
   * Draws the event as a mark over the plot, in this tone, instead of a dashed rule. So does `count`
   * or `onPress`; events nearer than 20 px join into one mark with their number, whatever they carry.
   */
  tone?: Tone
  /** The number the mark writes: how many things the event stands for. Joined marks add theirs up. */
  count?: number
  /**
   * A press on the mark (click, Enter, Space), handed every event the mark holds: one, or the joined
   * ones. The first of them that names a handler takes it.
   */
  onPress?: (events: readonly ChartEvent[]) => void
}

export type Y<D> = { y: (d: D) => number | null }

/**
 * A status per datum on a dot or bar series: the datum draws in its tone, and the legend names each
 * state once after the series. `undefined` draws the series color, the quiet common state: give
 * the tone to the few data that need a hand.
 */
export type Paint<D> = (d: D) => Verdict | undefined

/** What a custom series' `draw` reads. */
export type SeriesDrawContext<D> = {
  /** This series' data with a value, in data order; `draw` is not called while the series is hidden. */
  rows: readonly D[]
  /**
   * The series color as one CSS color. With a datum: that datum's color under the chart's focus,
   * dimmed while another datum is focused, so the custom marks dim as the kit's do.
   */
  ink: (d?: D) => string
  plot: ChartPlot<D>
}

/**
 * The marks of a custom series: a plain function, so its context is typed from the chart's `data`
 * with no type argument. `lint --stats` records each custom series.
 */
export type SeriesDraw<D> = (ctx: SeriesDrawContext<D>) => ChartMarks

/**
 * A filled range between two values per datum (a percentile band, a bid to ask spread): one legend
 * swatch, one toggle, one tooltip row reading "low to high". A datum with either value `null` is a
 * gap. The y domain holds both edges.
 *
 * @example
 * { key: 'spread', label: 'Spread', color: SERIES.spread, mark: 'band', low: (d) => d.bid, high: (d) => d.ask }
 */
export type BandSeries<D> = {
  mark: 'band'
  low: (d: D) => number | null
  high: (d: D) => number | null
  curve?: CurveName
}

/**
 * A series the page draws itself from engine marks (a trend, stems, a forecast segment): it keeps
 * its legend entry, its toggle, its color pair, the focus dim (through `ink`) and a tooltip row
 * that reads `y`. `swatch` is its legend mark; a bar is a `bar` series (the band scale and the stack are the host's),
 * a status per bar its `paint`.
 *
 * @example
 * { key: 'trend', label: 'Trend', color: SERIES.trend, mark: 'custom', swatch: 'line', y: (d) => fit(d),
 *   draw: ({ rows, ink }) => [lineY(rows, { x: (d) => d.at, y: fit, stroke: ink() })] }
 */
export type CustomSeries<D> = {
  mark: 'custom'
  swatch: 'line' | 'dot' | 'band'
  /** A `'line'` swatch drawn dashed, in the legend and the tooltip, as a `draw` with a dash array is. */
  dash?: boolean
  draw: SeriesDraw<D>
}

export type Series<D> = SeriesBase<D> &
  (
    | BandSeries<D>
    | (Y<D> & CustomSeries<D>)
    | (Y<D> & {
        mark: 'line'
        curve?: CurveName
        dash?: boolean
        /** `'fade'`: a soft gradient under the line in its color; `'zones'`: the gradient takes each y zone's fill where the line runs through it. */
        area?: 'fade' | 'zones'
        /**
         * Draws the line under the bars: the usual value behind what this run counted. A chart with one
         * names its lines in the legend, never at their ends.
         */
        behind?: boolean
        weight?: 'quiet' | 'strong'
        gaps?: 'connect'
        parent?: string
        colorBy?: ColorBy<D>
        /** Names the highest and the lowest drawn point of the line on the plot, with their values. */
        extremes?: boolean
      })
    | (Y<D> & {
        mark: 'bar'
        stack?: string
        opacity?: (d: D) => number
        /**
         * On a slot axis (`x.end`): the datum draws as a 6 px foot on the baseline, whatever `y`
         * reads. A presence lane is one bar series with `y` 1 on a `[0, 1]` domain: full height where
         * the thing was the limit, a foot where it pressed.
         */
        foot?: (d: D) => boolean
        /**
         * A value label per bar, placed by the kit at the bar's end (a stack: one total above it)
         * clear of the other labels, the rules and the bars, and dropped by priority where room runs
         * out: highlighted bars last, then the larger values. `true` writes the series `format` (else
         * the y axis `format`); a function writes the text of the value (a stack: the total) and the
         * datum. A zero bar is labelled at the baseline.
         */
        values?: boolean | ((v: number, d: D) => string)
        /**
         * Where `values` writes. `'end'` (the default): at the bar's end, a stack once by its total.
         * `'segment'` on a series of a stack: this series' own value inside its own segment, centred,
         * in the ink read against the segment's fill (a clamped stack: inside the part that is drawn,
         * with the true value); a segment too small for the text drops its label. A stack may carry
         * both: `values` on one series for the total, `values` with `valuesAt: 'segment'` on another.
         * An unstacked bar labels its end either way.
         *
         * @example
         * { key: 'unrated', mark: 'bar', y: (p) => p.unrated, values: true, valuesAt: 'segment' }
         */
        valuesAt?: 'end' | 'segment'
        /**
         * The series hangs under the zero line, and a line is drawn there: the parts of a stack over it
         * and under it share one scale. Give its values as they are (counts, positive): the axis, the
         * tooltip, the table and the labels read them so. `values` on a series over the line writes the
         * sum of the parts over it; the sum under it is written only where an `under` series sets
         * `values` too. Not for `layout: 'normalized'`; a `y.domain` you set is in drawn values, so
         * its lower bound is negative.
         *
         * @example
         * { key: 'seen', label: 'Seen', color: SERIES.seen, mark: 'bar', y: (d) => d.seen, values: true },
         * { key: 'agents', label: 'Agents', color: SERIES.agents, mark: 'bar', y: (d) => d.agents, under: true }
         */
        under?: boolean
        /**
         * The bars that answer the chart's question: drawn in the brand accent instead of the series
         * color, in the plot and the tooltip, and their value labels drop last. One series stays one
         * legend entry.
         */
        highlight?: (d: D) => boolean
        /** A status per bar, see {@link Paint}; `highlight` wins on a bar both name. */
        paint?: Paint<D>
        /**
         * The series color per datum, a pair from the series file: one series whose categories each
         * have their own hue (confidence rungs, grades). `undefined` draws `color`, which is also the
         * legend swatch; `highlight` and `paint` win on a bar they name. The legend names no category
         * (the x axis does), so use it where x says which is which. The default summary then names each
         * category with a non-zero value (up to 12 of them).
         *
         * @example
         * { key: 'rated', mark: 'bar', color: SERIES.rated, colorOf: (d) => RUNG_COLORS[d.rung], y: (d) => d.count }
         */
        colorOf?: (d: D) => SeriesColor | undefined
        /**
         * When each bar arrives (a `unit` series: each block), in ms after the chart mounts: a bar grows from its baseline over the
         * base step of the motion scale at the delay you return for its datum, so a chart can build in
         * step with something else on the page. `undefined` draws that bar at once. The chart's other
         * parts (axes, lines, labels) take no enter, and reduced motion (the system's, or `data-motion="reduced"`
         * on an ancestor) draws every bar at once. Bars drawn on the canvas (`renderer: 'canvas'`) are drawn at once.
         *
         * A series drawn as blocks calls it once per block with the block's index, 0 at the baseline;
         * a solid bar passes no index.
         *
         * @example
         * { key: 'votes', label: 'Votes', color: SERIES.votes, y: (v) => v.count, enterDelay: (v) => wave.delayOf(v.value) }
         * { key: 'votes', label: 'Votes', color: SERIES.votes, y: (v) => v.count, unit: 1, enterDelay: (v, i = 0) => wave.delayOfVoter(v.voters[i]) }
         */
        enterDelay?: (d: D, block?: number) => number | undefined
        /**
         * Draws each bar as whole blocks of this size with a gap between them (`1` for one block a
         * vote), on the same scale, baseline, paint and focus as the solid bar. The series draws solid
         * where a bar would need more than `unitMax` blocks, a value is no whole number of blocks, a
         * block would be under 4 px tall, a stack is fitted to a bounded domain, or the layout is
         * `'normalized'`.
         *
         * @example
         * { key: 'votes', label: 'Votes', color: SERIES.votes, y: (v) => v.count, unit: 1, unitMax: 8 }
         */
        unit?: number
        /** The most blocks one bar of a `unit` series draws. Default 20. */
        unitMax?: number
      })
    | (Y<D> & {
        mark: 'dot'
        r?: (d: D) => number
        /** A status per dot, see {@link Paint}. */
        paint?: Paint<D>
        /**
         * Coincident dots move apart along this axis: a dot that would overlap one drawn before it
         * (in data order) moves the least distance, either way, to the nearest free spot inside the
         * plot, and the same data always draws the same layout. The tooltip, the readout and the
         * announcement keep the true value. Name the axis that can take a few pixels without a
         * misread: a whole-number count, or the wider of two spans. Default: dots stay on their
         * values and may overlap.
         *
         * @example
         * { key: 'containers', label: 'Containers', color, mark: 'dot', y: (c) => c.peak, spread: 'x' }
         */
        spread?: 'x' | 'y'
      })
  )

/** No fake series for legends: declared once in `core/phase.ts`, shared with `./cards`. */
export type { LegendEntry }

// ---- Focus and readout (the geometry seam) -------------------------------------------------

/** What a hand-drawn container spreads to be the visualization's one tab stop. */
export type ChartFocusTarget = {
  tabIndex: 0
  role: 'group'
  'aria-roledescription': string
  onKeyDown: (event: KeyboardEvent<Element>) => void
  onBlur: () => void
  onPointerLeave: (event: PointerEvent<Element>) => void
}

/**
 * What a hand-drawn mark spreads: pointing focuses its datum; the focus writes `data-focused` and
 * `data-dimmed` on the element it registers, the attributes style it, and the kit dims a `data-dimmed`
 * mark itself. `ref` lets a keyboard step scroll the focused mark into view.
 */
export type ChartFocusItem = {
  'data-chart-mark': ''
  /** Registers the mark: the focus writes its `data-focused` and `data-dimmed` on the element. */
  ref: (element: Element | null) => void
  onPointerEnter: () => void
  onPointerDown: () => void
  /** Only on a focus with `pinBy`: pins this item, or lets go of it when it is the pinned one. */
  onClick?: (event?: ChartFocusClick) => void
}

/** What a pinning click reads of its event, so a control inside a marked row keeps its own click. */
export type ChartFocusClick = {
  readonly target: EventTarget | null
  readonly currentTarget: EventTarget | null
}

/**
 * What a row of a linked list of groups spreads (one row per `group` name): pointing at it focuses
 * the group's first item; it is marked while any item of its group is focused. Not a tab stop.
 */
export type ChartFocusGroupItem = {
  'data-focused'?: ''
  ref: (element: Element | null) => void
  onPointerEnter: () => void
  onPointerDown: () => void
}

export type ChartFocusOptions<D> = {
  /** The polite announcement for a focused datum: the readout as a sentence. */
  announce: (d: D) => string
  /** Items per row: arrows then move in a grid (Up and Down by a row). Default: one row. */
  columns?: number
  /**
   * The name of a datum's group (a version, a day). PageUp and PageDown then step between groups,
   * and focus entering a group announces its name first. Items of a group are contiguous.
   */
  group?: (d: D) => string
  /**
   * The polite announcement for several items held at once (`focus.hold`, a list row that stands
   * for a window of them), in item order. Default: the first and the last item's announcements,
   * joined by "to".
   */
  announceSpan?: (items: readonly D[]) => string
  /**
   * Turns on pinning, keyed by the id this returns: a click on a marked item (a table row, a list
   * row, a `Schedule` event, a hand-drawn mark) holds the focus on that record until the next click
   * on an item or Escape. Pointer and key moves change nothing while it holds. The pin follows the
   * id, so it survives a refetch, a sort or a filter of the items.
   */
  pinBy?: (d: D) => string
}

/**
 * One focused datum shared by the marks that dim the rest, the readout a card fact binds to, and
 * the polite live region. Made by `useChartFocus`; passed to a host as `focus`.
 */
export type ChartFocus<D> = {
  /** The scope the handle reads: hand it to a part, or to `useChartFocus(scope)` in a child. */
  readonly scope: FocusScope<D>
  readonly items: readonly D[]
  readonly index: number | null
  readonly datum: D | null
  readonly set: (index: number | null) => void
  /** The index of the pinned item, or `null`. Only a focus with `pinBy` pins. */
  readonly pinned: number | null
  /** Pins one item by index, over any earlier pin; `null` lets go. Without `pinBy` it does nothing. */
  readonly pin: (index: number | null) => void
  /**
   * Focuses several items at once, as a pointer does (a list row that stands for a window of them):
   * every one is marked, only the rest dim, and a cartesian host draws the run as one x band. The
   * first in item order becomes `index` and `datum`; one index is `set` of it, none clears.
   */
  readonly hold: (indexes: readonly number[]) => void
  /** The focused items in item order: `[datum]`, every item `hold` set, or none. */
  readonly span: readonly D[]
  /** `rest` while nothing is focused (the total), else `read(datum)`: the first of a held span. */
  readonly readout: <R>(rest: R, read: (d: D) => R) => R
  /** True for every item outside the focused ones while any is focused. */
  readonly dimmed: (d: D) => boolean
  readonly target: ChartFocusTarget
  readonly item: (index: number) => ChartFocusItem
  /** The props of a list row that stands for one group (`options.group`). */
  readonly groupItem: (name: string) => ChartFocusGroupItem
  /**
   * The key of the series emphasised across every x, or `null`. A chart with this `focus` draws it
   * as its legend highlight: that series at full strength, the others dimmed.
   */
  readonly series: string | null
  /**
   * Emphasises one series by key (`null` clears); a chart's legend hover writes it too, and so does a
   * pointer on one of its lines.
   */
  readonly setSeries: (key: string | null) => void
  /**
   * The props of a list row that stands for one series of the chart (a key of its `series`):
   * pointing at it emphasises that series, and it is marked while the series is emphasised, from the
   * row, the chart's legend or a table row. Not a tab stop; the list's own pointer leave calls
   * `setSeries(null)`, as `DataTable focus={{ focus, series }}` does.
   */
  readonly seriesItem: (key: string) => ChartFocusGroupItem
  /** The index a key moves the focus to (`null` clears, `undefined` is not ours); hosts step with it. */
  readonly step: (key: string) => number | null | undefined
  /** The polite live region; a host renders it, a hand-drawn container renders it once. */
  readonly live: ReactElement
}

// ---- CartesianChart -----------------------------------------------------------------------

// minimal; concept elides it
export type XConfig<D, X extends number | Date | string = number | Date | string> = {
  value: (d: D) => X
  /**
   * Time or number x: each datum is a slot from `value` to `end`, on a continuous axis. A bar fills
   * its slot (a part hour is as wide as it is long), so lines, areas and bands of the same data stand
   * under each other; their points sit in the middle of the slot, and the readout names its start. A
   * marked `range` is made of whole slots (a `snap` of its own wins). A line or a band is drawn as
   * steps, one level per slot, never a soft curve. A line names which it is ({@link SlotSeries}):
   * `curve: 'linear'` joins the middles (a mean), `curve: 'stepAfter'` is steps (a count). A
   * stepped line takes its stroke, `dash`, `weight`, `gaps` and a plain `area`; `colorBy`,
   * `getMarker`, `extremes` and `area: 'zones'` need `curve: 'linear'`. A slot axis names its lines
   * in the legend, never at their ends. A bar
   * series draws solid (no `unit` blocks) and writes no `values` labels on such an axis. `end` is
   * not before `value`.
   *
   * @example
   * x={{ value: (d) => d.from, end: (d) => d.to }}
   * series={[{ mark: 'line', curve: 'stepAfter', key: 'jobs', label: 'Jobs', y: (d) => d.jobs }]}
   */
  end?: ((d: D) => X) | undefined
  /** Writes the hover readout, the tooltip title and the x tick labels (unless `tickFormat` is set). */
  format?: (x: X) => string
  /**
   * Writes the x tick labels only, so the ticks can be shorter than the readout: `Nov 12` under the
   * axis while the readout names `Wed, Nov 12, 14:00`. Default: `format`, else the span-aware dates.
   */
  tickFormat?: (x: X) => string
  domain?: readonly [number | Date, number | Date]
  /** The axis name with its unit, drawn under the ticks. */
  title?: string
  /** `log` is a numeric x on decades; a non-positive row is not drawn. Default `linear`. */
  scale?: 'linear' | 'log'
  /**
   * A number is the most labels; on a band axis they sit at an even stride that keeps the first
   * and the last band. A list labels exactly those values. Overlapping labels still thin.
   */
  ticks?: number | readonly (number | Date | string)[]
}

/**
 * A series of a slot axis (`x.end`): a line says what its number is. A mean joins the middles of the
 * slots (`curve: 'linear'`), a count is steps, one level per slot (`curve: 'stepAfter'`).
 */
export type SlotSeries<D> =
  | Exclude<Series<D>, { mark: 'line' }>
  | (Extract<Series<D>, { mark: 'line' }> & { curve: 'linear' | 'stepAfter' })

export type YConfig = {
  /**
   * Default: a line, area or band chart draws the data's nice extent (padded a tenth of its span, rounded
   * to ticks, never across a zero the data does not cross), and a chart with a bar, a dot or a custom
   * series on the axis stands on zero; `{ floor: 0 }` asks a line chart for the zero baseline.
   *
   * A fixed `[min, max]`; or `{ floor, ceil, pad }` on the data's extent (the domain always reaches
   * `floor` down and `ceil` up, then `pad` adds that share of the span); or a function of that
   * extent. The extent is what the plot draws: on stacked bars, the stack totals'. A datum past the domain (a capped outlier) is drawn on the plot's edge with an
   * off-scale marker, and its tooltip reads the true value.
   */
  domain?:
    | [number, number]
    | { floor?: number; ceil?: number; pad?: number }
    | ((v: Extent) => Extent)
  /**
   * The left margin in px, locked: parts that stand under each other on one x axis (charts,
   * `BandStrip`, `IntervalTrack`, time-axis `MiniBars`) take one number and start on one pixel
   * column. It must hold the widest tick label: a wider one is clipped.
   */
  gutter?: number
  /** The right margin in px, locked, as `gutter` locks the left one: the parts end on one column. */
  gutterEnd?: number
  /** The axis name with its unit, drawn above the ticks. */
  title?: string
  /** Writes the y tick labels (a series' `format` still writes its tooltip value). */
  format?: (v: number) => string
  /**
   * `log` puts the axis on decades for values that span orders of magnitude: ticks fall on 1, 2 and 5
   * times a power of ten (thinned to fit) and go through `format`. Zones, reference lines, the cursor
   * and the tooltip stay in data values. A value of zero or below has no place on it: a dev build
   * throws an error naming the series and the value, a production build skips the point. Bars, areas
   * and stacks need a zero baseline and do not take it (`Bars` does not type it; `CartesianChart`
   * throws in a dev build and draws linear in production). Default `linear`.
   */
  scale?: 'linear' | 'log'
  /** The side the axis stands on. `'right'` puts the one y axis on the right (a price beside its last point); with `y2` the left axis stays left. Default `'left'`. */
  side?: 'left' | 'right'
  /** A number is the most tick labels; a list labels exactly those values, plus the value of a reference line drawn `onAxis`. Default: by the chart's width class. */
  ticks?: number | readonly number[]
}

// minimal; concept elides it
export type ChartTooltipConfig<D> = {
  formatHeader?: (d: D) => string
  rows?: (
    d: D,
  ) => readonly { label: string; value: string; color?: SeriesColor; status?: Verdict }[]
  /**
   * Every series row reads its change beside its value: since the first value the chart draws
   * (`'start'`) or since the datum before (`'previous'`), as a signed percent.
   */
  change?: 'start' | 'previous'
  /**
   * Charts that share a cursor all paint their readout at the shared x, not only the chart under the
   * pointer. Default `false`.
   */
  follow?: boolean
  /**
   * `'marks'`: no box beside the plot. At the pointer's x (or the key's, or a shared cursor's) each
   * series writes its value on its own mark, the labels of one x never overlapping; `rows`, `change`
   * and `follow` belong to the box and are not read. A series with `tooltip: false` writes none, and
   * a bar series with `values` already has its own. Default `'box'`.
   */
  at?: 'box' | 'marks'
}

// minimal; concept elides it
export type ChartZone =
  | {
      from: number
      to: number
      fill: string
      axis?: 'left' | 'right'
      /** Names the band in the legend, its fill as the swatch, so a zone needs no always-`null` series. A toggle there hides the band and its edge ticks; the axis keeps its range. */
      legend?: string
      /** A rule along the band's top (the larger bound), bottom, or both. */
      edge?: { side: 'top' | 'bottom' | 'both'; color: SeriesColor; dashed?: boolean }
    }
  /**
   * A band between two x values: numbers (a log axis too), `Date`s, or band keys (both bands
   * covered whole). `y` bounds it on the left axis (default: the plot's height). `label` is a muted
   * caption at the zone's top-start corner, beside the zone when it does not fit inside, dropped
   * when neither spot stays in the plot.
   */
  | {
      axis: 'x'
      from: number | Date | string
      to: number | Date | string
      fill: string
      y?: { from: number; to: number }
      label?: string
    }

// minimal; concept elides it
export type ChartRefLine = {
  color: SeriesColor
  dashed?: boolean
  label?: string
} & (
  | {
      value: number
      axis?: 'left' | 'right'
      /** The spot tried first for `label`: the plot's end or start, above or below the line. Default: the first clear spot from `'end-above'`. */
      labelAt?: 'end-above' | 'end-below' | 'start-above' | 'start-below'
      /** Writes the line's value on its y axis as a tick in the strong weight, kept when the ticks thin. */
      onAxis?: boolean
    }
  /**
   * A vertical rule at an x: a band key, a number or a Date. On a band axis `at` puts it on the
   * band's leading or trailing edge, between two bars; default `centre`. A continuous x ignores it.
   */
  | { value: number | Date | string; axis: 'x'; at?: 'start' | 'centre' | 'end' }
)

// minimal; concept elides it
export type ChartSelection<D> = { selected: D | null; onSelect: (d: D | null) => void }

// minimal; concept elides it (the argument of `CustomMarks`)
export type ChartPlot<D> = {
  data: readonly D[]
  rows: (key: string) => readonly D[]
  visible: readonly Series<D>[]
  /** The plot area in px; the frame for `chartLabels.place`. The first pass reports the frame. */
  plotWidth: number
  plotHeight: number
  /** An x value's px from the plot's left, on the axis' scale (a band key: its centre); `null` off it. */
  x: (value: number | Date | string) => number | null
  /** A y value's px from the plot's top, on the left axis or the right one. */
  y: (value: number, axis?: 'left' | 'right') => number
  /** The datum the chart's `focus` holds; `null` without one. Dim the rest against it. */
  focused: D | null
}

/**
 * Engine marks drawn after the series' own: the `marks` prop, a plain function of the plot, so the
 * datum is typed from the chart's `data` with no type argument. It returns the engine's mark type (a
 * type-only import, erased in the build), so a value that is no mark fails to compile instead of at
 * draw time. `lint --stats` records each use.
 */
export type CustomMarks<D> = (plot: ChartPlot<D>) => ChartMarks

export type { ChartMarks }

/** One engine mark, for a builder that collects its marks in an array before returning them. */
export type ChartMark = ChartMarks[number]

/** The accessible name of a chart, required: `label`. */
export type ChartName = { label: string }

/**
 * The x and its series: with `x.end` the series are {@link SlotSeries}, so a line names its curve.
 */
export type CartesianAxisSeries<D, X extends number | Date | string = number | Date | string> =
  | { x: XConfig<D, X> & { end?: undefined }; series: readonly Series<D>[] }
  | { x: XConfig<D, X> & { end: (d: D) => X }; series: readonly SlotSeries<D>[] }

/**
 * The props as the plot draws them, past the public either-or of {@link CartesianAxisSeries}: any x
 * with any series. The kit's own parts hand these on; an app writes {@link CartesianChartProps}.
 */
export type CartesianChartBase<
  D,
  X extends number | Date | string = number | Date | string,
> = CartesianChartCommon<D, X> & { x: XConfig<D, X>; series: readonly Series<D>[] }

/** Every prop of `CartesianChart` but `x` and `series`, which go together ({@link CartesianAxisSeries}). */
export type CartesianChartCommon<D, X extends number | Date | string = number | Date | string> = {
  data: readonly D[]
  y?: YConfig
  /**
   * The right axis, which the series with `axis: 'right'` are measured against: its own domain,
   * format, title and `scale: 'log'` (a price over years beside a 0 to 100 score). The gutter is the
   * left axis' alone.
   */
  y2?: Omit<YConfig, 'gutter' | 'gutterEnd' | 'side'> | undefined
  /** Dated events on the x axis, see {@link ChartEvent}. */
  events?: readonly ChartEvent[] | undefined
  /**
   * The vertical rule under the pointer or a shared cursor. Default: on, except where the chart
   * holds bars (their hover is the bar). Set `true` on a bar chart that stands over other parts on
   * one time axis, so the pointer's line runs through all of them.
   */
  crosshair?: boolean | undefined
  summary?: string
  table?: boolean
  height?: number | 'fill'
  /**
   * The chart box in px for a server render, where nothing is measured: the plot is drawn at this
   * size instead of 640 wide, and shows only in a box that wide (the box stays empty otherwise). Only a `'fill'` chart reads the `height` here;
   * any other draws at its `height` prop or the height law for the width. Without a legend the box is
   * the chart's whole size. Once mounted the chart measures its box.
   */
  initialSize?: { width: number; height?: number | undefined } | undefined
  phase?: Phase | QueryStateLike
  tooltip?: ChartTooltipConfig<D> | false
  zones?: readonly ChartZone[]
  refLines?: readonly ChartRefLine[]
  cursor?: string
  selection?: ChartSelection<D>
  /** A stretch of the x axis the reader marks by dragging over the plot, see {@link ChartRange}. */
  range?: ChartRange<X> | undefined
  /**
   * On a time x: the reader marks a stretch (drag, or Shift and the arrows) and a read-out over the
   * plot gives, for up to three shown series, the change, the percent (where the start is not zero) and
   * the mean, beside the stretch's two ends; Escape clears, and the tooltip hides while it is marked.
   * With `zoom` a button writes the whole UTC days that hold the stretch into that window handle as
   * `custom` (no button where that is a single midnight's day). A touch
   * neither drags nor taps a stretch. With `range` as well, the read-out follows the page's
   * stretch, and a tap marks it as `range` does. Ignored, with a development warning, where x is not a
   * `Date`.
   */
  compare?: { zoom?: ChartZoomTarget | undefined } | undefined
  marks?: CustomMarks<D>
  /** Pointer and arrow keys focus a datum of `focus.items`; the rest dims, the readout follows. */
  focus?: FocusSource<D>
  /**
   * Which axes the chart draws. `'x'`: the x axis alone, no y labels, grid or legend (a tile chart
   * with a time scale). `'none'`: no axes, grid or margin, the plot is the whole box (a 24 px cell, a 72 px
   * stat tile); the tooltip opens below. Default `'all'`.
   */
  axes?: 'all' | 'x' | 'none'
  /**
   * Where the marks that are one node per datum paint: dots, bar bodies and a custom series' marks.
   * `'auto'` (default) moves them to a canvas once the chart draws more than 2,000 of them and keeps
   * SVG below; `'svg'` and `'canvas'` force a path. Axes, labels, the focused mark, hover, linked focus,
   * the keyboard and the tooltip are the same on both, so a chart's code does not change at the line.
   */
  renderer?: 'auto' | 'svg' | 'canvas' | undefined
  /**
   * Who names the lines: `'auto'` (default: end labels from the wide class on a chart tall enough to
   * hold them, the legend below it), `'legend'` or `'endLabels'`. A chart under the end labels' height
   * (a 28 px cell) names no line whichever it is given. On a categorical x axis the end labels sit beside
   * the last points, in a gutter the axis keeps for the widest label where the plot is too narrow to hold
   * them (never over a line); a continuous axis keeps the room the page gave it (`x.domain`).
   */
  naming?: 'auto' | 'legend' | 'endLabels' | undefined
  /**
   * The marks glide for 200 ms instead of jumping when the chart redraws: new data (a filter, a
   * window), a legend toggle, a linked focus or a highlighted entry. Never on the first draw or a
   * resize, under reduced motion (the system's or `data-motion="reduced"`), or on a canvas chart
   * (`renderer`). A mark follows its x value from one dataset to the next. Default `false`.
   */
  morph?: boolean | undefined
}

export type CartesianChartProps<
  D,
  X extends number | Date | string = number | Date | string,
> = CartesianChartCommon<D, X> & CartesianAxisSeries<D, X> & ChartName

// ---- Sparkline and MiniBars ---------------------------------------------------------------

/**
 * A value, or a value with its name: `label` (a week, a build) names the point in the readout and the
 * announcement, `at` dates it (shown when there is no `label`). A `null` value is a gap.
 */
export type {
  SparkPoint,
  MiniBarPoint,
  SparkThreshold,
  MarkName,
  SparklineBase,
  SparklineProps,
  MiniBarsProps,
} from '../core/mark-types'

/**
 * `MiniBars` on a time axis: each point stands at its `at` (the start of its slot, `step` ms wide)
 * between the two ends of `x.domain`, so rows of small bars stand on the same hours as a chart.
 */
export type MiniBarsTimeProps = {
  x?: { domain: readonly [Date, Date]; step: number } | undefined
  /** The room left and right of the bars, px: the numbers the chart above takes in `y`. */
  y?: Pick<YConfig, 'gutter' | 'gutterEnd'> | undefined
  /** With `x`: the shared cursor group. Its line runs through the strip, and the pointer writes it. */
  cursor?: string | undefined
}

/**
 * A stretch of the x axis. On a time or number axis `from` is in it and `to` is not (the end of the
 * last step: the hours 22, 23 and 0 are `22:00` to `01:00`); on a category axis both are in it.
 */
export type ChartStretch<X> = { from: X; to: X }

/**
 * The stretch a reader marks on the plot by dragging, tapping or Shift and the arrows. It marks and
 * never zooms: the page decides what a stretch means. `onChange` runs once per gesture, on release.
 */
export type ChartRange<X extends number | Date | string = number | Date | string> = {
  value: ChartStretch<X> | null
  onChange(value: ChartStretch<X> | null): void
  /** The step an x belongs to, where the page's is coarser than the data's (days over hours). */
  snap?(x: X): ChartStretch<X>
}

/**
 * What `compare.zoom` writes: a `field.range({ presets, custom: true })` handle, or anything whose
 * setter takes a `custom` value with its two ISO days.
 */
export type ChartZoomTarget = {
  useValue(): readonly [unknown, (value: { preset: 'custom'; from: string; to: string }) => void]
}

// ---- ChartCard panes ----------------------------------------------------------------------

/**
 * One pane of a `ChartCard` stacked on one x (`panes`): its share of the chart box by `weight`
 * (default 1) above a 160 px floor (the `short` box), and the chart, called with `height: 'fill'` so
 * it takes the pane. The card grows its box to hold every pane's floor. A pane holding a
 * `RangeNavigator` is a strip instead: its own slim height whatever the `weight`, no share of the box,
 * its presets on the legend row of the pane above where they fit and under the strip where not.
 */
export type ChartPane = {
  /** The pane's share of the box against the others' weights. Default 1. */
  weight?: number | undefined
  chart: BoxSlot
}

// ---- ChartCard ----------------------------------------------------------------------------

/** An `undefined` field is an absent one, so a maybe-value passes straight. */
export type ChartFigure = FrameFigure

/**
 * A chart card's CSV download: the columns the plot draws, the x column first, each a header and one
 * value per datum. A date writes as ISO, a number as written, a missing value as an empty field.
 */
export type ChartCsv = {
  /** The file name the download takes, `.csv` added when missing. */
  readonly filename: string
  readonly columns: readonly {
    readonly label: string
    readonly values: readonly (string | number | Date | null | undefined)[]
  }[]
}

/** An `undefined` field is an absent one, so a maybe-value passes straight. */
export type ChartCardProps = Omit<FrameState, 'phase'> & {
  /**
   * A `Phase` or the query itself. With a query, `empty` follows the one frame rule (`settledEmpty`):
   * `empty.when(data)` decides; else a `filtered` empty holds; else array data is empty at length 0, so
   * for array data it can be passed unconditionally; else the data is an object with no measure of its
   * own, so the empty does not hold, the card draws its body, and a development warning names the card.
   * With a `Phase`, `empty` applies whenever it is set; a `when` on it reads no data and is called with
   * `undefined`, so write it over the page's own rows (`when: () => rows.length === 0`).
   */
  phase?: Phase | QueryStateLike | undefined

  figure?: ChartFigure | undefined
  /**
   * The legend row for marks the page draws through the seam, drawn in every phase. With two or
   * more entries each entry toggles the series of the chart in the box that has its `key`, and a
   * double click or a modifier click isolates it, as a chart's own legend does.
   */
  legend?: readonly LegendEntry[] | undefined
  /** Where the legend sits: under the figure (`head`, default) or in the footer (`foot`). */
  legendAt?: 'head' | 'foot' | undefined
  /** Two facts, or a status line with one fact at its end. */
  footer?: FrameFooter | undefined
  /** One or two controls; a third does not compile. */
  controls?: HeadControls | undefined
  /** One to three header buttons, toggles or a check menu; a fourth does not compile. */
  actions?: HeadActions | undefined
  menu?: CardMenu | undefined
  /** Counted tabs over the figure, bound to an enum handle (`frameTabs`). */
  tabs?: FrameTabs | undefined
  /** A stat strip under the plot, inside the inset. */
  strip?: FrameStrip | undefined
  /** An expand button in the head: the same chart in a dialog at the window's height. */
  expand?: boolean | undefined
  /** A `Download CSV` entry in the menu: the columns the plot draws, x first. */
  csv?: ChartCsv | undefined
  /** Whether a right click, a long press or Shift+F10 on the card opens its menu at the pointer. Default true; the browser's menu stays with false. */
  contextMenu?: boolean | undefined
  /**
   * The chart box: `auto` (default) half the card width between 192 and 420 px; `tall` the same
   * with a 288 px floor, for the chart that answers the page and needs its axis at 390; `short`
   * 160 px; `fill` the card's remainder in a parent that sets the height. Each is a floor: in a grid
   * row the card takes the row's height and the box grows into it, so the cards of a row end level.
   */
  height?: 'auto' | 'tall' | 'short' | 'fill' | undefined
  /**
   * Runs the plot to the card's edges on any size: the chart box leaves the inset's side padding, so it is as
   * wide as the card, and the inset drops its gutter and rounded sides to stay one surface under it. The
   * figure, the legend and the footer keep the card's edge. A phone card whose plot answers the page
   * (a trend, a long series) takes it for the 12 px each side it gives back.
   *
   * @default false
   */
  bleed?: boolean | undefined
  /**
   * One surface: the figure and the chart sit on the card itself, under the title, with no inset
   * behind them. For a card in running text (an article, a guide), where a card around a second
   * card reads as a frame inside a frame. The box, its height and the phases are unchanged.
   *
   * @default false
   */
  flat?: boolean | undefined
  /**
   * Where the figure sits: over the chart (`stack`, default), or left of it (`side`) from the card's
   * `regular` class up, a column of two parts to the chart's three, its readout on a line of its own;
   * narrower the card stacks. For a tile whose figure answers and whose chart shows the shape.
   *
   * @default 'stack'
   */
  layout?: 'stack' | 'side' | undefined
  /**
   * The card is a link: one stretched target over the whole card, named by its title. The chart box,
   * the legend, the tabs and the head's buttons sit above it and keep their own pointer, so a hover
   * still reads the plot.
   */
  href?: LinkHref | undefined
} & (
    | (FrameHead & { chart: BoxSlot; panes?: undefined })
    /**
     * Charts stacked on one x share the chart box: each pane takes its share by `weight` above a
     * 160 px floor, 4 px apart, and the box grows to hold the floors, so no pane and no page states a
     * pixel height at any width.
     */
    | (FrameHead & {
        panes: readonly ChartPane[]
        chart?: undefined
        /** One marked stretch across the panes: a drag in any of them marks all. */
        range?: ChartRange | undefined
      })
    /** A Suspense fallback. */
    | (Partial<FrameHead> & { phase: 'loading'; chart?: undefined; panes?: undefined })
  )
