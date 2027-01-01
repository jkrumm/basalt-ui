/**
 * `BandStrip` — a 1-D state strip: one gap-free band per slot over the shared x axis, no y
 * dimension. Each band is in one of the `states`, tinted by the state's
 * color (or an intensity `fill` of the datum's own), optionally carrying an inset `marker`.
 * Absence is a state like any other: a flat fill whose color differs from every measured state's,
 * not only by alpha, or pale hatching where the page asks for it (`absent: 'hatched'`). Name it
 * with `absentState` and a folded band can carry an `absentFraction` share of it.
 *
 * One grammar with `IntervalTrack`: solid is work, hatched waits. With `labels` the neighbouring
 * bands of one state read as one stretch that carries its name, and the legend goes once every
 * stretch is named. `selection` proposes such a stretch. At a height too small for axis words
 * (`BARE_MAX_PX`) the strip is its bands alone.
 *
 * The rung supplies the legend, cursor, crosshair and tooltip. The visible bands are decorative
 * rects on the rung's `[0, 1]` zone scale (a band scale pads its slots, a strip must not), and an
 * invisible bar per slot on the real x scale carries the pointer, so the cursor keys stay the
 * slots' own.
 */
import { barY } from '@tanstack/charts/bar'
import { decorative } from '@tanstack/charts/mark/decorative'
import { rect } from '@tanstack/charts/rect'
import { text } from '@tanstack/charts/text'
import { useCallback, useContext, useId, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactElement } from 'react'
import { oneOf, requiredProp } from '../../common/errors'
import { useIntl } from '../../core/provider-props'
import { NON_FINITE } from '../../format/shared'
import { BASALT, alpha } from '../../tokens'
import { CV } from '../core/theme'
import { compileCartesian } from '../core/compile'
import type { CartesianDefinition } from '../core/compile'
import { samePlots } from '../core/plot-context'
import type { PlotSizes } from '../core/plot-context'
import { ChartEngine, idPrefixOf } from '../host'
import { ChartLegend, legendEntries } from '../legend'
import type { GlyphKey } from '../legend'
import { PaneGutterContext } from '../pane-gutter'
import { useEventMarks } from './event-marks'
import { useChartSize } from '../sizing'
import { ChartPlaceholder, resolveChartState } from '../state'
import {
  BAND_GLYPH_MIN_PX,
  NOTCH_PX,
  glyphOf,
  groupsOf,
  resolveNamedState,
  toneOf,
} from './band-fold'
import type { Group, NamedChartState } from './band-fold'
import type {
  ChartEvent,
  ChartName,
  ChartRefLine,
  ChartSelection,
  ChartTooltipConfig,
  SeriesColor,
  XConfig,
  YConfig,
} from '../contract'
import type { Phase, QueryStateLike } from '../../core/ports'
import {
  cssColor,
  eventRule,
  toChartState,
  toEngineEvent,
  toEngineTooltip,
  toEngineXRefLine,
} from './cartesian-adapt'
import { emphasis, inkOn } from '../marks'
import { measure as textWidth } from '../label-widths'
import { chartSelection, withSelection } from './cartesian-selection'
import { HatchDefs, hatchCss, hatchUrl } from './hatch'
import type { Hatch } from './hatch'
import { rowX } from '../types'
import type { AxisConfig, ChartMarks, ChartSeries, ChartX, PlotContext, PlotRow } from '../types'

/**
 * A state a strip can draw. A band has no number to plot, so `format` reads the datum. `color` is the
 * state's flat fill, a `{ light, dark }` pair that `cssColor` resolves at the boundary.
 */
export type BandStripSeries<T> = Omit<NamedChartState, 'color'> & {
  /**
   * The tooltip row's value for a band in this state. `null` is an ABSENT reading and renders an
   * em dash; omit the function when the state's name is the whole reading ("Not measured").
   */
  format?: ((d: T) => string | null) | undefined
  color: SeriesColor
  /** The label in a band where `label` does not fit (`labels`). */
  short?: string | undefined
}

/** A stretch of neighbouring bands of one state, by its first and last datum. */
export type BandStretch<T> = { first: T; last: T }

/** A state as the paint reads it: its color resolved to one CSS value. */
type PaintedState<T> = Omit<BandStripSeries<T>, 'color'> & { color: string }

/** One band: its state, and the two ways to qualify it. */
export type BandSpan = {
  /** A `states` key: the band's legend entry, fill and tooltip row. */
  state: string
  /** Overrides the state's fill — an intensity ramp WITHIN a state. `alpha(BASALT.*, …)`, never a hex. */
  fill?: string | undefined
  /**
   * 0..1 of the band's width that no source sample covers, painted from its right edge in the
   * `absentState` color. A fold owes the reader this: a band whose merge reports the one measured
   * member of three would otherwise read as fully measured. Needs `absentState` on the strip.
   */
  absentFraction?: number | undefined
  /**
   * A shorter, inset bar over the band, for a fact that must not be read off the fill ramp (a
   * renegotiation, a restart). Its color is a `states` entry, so the legend names it.
   */
  marker?:
    | {
        /** Defaults to the band's own `state`. */
        state?: string | undefined
        /** Vertical inset from the band's top and bottom, in px. Default 6. */
        inset?: number | undefined
      }
    | undefined
}

/** Collapse adjacent data where one band per datum would be thinner than `minBandPx`. */
export type BandFold<T> = {
  /** Floor on a drawn band's px width. Default 3. */
  minBandPx?: number | undefined
  /**
   * The consumer's merge of a group of adjacent data into the datum drawn in its place — whether
   * that is a max, a sum or a recomputed rate is a question about the measurement. Keep the first
   * datum's `x`, or the cursor key stops naming a real slot.
   */
  merge: (group: T[]) => T
}

/** The strip's props: the v3 chart vocabulary of `contract.ts` over the band model. */
export type BandStripProps<T, K extends string = string> = ChartName & {
  data: readonly T[]
  /** The shared x axis: a slot's value, and its format, domain, ticks and title. */
  x: XConfig<T>
  /** A pixel height, or `'fill'` for the parent's height; at 24 px and under, bands alone with no x axis or words. */
  height?: number | 'fill' | undefined
  /** The load state: a `Phase`, or the query result a frame reads. */
  phase?: Phase | QueryStateLike | undefined
  /**
   * `false` hides the legend of two or more states, `true` keeps it; unset, it goes once `labels`
   * names every stretch.
   */
  legend?: boolean | undefined
  /**
   * Writes each state's `label` into its stretches of neighbouring bands, left aligned: the `short`
   * one where the long one does not fit, none where neither does (the tooltip has it); the `absentState`
   * is never written, its band stays quiet and its legend key names it.
   */
  labels?: boolean | undefined
  /**
   * A click and Enter propose the stretch under the pointer or focus as its first and last datum, a
   * click on blank ground `null`. The strip rings the stretch that starts at `selected.first`.
   */
  selection?: ChartSelection<BandStretch<T>> | undefined
  /** How the `absentState` paints: its flat fill (default) or pale hatching in its color. */
  absent?: 'flat' | 'hatched' | undefined
  /** Charts with the same cursor name share one hover; a chart that must not share omits it. */
  cursor?: string | undefined
  /**
   * `gutter`: the left margin in px; under a chart with its own `y.gutter` pass the same number, so
   * both plots start on one column (unset, a strip in a card's `panes` takes only the gutter that panes
   * with none of their own share).
   */
  y?: Pick<YConfig, 'gutter' | 'gutterEnd'> | undefined
  /** `false` hides the tooltip; `rows` adds data rows beside the band's state. */
  tooltip?: ChartTooltipConfig<T> | false | undefined
  /** Dated events: dashed rules on the x axis with their label, or marks over the strip (`ChartEvent`; a bare strip keeps rules). */
  events?: readonly ChartEvent[] | undefined
  /** Vertical rules on the x axis (`axis: 'x'`), in the given color. */
  refLines?: readonly Extract<ChartRefLine, { axis: 'x' }>[] | undefined
  states: readonly (BandStripSeries<T> & { key: K })[]
  /** Which state, fill and marker each datum has. Memoize it: a new function recompiles the chart. */
  getBand: (d: T) => BandSpan
  fold?: BandFold<T> | undefined
  /**
   * The `states` key that means "not measured". A band in it is flat-filled like any state; a
   * band in another state paints its `absentFraction` share in this state's color, and the
   * tooltip adds this state's row. Absent stays a legended state, flat by default: it reads as
   * "no data" by hue and by sitting at the band's right edge, not as zero.
   */
  absentState?: K | undefined
}

/**
 * Where a time or number stands on a strip of equal bands, each one the slot from its x to the next
 * (`bandShare` of a band's start is its left edge); `null` for a category or off the strip.
 */
function bandShare(starts: readonly ChartX[], at: ChartX): number | null {
  if (typeof at === 'string' || starts.length < 2) return null
  const nums = starts.map(Number)
  const i = nums.findLastIndex((start) => start <= +at)
  if (i < 0) return null
  const [from, next = 2 * from! - nums[i - 1]!] = nums.slice(i)
  const share = (i + (+at - from!) / (next - from!)) / nums.length
  return share <= 1 ? share : null
}

/** The previous object while every field is `Object.is`-equal: a one-dependency memo key. */
function useShallowStable<V extends Record<string, unknown>>(next: V): V {
  const [kept, setKept] = useState(next)
  const same = [...new Set([...Object.keys(kept), ...Object.keys(next)])].every((k) =>
    Object.is(kept[k], next[k]),
  )
  // Render-phase setState: React re-renders at once with `kept` replaced, no effect, no stale frame.
  if (!same) setKept(next)
  return same ? kept : next
}

// A size container: the legend picks none/dots/chips from this box's width in CSS, so the server
// HTML already carries the right one (`chart-legend.module.css`). `width: 100%` because a size
// container cannot take its width from its content.
const rootStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  width: '100%',
  minWidth: 0,
  containerType: 'inline-size',
}
const DEFAULT_MIN_BAND_PX = 3
const DEFAULT_MARKER_INSET = 6
/** A stated height at or under this holds no axis words: the bands take the whole box. */
const BARE_MAX_PX = 24
const LABEL_SIZE = BASALT.text.micro
/** Air before and after a band's label, px. */
const LABEL_PAD = 4
/** Room beyond the width table for a wider face, as the lane labels take (`LABEL_SLACK`). */
const TEXT_SLACK = 1.2
/** The share of the absent color in a hatched absence's ground. */
const HATCH_GROUND = 25

/** The whole strip is one row: a fixed unit domain, no ticks, no grid. */
const STRIP_AXIS = {
  domain: [0, 1],
  ticks: [],
  grid: false,
} as const satisfies AxisConfig<unknown>

/** Forces the rung's hidden `[0, 1]` x scale (`zx`) into existence; draws nothing. */
const ZX_ANCHOR = [{ fill: 'transparent' }] as const

/** A band whose state is not in `states`: a typo in dev, a neutral tint in production. */
const UNKNOWN_FILL = alpha(CV.neutral, 0.2)

type Cell = { f0: number; f1: number; y0: number; y1: number }
/** A state's glyph at a band's centre, on the rung's `[0, 1]` zone scale. */
type Glyph = { f: number; glyph: string }
/** Cells sharing one paint: a `rect` mark takes a constant fill and opacity. */
type Layer = { fill: string; opacity: number; cells: Cell[] }
/** A slot that answers the pointer: its own source datum, and the (possibly merged) one it reads. */
type Hit<T> = {
  slot: number
  source: T
  state: string
  datum: T
  /** The first slot of the stretch the slot belongs to. */
  stretch: number | undefined
}
/** A shown primary part of one band, in slot order. */
type Run = {
  state: string
  fill: string
  f0: number
  f1: number
  /** A marker sits on it: no label stands there. */
  marked: boolean
  from: number
  to: number
}
/** A stretch: the slots `[from, to)` and the zone `[f0, f1]` of one state's neighbouring bands. */
type Stretch = { from: number; to: number; f0: number; f1: number; runs: Run[] }
type Label = { f: number; text: string; ink: string; backing: Cell | undefined }

/** Appends a cell to the layer with this paint, creating it in first-use order. */
function paintInto(layers: Map<string, Layer>, fill: string, opacity: number, cell: Cell): void {
  const key = `${fill}|${opacity}`
  const layer = layers.get(key)
  if (layer) layer.cells.push(cell)
  else layers.set(key, { fill, opacity, cells: [cell] })
}

type LayoutInput<T> = {
  data: readonly T[]
  getBand: (d: T) => BandSpan
  fold: BandFold<T> | undefined
  absentState: string | undefined
  states: ReadonlyMap<string, PaintedState<T>>
  /** State keys the legend has not toggled off. */
  visible: ReadonlySet<string>
  width: number
  height: number
  /** Legend-hover dimming for a state key. */
  emphasis: (key: string) => number
  /** The absent state's paint where it is not its flat fill (a pattern), and its ground. */
  absentPaint: { fill: string; ground: string } | undefined
  /** Whether the stretches carry their names. */
  labels: boolean
}

/** NaN and out-of-range fractions (a 0/0 on an un-folded slot) must not reach an SVG attribute. */
const clampFraction = (f: number | undefined): number =>
  f === undefined || Number.isNaN(f) ? 0 : Math.min(1, Math.max(0, f))

/**
 * The share of a band the strip's absent state owns. A band already in that state is absent in
 * whole, so the fraction only qualifies the others.
 */
function absentShareOf(span: BandSpan, absentKey: string | undefined): number {
  return absentKey === undefined || span.state === absentKey
    ? 0
    : clampFraction(span.absentFraction)
}

/**
 * The one visibility-aware split that paint, hits and the tooltip all read: the absent share that
 * is drawn (a hidden absent state gives its share back to the primary part) and whether the
 * primary part is drawn (a hidden primary state leaves its part unpainted, the absent part
 * untouched). `isVisible` is the legend's test, in whichever form the caller holds it.
 */
function resolveAbsent(
  span: BandSpan,
  absentKey: string | undefined,
  isVisible: (key: string) => boolean,
): { share: number; primaryShown: boolean } {
  const share = absentKey !== undefined && isVisible(absentKey) ? absentShareOf(span, absentKey) : 0
  return { share, primaryShown: share < 1 && isVisible(span.state) }
}

/** A state's tooltip value: its own reading, an em dash for `null`, empty when the name says it all. */
const stateValue = <T,>(s: PaintedState<T>, d: T): string =>
  s.format ? (s.format(d) ?? NON_FINITE) : ''

const unknownState = (prop: string, got: string, known: Iterable<string>): Error =>
  new Error(oneOf('BandStrip', prop, [...known], got))

type PaintCtx<T> = {
  base: Map<string, Layer>
  markers: Map<string, Layer>
  states: ReadonlyMap<string, PaintedState<T>>
  visible: ReadonlySet<string>
  height: number
  emphasis: (key: string) => number
  /** The strip's absent state, when it names a real entry of `states`. */
  absentKey: string | undefined
  absentPaint: LayoutInput<T>['absentPaint']
  runs: Run[]
}

/**
 * Paints one band: its primary part (when shown), its absent share from the right edge, and its
 * marker over the primary part. Returns which states answer the pointer for the band's slots.
 */
function paintSpan<T>(
  ctx: PaintCtx<T>,
  span: BandSpan,
  cell: { f0: number; f1: number },
  slots: { from: number; to: number },
): { primary: boolean; absent: boolean } {
  const { states, visible, absentKey } = ctx
  const state = states.get(span.state)
  if (!state && process.env.NODE_ENV !== 'production')
    throw unknownState('BandSpan.state', span.state, states.keys())
  if (
    absentKey === undefined &&
    clampFraction(span.absentFraction) > 0 &&
    process.env.NODE_ENV !== 'production'
  )
    throw new Error(
      requiredProp('BandStrip', 'absentState', 'a BandSpan carries an absentFraction'),
    )
  const { share, primaryShown } = resolveAbsent(span, absentKey, (k) => visible.has(k))
  // An unknown state (production only) has no visibility to toggle: it always paints.
  const primary = state ? primaryShown : share < 1
  const absentStyle = absentKey === undefined ? undefined : states.get(absentKey)
  const split = cell.f1 - (cell.f1 - cell.f0) * share
  if (primary) {
    const flat = span.fill ?? (state ? alpha(state.color, state.fillOpacity ?? 1) : UNKNOWN_FILL)
    const fill = span.state === absentKey ? (ctx.absentPaint?.fill ?? flat) : flat
    paintInto(ctx.base, fill, ctx.emphasis(span.state), { ...cell, f1: split, y0: 0, y1: 1 })
    ctx.runs.push({
      state: span.state,
      fill,
      f0: cell.f0,
      f1: split,
      marked: span.marker !== undefined,
      ...slots,
    })
  }
  if (share > 0 && absentStyle && absentKey !== undefined)
    paintInto(
      ctx.base,
      ctx.absentPaint?.fill ?? alpha(absentStyle.color, absentStyle.fillOpacity ?? 1),
      ctx.emphasis(absentKey),
      { f0: split, f1: cell.f1, y0: 0, y1: 1 },
    )

  if (span.marker && primary) {
    const markerKey = span.marker.state ?? span.state
    const markerState = states.get(markerKey)
    if (!markerState && process.env.NODE_ENV !== 'production')
      throw unknownState('BandSpan.marker.state', markerKey, states.keys())
    if (!markerState || visible.has(markerKey)) {
      const inset = (span.marker.inset ?? DEFAULT_MARKER_INSET) / Math.max(ctx.height, 1)
      paintInto(ctx.markers, markerState?.color ?? UNKNOWN_FILL, ctx.emphasis(markerKey), {
        ...cell,
        f1: split,
        y0: inset,
        y1: 1 - inset,
      })
    }
  }
  // An unknown state (production only) answers no pointer: a tooltip row needs its series.
  return { primary: primary && state !== undefined, absent: share > 0 }
}

/** Neighbouring runs of one state: they abut on the axis and in the data. */
function stretchesOf(runs: readonly Run[]): Stretch[] {
  const out: Stretch[] = []
  for (const run of runs) {
    const last = out.at(-1)
    const prev = last?.runs.at(-1)
    if (last && prev && prev.state === run.state && prev.to === run.from && prev.f1 === run.f0) {
      last.runs.push(run)
      last.to = run.to
      last.f1 = run.f1
    } else out.push({ from: run.from, to: run.to, f0: run.f0, f1: run.f1, runs: [run] })
  }
  return out
}

/**
 * The ink on a fill: a fill that lets the card through is read as what it shows on the card. An alpha
 * layer is `color-mix(in srgb, c N%, transparent)`; with the card in place of `transparent` it is the
 * layer composited over the card, and a layer wrapped in another composes as it lies.
 */
function inkOnFill(fill: string): string {
  return inkOn(fill.replaceAll(', transparent)', `, ${CV.surface})`))
}

/**
 * A stretch's label: left aligned on the leading bands of one fill with no marker, so the ink is
 * chosen for the one color it stands on. The long name, else the short one, else none.
 */
function labelOf<T>(input: LayoutInput<T>, stretch: Stretch): Label | undefined {
  const head = stretch.runs[0]
  const state = head && input.states.get(head.state)
  // The absent state stays quiet: its band is not a measurement to name, and its legend key carries the name.
  if (
    !head ||
    !state ||
    head.marked ||
    head.state === input.absentState ||
    input.height < LABEL_SIZE + 2
  )
    return undefined
  let end = head.f0
  for (const run of stretch.runs) {
    if (run.fill !== head.fill || run.marked) break
    end = run.f1
  }
  const room = (end - head.f0) * input.width - 2 * LABEL_PAD
  const fits = [state.label, state.short].flatMap((text) => {
    if (text === undefined) return []
    const width = textWidth(text, LABEL_SIZE, 400) * TEXT_SLACK
    return width <= room ? [{ text, width }] : []
  })[0]
  if (!fits) return undefined
  const chip = (LABEL_SIZE + 6) / 2 / input.height
  // Lines behind text break it: a hatched label stands on a patch of the pattern's own ground.
  const patched = head.fill === input.absentPaint?.fill
  return {
    f: head.f0,
    text: fits.text,
    ink: patched ? CV.ink : inkOnFill(head.fill),
    // A chip behind the words alone, so the stretch still reads as hatched.
    backing: patched
      ? {
          f0: head.f0,
          f1: head.f0 + (fits.width + 2 * LABEL_PAD) / input.width,
          y0: Math.max(0, 0.5 - chip),
          y1: Math.min(1, 0.5 + chip),
        }
      : undefined,
  }
}

/**
 * Where every band and marker goes, and which slots answer the pointer. Pure: base layers and
 * marker layers come back separately so the caller can paint all markers after all bands (a
 * marker in another state's color must never sit under a later band).
 */
function layoutBands<T>(input: LayoutInput<T>): {
  base: Layer[]
  markers: Layer[]
  hits: Hit<T>[]
  glyphs: Glyph[]
  notches: Layer[]
  stretches: Stretch[]
  labels: Label[]
  /** Every drawn color is named in the picture: each stretch labelled, no share or marker. */
  allLabelled: boolean
} {
  const { data, getBand, fold, absentState: absentKey } = input
  const cap = Math.floor(input.width / (fold?.minBandPx ?? DEFAULT_MIN_BAND_PX))
  const groups: Group<T>[] =
    fold && data.length > cap
      ? groupsOf(data, cap)
      : data.map((d, start) => ({ start, items: [d] }))
  const ctx: PaintCtx<T> = {
    base: new Map(),
    markers: new Map(),
    states: input.states,
    visible: input.visible,
    height: input.height,
    emphasis: input.emphasis,
    absentKey,
    absentPaint: input.absentPaint,
    runs: [],
  }
  const hits: Hit<T>[] = []
  const glyphs: Glyph[] = []
  const notches = new Map<string, Layer>()
  // Per group, what its slots answer with: the stretches are known only once all groups are painted.
  const answered: {
    group: Group<T>
    datum: T
    state: string
    primary: boolean
    absent: boolean
  }[] = []
  let unlabelled = false

  for (const g of groups) {
    const datum = fold && g.items.length > 1 ? fold.merge(g.items) : g.items[0]
    if (datum === undefined) continue
    const span = getBand(datum)
    const cell = { f0: g.start / data.length, f1: (g.start + g.items.length) / data.length }
    const answers = paintSpan(ctx, span, cell, { from: g.start, to: g.start + g.items.length })
    answered.push({ group: g, datum, state: span.state, ...answers })
    if (answers.absent || (span.marker && answers.primary)) unlabelled = true
    const named = input.states.get(span.state)
    const glyph = named && glyphOf(named)
    // The primary part's centre: an absent share is taken from the right edge.
    if (answers.primary && glyph) {
      const share = absentShareOf(span, absentKey)
      const width = cell.f1 - cell.f0
      // The fractions are float differences: a 16 px cell may measure 15.999… px.
      if (width * input.width >= BAND_GLYPH_MIN_PX - 1e-6)
        glyphs.push({ f: cell.f0 + (width * (1 - share)) / 2, glyph })
      else {
        // Too narrow for the glyph: a notch along the bottom keeps the state off hue alone.
        const px = NOTCH_PX[toneOf(named) === 'bad' ? 'bad' : 'warn']
        // The state's own fill pulled towards the ink: it reads on any surface, as a cut-out would not.
        const fill = span.fill ?? named.color
        paintInto(
          notches,
          `color-mix(in srgb, ${fill} 50%, ${BASALT.ink})`,
          input.emphasis(span.state),
          {
            f0: cell.f0,
            f1: cell.f0 + width * (1 - share),
            y0: 0,
            y1: Math.min(px / Math.max(input.height, 1), 0.5),
          },
        )
      }
    }
  }
  const stretches = stretchesOf(ctx.runs)
  const stretchAt = new Map(stretches.flatMap((s) => s.runs.map((r) => [r.from, s.from] as const)))
  for (const { group, datum, state, primary, absent } of answered) {
    const stretch = stretchAt.get(group.start)
    group.items.forEach((source, i) => {
      const slot = group.start + i
      if (primary) hits.push({ slot, source, state, datum, stretch })
      if (absent && absentKey !== undefined)
        hits.push({ slot, source, state: absentKey, datum, stretch })
    })
  }
  const labels = input.labels
    ? stretches.flatMap((s) => {
        const label = labelOf(input, s)
        if (!label) unlabelled = true
        return label ? [label] : []
      })
    : []
  // A labelled stretch names its state: its glyphs and notches would only cross the words.
  const worded = (f: number): boolean =>
    labels.length > 0 &&
    stretches.some((s) => f >= s.f0 && f < s.f1 && labels.some((l) => l.f === s.f0))
  return {
    stretches,
    labels,
    allLabelled: input.labels && !unlabelled,
    base: [...ctx.base.values()],
    markers: [...ctx.markers.values()],
    hits,
    glyphs: glyphs.filter((g) => !worded(g.f)),
    notches: [...notches.values()].flatMap((layer) => {
      const cells = layer.cells.filter((c) => !worded(c.f0))
      return cells.length > 0 ? [{ ...layer, cells }] : []
    }),
  }
}

/**
 * A one-dimensional strip of gap-free bands over the shared x axis, each band in one of the `states`
 * (an uptime day, a deploy, a phase), with an optional inset marker.
 *
 * @useWhen a single row of states over time is the figure (up, degraded, down; running, failed, idle)
 * @neverWhen there is a value axis (use Lines or Bars), or two categories cross (use Heatmap)
 * @instead Lines, Bars, Heatmap
 */
export function BandStrip<T, K extends string = string>(props: BandStripProps<T, K>): ReactElement {
  const {
    getBand,
    fold,
    absentState,
    data,
    x,
    y,
    height,
    phase,
    legend,
    labels = false,
    selection,
    absent = 'flat',
    cursor,
    tooltip,
    events,
    refLines,
    label,
  } = props
  const gutter = y?.gutter
  const gutterEnd = y?.gutterEnd
  // A bare strip has no height to spare: its events stay rules.
  const bare = typeof height === 'number' && height <= BARE_MAX_PX
  const { marked, room, onFrame: placeMarks, layer } = useEventMarks(events, bare)
  // How the strip's axis reads an x, as last built: what places an event's mark.
  const xShare = useRef<((v: ChartX) => number | null) | null>(null)
  const place = useCallback(
    (frame: { x: number; y: number; width: number }) => {
      if (xShare.current) placeMarks(frame, xShare.current)
    },
    [placeMarks],
  )
  // The engine reads CSS colors: a `{ light, dark }` pair resolves here, once per `states` change.
  const states = useMemo(
    () => props.states.map((s) => ({ ...s, color: cssColor(s.color) })),
    [props.states],
  )
  // Resolved once: a misconfigured absent state degrades to primary-only paint, hits and rows.
  const absentKey = resolveNamedState(
    'BandStrip',
    'BandStrip.absentState',
    absentState,
    states.map((s) => s.key),
  )

  if (absent === 'hatched' && absentKey === undefined && process.env.NODE_ENV !== 'production')
    throw new Error(requiredProp('BandStrip', 'absentState', "absent: 'hatched'"))
  const chartId = useId()
  // One pattern per strip: the absent state's color on a pale ground of itself.
  const hatched = useMemo<{ hatch: Hatch; key: string } | undefined>(() => {
    const state = states.find((s) => s.key === absentKey)
    if (absent !== 'hatched' || !state) return undefined
    const color = alpha(state.color, state.fillOpacity ?? 1)
    const ground = `color-mix(in srgb, ${state.color} ${HATCH_GROUND}%, ${CV.surface})`
    const id = `${idPrefixOf(chartId, 'hatch')}-absent`
    return { key: state.key, hatch: { id, color, ground } }
  }, [states, absentKey, absent, chartId])
  const absentPaint = useMemo(
    () => hatched && { fill: hatchUrl(hatched.hatch.id), ground: hatched.hatch.ground },
    [hatched],
  )
  // The stretches as last drawn, by first slot, for a click to name one: `marks` writes it.
  const stretchEnds = useMemo(() => new Map<number, number>(), [])
  const stretchKeys = useMemo(() => new WeakMap<object, number>(), [])

  const series = useMemo<(ChartSeries<T> & GlyphKey & { hatch?: string })[]>(
    () =>
      states.map((s) => ({
        key: s.key,
        ...(s.key === hatched?.key && {
          hatch: hatchCss(hatched.hatch.color, hatched.hatch.ground),
        }),
        label: s.label,
        color: s.color,
        mark: 'bar' as const,
        ...(s.fillOpacity !== undefined && { fillOpacity: s.fillOpacity }),
        ...(s.tooltip !== undefined && { tooltip: s.tooltip }),
        ...(s.legend !== undefined && { legend: s.legend }),
        ...(s.note !== undefined && { note: s.note }),
        getValue: (d) => {
          const span = getBand(d)
          const share = absentShareOf(span, absentKey)
          if (span.state === s.key) return share < 1 ? 1 : null
          return s.key === absentKey && share > 0 ? 1 : null
        },
        formatValue: (_v, d) => stateValue(s, d),
        // The key draws the mark its bands draw: the same glyph, in the surface ink the band glyphs use.
        glyph: glyphOf(s),
        glyphInk: CV.surface,
      })),
    [states, getBand, absentKey, hatched],
  )

  // A strip too low for axis words draws none in its bands either.
  const worded = labels && !bare
  const [named, setNamed] = useState(true)
  const selectedFirst = selection?.selected?.first
  const marks = useCallback(
    (plot: PlotContext<T, ChartX>): ChartMarks => {
      xShare.current = (v) => bandShare(data.map(x.value), v) ?? plot.xFraction(v)
      const {
        base,
        markers,
        hits,
        glyphs,
        notches,
        stretches,
        labels: words,
        allLabelled,
      } = layoutBands({
        data,
        getBand,
        fold,
        absentState: absentKey,
        states: new Map(states.map((s) => [s.key, s])),
        visible: new Set(plot.visible.map((s) => s.key)),
        // The bands are drawn on the plot; `plot.width` is the frame, gutter included.
        width: plot.plotWidth,
        height: plot.plotHeight,
        emphasis: (key) => emphasis(plot.highlighted, { key }),
        absentPaint,
        labels: worded,
      })
      if (worded) queueMicrotask(() => setNamed(allLabelled))
      stretchEnds.clear()
      for (const s of stretches) stretchEnds.set(s.from, s.to)
      const picked =
        selectedFirst === undefined
          ? undefined
          : stretches.find((s) => data[s.from] === selectedFirst)
      const backings = words.flatMap((w) => (w.backing ? [w.backing] : []))
      const rowKeys = new Map<PlotRow<T, ChartX>, string>()
      const rows: PlotRow<T, ChartX>[] = hits.map((h) => {
        const row = { x: x.value(h.source), y: 1, series: h.state, datum: h.datum }
        rowKeys.set(row, `${h.slot}|${h.state}`)
        if (h.stretch !== undefined) stretchKeys.set(row, h.stretch)
        return row
      })
      return [
        ...[...base, ...markers].map(({ fill, opacity, cells }, i) =>
          decorative(
            rect(cells, {
              id: `band-${i}`,
              x1: 'f0',
              x2: 'f1',
              y1: 'y0',
              y2: 'y1',
              xScale: 'zx',
              fill,
              inset: 0,
              ...(opacity < 1 && { fillOpacity: opacity }),
            }),
          ),
        ),
        ...notches.map(({ fill, opacity, cells }, i) =>
          decorative(
            rect(cells, {
              id: `band-notches-${i}`,
              x1: 'f0',
              x2: 'f1',
              y1: 'y0',
              y2: 'y1',
              xScale: 'zx',
              fill,
              inset: 0,
              ...(opacity < 1 && { fillOpacity: opacity }),
            }),
          ),
        ),
        ...(glyphs.length > 0
          ? [
              decorative(
                text(glyphs, {
                  id: 'band-glyphs',
                  x: 'f',
                  y: () => 0.5,
                  xScale: 'zx',
                  text: 'glyph',
                  fill: CV.surface,
                  fontSize: BASALT.text.xs,
                  fontWeight: 600,
                  anchor: 'middle',
                }),
              ),
            ]
          : []),
        ...(backings.length > 0
          ? [
              decorative(
                rect(backings, {
                  id: 'label-backings',
                  x1: 'f0',
                  x2: 'f1',
                  y1: 'y0',
                  y2: 'y1',
                  xScale: 'zx',
                  fill: absentPaint?.ground ?? 'none',
                  inset: 0,
                }),
              ),
            ]
          : []),
        ...(words.length > 0
          ? [
              decorative(
                text(words, {
                  id: 'band-labels',
                  x: 'f',
                  y: () => 0.5,
                  xScale: 'zx',
                  text: 'text',
                  fill: (l: Label) => l.ink,
                  fontSize: LABEL_SIZE,
                  anchor: 'start',
                  dx: LABEL_PAD,
                }),
              ),
            ]
          : []),
        ...(picked
          ? [
              decorative(
                rect([{ f0: picked.f0, f1: picked.f1, y0: 0, y1: 1 }], {
                  id: 'selection',
                  x1: 'f0',
                  x2: 'f1',
                  y1: 'y0',
                  y2: 'y1',
                  xScale: 'zx',
                  fill: 'none',
                  stroke: CV.brand,
                  strokeWidth: 2,
                  inset: 1,
                }),
              ),
            ]
          : []),
        ...(rows.length > 0
          ? [
              barY(rows, {
                id: 'hit',
                // One row per source slot and state, whatever the x values look like.
                key: (r) => rowKeys.get(r) ?? '',
                x: rowX,
                y1: 0,
                y2: 1,
                fill: 'transparent',
              }),
            ]
          : []),
      ]
    },
    [
      states,
      getBand,
      fold,
      absentKey,
      data,
      x,
      absentPaint,
      worded,
      selectedFirst,
      stretchEnds,
      stretchKeys,
    ],
  )

  // `getValue` cannot see the legend, so a fully absent band has no primary row. When the absent
  // state is hidden the strip paints the primary fill instead, and its row is added back here by
  // the same `resolveAbsent` that paints it.
  const engineTip = useMemo(
    () => (tooltip === undefined || tooltip === false ? tooltip : toEngineTooltip(tooltip)),
    [tooltip],
  )
  const tooltipWithPrimary = useMemo<typeof engineTip>(() => {
    if (engineTip === false || absentKey === undefined) return engineTip
    return {
      ...engineTip,
      rows: (d, ctx) => {
        const span = getBand(d)
        const primary = states.find((s) => s.key === span.state)
        const { primaryShown } = resolveAbsent(span, absentKey, (k) =>
          ctx.visible.some((s) => s.key === k),
        )
        const readdPrimary =
          primary?.tooltip !== false &&
          primary &&
          primaryShown &&
          absentShareOf(span, absentKey) === 1
        return [
          ...(readdPrimary
            ? [
                {
                  label:
                    primary.note === undefined
                      ? primary.label
                      : `${primary.label} · ${primary.note}`,
                  value: stateValue(primary, d),
                  color: primary.color,
                },
              ]
            : []),
          ...(engineTip?.rows?.(d, ctx) ?? []),
        ]
      },
    }
  }, [engineTip, absentKey, getBand, states])

  const engineEvents = useMemo(
    () => (events?.length ? events.map((e) => toEngineEvent(e, marked(e))) : undefined),
    [events, marked],
  )
  const xRules = useMemo(
    () => [
      ...(refLines ?? []).map(toEngineXRefLine),
      ...(events ?? []).filter((e) => !marked(e)).map(eventRule),
    ],
    [refLines, events, marked],
  )
  const engineX = useMemo(
    () => ({
      x: x.value,
      ...(x.domain !== undefined && { xDomain: x.domain }),
      ...(x.format !== undefined && { formatX: x.format }),
      ...(x.tickFormat !== undefined && { formatXTick: x.tickFormat }),
      ...(x.title !== undefined && { xTitle: x.title }),
      ...(x.scale !== undefined && { xScale: x.scale }),
      ...(x.ticks !== undefined && { xTicks: x.ticks as number | readonly ChartX[] }),
    }),
    [x],
  )
  const chartState = toChartState(phase)
  const stable = useShallowStable({
    ...engineX,
    data,
    series,
    marks,
    cursorResolution: 'leading' as const,
    tooltip: tooltipWithPrimary,
    ...(cursor !== undefined && { cursorGroup: cursor }),
    ...(engineEvents !== undefined && { events: engineEvents }),
    ...(xRules.length > 0 && { xRefLines: xRules }),
  })

  const { locale } = useIntl()
  const { ref, coarse } = useChartSize()
  // A strip has no y labels: it takes the panes' shared gutter and reports none of its own.
  const pane = useContext(PaneGutterContext)
  const yGutter = gutter ?? pane?.gutter
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set())
  const [highlighted, setHighlighted] = useState<string | null>(null)
  // The engine lays the plot out AFTER `marks` runs, and the bands read its size: recompile once.
  const [plot, setPlot] = useState<PlotSizes | null>(null)
  const onPlot = useCallback((next: PlotSizes) => {
    setPlot((prev) => (samePlots(prev, next) ? prev : next))
  }, [])
  const pick = selection?.onSelect
  const selectedSlot = useMemo(() => {
    const at = selectedFirst === undefined ? -1 : data.indexOf(selectedFirst)
    return at === -1 ? null : at
  }, [data, selectedFirst])
  // The engine selects a stretch by its first slot; the app is told its first and last datum.
  const controller = useMemo(() => {
    if (pick === undefined) return undefined
    const slots = data.map((_, i) => i)
    return chartSelection<number>(
      slots,
      new Map(slots.map((i) => [i, i])),
      {
        selected: selectedSlot,
        onSelect: (from) => {
          const to = from === null ? undefined : stretchEnds.get(from)
          const first = from === null ? undefined : data[from]
          const last = to === undefined ? undefined : data[to - 1]
          pick(first === undefined || last === undefined ? null : { first, last })
        },
      },
      (row) => stretchKeys.get(row),
    )
  }, [pick, data, selectedSlot, stretchEnds, stretchKeys])
  const definition = useMemo(() => {
    const compiled = compileCartesian<T, ChartX>({
      ...stable,
      chartId,
      locale,
      hidden,
      highlighted,
      coarse,
      plot,
      band: true,
      tooltipBelow: true,
      y: STRIP_AXIS,
      // A strip has no value axis: its focused slot reads no y chip (a lone `1` on the cursor).
      yAxis: false,
      xZones: ZX_ANCHOR,
      ...(yGutter !== undefined && { yGutter }),
      ...(gutter !== undefined && { bareGutter: gutter }),
      ...(gutterEnd !== undefined && { yGutterEnd: gutterEnd }),
      ...(room && { eventRoom: true }),
      ...(bare && { bare: true, stripTooltip: true }),
    })
    return withSelection(
      compiled,
      controller as unknown as CartesianDefinition['selection'] | undefined,
    )
  }, [
    stable,
    chartId,
    locale,
    hidden,
    highlighted,
    coarse,
    plot,
    yGutter,
    gutter,
    gutterEnd,
    room,
    bare,
    controller,
  ])

  // The legend names every state: a single entry names nothing the axis and tooltip do not.
  const entryCount = legendEntries(series, false)[0]?.length ?? 0
  // With the states named in their bands the legend goes: unless one is not (too narrow, a share, a
  // marker) or one is toggled off, which only the legend brings back. `marks` reports it from the
  // laid-out width; until then the names count as fitting.
  const showLegend =
    legend !== false &&
    entryCount > 1 &&
    (legend === true || !(worded && named && hidden.size === 0))
  const onToggle = useCallback((key: string) => {
    setHidden((prev) => {
      const next = new Set(prev)
      if (!next.delete(key)) next.add(key)
      return next
    })
  }, [])
  const resolved = resolveChartState(chartState)
  const legendNode = showLegend ? (
    <ChartLegend
      series={series}
      hidden={hidden}
      mode="auto"
      groups={false}
      toggle
      onToggle={onToggle}
      onHighlight={setHighlighted}
      concealed={resolved !== null}
    />
  ) : null

  return (
    <div ref={ref} data-basalt-chart="" data-chart-id={chartId} style={rootStyle}>
      {resolved === null ? (
        <ChartEngine
          definition={definition}
          ariaLabel={label}
          height={height}
          idPrefix={idPrefixOf(chartId)}
          coarse={coarse}
          onPlot={onPlot}
          {...(events && { onFrame: place, overlay: layer })}
        />
      ) : (
        <ChartPlaceholder state={chartState} height={height} />
      )}
      {legendNode}
      {hatched !== undefined && <HatchDefs hatches={[hatched.hatch]} />}
    </div>
  )
}
