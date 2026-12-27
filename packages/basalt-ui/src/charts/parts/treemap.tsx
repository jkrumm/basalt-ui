/**
 * `Treemap` — parts of one whole as tiles sized by a value, on the engine's own `treemap` mark
 * (layout, padding, hit test and arrow keys are the engine's). Over it: a label ladder per tile
 * (name, value and note; name; value; nothing), headers for two-level groups, a fill per tile, dimming and
 * a ring around the focused one. A tile's hover rows are data.
 */
import { treemap } from '@tanstack/charts/hierarchy/treemap'
import { controlledSignal } from '@tanstack/charts/interaction/signal'
import { keyedSelection } from '@tanstack/charts/selection'
import type { KeyedSelection } from '@tanstack/charts/selection'
import type { TreemapNode } from '@tanstack/charts/hierarchy/treemap'
import { colorGradientLegend } from '@tanstack/charts/legend'
import type {
  ChartFocusStrategy,
  ChartMark,
  ChartPoint,
  SceneNode,
  StoredChartSpec,
} from '@tanstack/charts/types/core'
import { scaleQuantize } from 'd3-scale'
import { useCallback, useId, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactElement } from 'react'
import { useFormat } from '../../core/format'
import type { FocusSource } from '../../core/focus-store'
import { charts } from '../../core/messages/charts'
import { useMessages } from '../../core/messages/use-messages'
import type { Empty } from '../../core/phase'
import type { Phase, QueryStateLike } from '../../core/ports'
import { inStillSubtree } from '../../common/motion-still'
import { useCoarsePointer } from '../../common/use-media-query'
import { EXACT_DIGITS } from '../../format/shared'
import { alpha, BASALT } from '../../tokens'
import { HEIGHT_MIN } from '../box'
import type { ChartName, ChartSelection, SeriesColor } from '../contract'
import type { CartesianDefinition } from '../core/compile'
import { engineRow } from '../core/compile'
import { engineTooltip } from '../core/cursor'
import { cardPortal } from '../core/portal'
import { CHART_THEME, CV, DIMMED } from '../core/theme'
import { engineFocusHandler, useFocusHandle } from '../focus'
import { ChartEngine, idPrefixOf } from '../host'
import { ChartLegend } from '../legend'
import type { GlyphKey } from '../legend'
import { ChartPlaceholder, resolveChartState } from '../state'
import type { ChartSeries, ChartTooltipRow } from '../types'
import { glyphOf, resolveNamedState } from './band-fold'
import { cssColor, toChartState } from './cartesian-adapt'
import type { HeatmapState } from './heatmap'
import { ABSENT_OPACITY, RAMP_LEVELS, RAMP_OPACITIES } from './heatmap-fill'
import { flatInk, stateFill, stateInk } from './heatmap-ink'
import {
  fitLabel,
  fitLines,
  lineHeight,
  TILE_GAP,
  textWidth,
  treemapRows,
  treemapTiler,
} from './treemap-layout'
import type { HeaderBox, LabelLine, TreemapRow } from './treemap-layout'

/** A named tile state, the shape of a `Heatmap` state: a flat fill and its legend entry. */
export type TreemapState<K extends string = string> = HeatmapState<K>

/** A second number coloring the tiles on a ramp of `color`, apart from the size. */
export type TreemapShade<D> = {
  /** The number a tile's intensity reads; `null` draws the flat absent fill. */
  value: (d: D) => number | null
  /** The legend's title and the tooltip row's label. */
  label: string
  /** The range the ramp spans. Default `[0, max]` of the data. */
  domain?: readonly [number, number] | undefined
  /** Writes the number in the tooltip and on the legend's two ends. Default: the chart's `format`. */
  format?: ((v: number) => string) | undefined
}

type TreemapBase<D, K extends string> = {
  data: readonly D[]
  /** A datum's identity: focus, motion between two data states and `parent` links follow it. */
  id: (d: D) => string
  /**
   * The group a datum sits in, two levels at most: another datum's `id` (that datum is then the
   * group, named by `name`, with no tile of its own) or a group's name. `null` stays ungrouped.
   */
  parent?: ((d: D) => string | null) | undefined
  /** The tile's text, the tooltip's header. */
  name: (d: D) => string
  /** The tile's size; `null`, zero or a negative number draws no tile. */
  value: (d: D) => number | null
  /**
   * The tile fill, a `{ light, dark }` pair: one for all, or per tile (a status token). With
   * `shade` it is the ramp's full ink, so one pair. Default: the brand fill.
   */
  color?: SeriesColor | ((d: D) => SeriesColor) | undefined
  /** The state a datum is in, a `states` key, or `undefined` for `color`. Memoize it. */
  getState?: ((d: D) => K | undefined) | undefined
  /** The named states `getState` may return, legended under the tiles with a glyph for warn and bad. */
  states?: readonly TreemapState<K>[] | undefined
  /** Color by a number, with a gradient legend. A named state wins over it. */
  shade?: TreemapShade<D> | undefined
  /** `false` hides the state chips and the gradient legend. */
  legend?: boolean | undefined
  /** Writes the size in the tile, its header and the tooltip. Default: every digit, in the provider's locale. */
  format?: ((v: number) => string) | undefined
  /** Rows after the value row, per tile. Called with the datum. */
  tooltip?:
    | (
        | false
        | {
            /** Extra rows, data only: a status shows only on a CartesianChart's rich tooltip. */
            rows?: ((d: D) => readonly Omit<ChartTooltipRow, 'status'>[]) | undefined
            /** The value row's label. Default "Value". */
            valueLabel?: string | undefined
          }
      )
    | undefined
  /**
   * `useChartFocus(data, …)`: the hovered or arrowed tile focuses its datum, the others dim, and
   * `focus.readout` drives a card fact. A list row beside the chart rings its tile the same way.
   */
  focus?: FocusSource<D> | undefined
  /**
   * A click or Enter on a tile proposes its datum to `onSelect`; a click on the blank surface
   * proposes `null`. The chart paints no selection and keeps no drill-down or zoom of its own: the
   * app swaps `data` (a group's own parts, a breadcrumb) and holds `selected`. A group header is not
   * pressable: the app reads the group off the datum of a pressed tile. Memoize the object: a new one every render rebuilds the chart on each pass.
   */
  selection?: ChartSelection<D> | undefined
  /** A short third line in a tile that has room for it, `null` for none. */
  annotate?: ((d: D) => string | null) | undefined
  /** A pixel height, or `'fill'` for the parent's height. Default: the chart height of the width. */
  height?: number | 'fill' | undefined
  /** The load state, as on every data part: a `Phase` or a query result. */
  phase?: Phase | QueryStateLike | undefined
  /** The measured-empty state once the query settled; `cause` is the line the tile prints. */
  empty?: Empty | null | undefined
}

export type TreemapProps<D, K extends string = string> = TreemapBase<D, K> & ChartName

type Node<D> = TreemapNode<TreemapRow<D>>
type Point<D> = ChartPoint<Node<D>, string, number>

const MARK_ID = 'basalt-treemap'
const RADIUS = 3
const PAD = 6
const RING = 2
/** How far outside a tile a pointer still reads it: the gap between two tiles. */
const REACH = TILE_GAP * 2
const noStates: readonly never[] = []
const noneHidden: ReadonlySet<string> = new Set()
const noop = (): void => {}
/** An entry that says nothing, concealed in a `'fill'` chart that has no state legend: it keeps the row's room. */
const reserved: readonly (ChartSeries<unknown> & GlyphKey)[] = [
  { key: 'reserved', label: '\u00a0', color: CV.neutral, mark: 'bar', getValue: () => null },
]
const fillStyle: CSSProperties = {
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  minHeight: HEIGHT_MIN,
}

type Rect = { x: number; y: number; width: number; height: number }
type RectNode = Extract<SceneNode, { kind: 'rect' }>

/** A tile's fill and the ink that reads on it, dimmed or not. */
type Paint = { fill: string; opacity: number; ink: string }

type PaintOptions<D> = {
  paint: (d: D, dimmed: boolean) => Paint
  /** A tile's name, then the lines that follow it (the size, a note). */
  lines: (d: D, value: number) => { name: LabelLine; rest: readonly LabelLine[] }
  glyph: (d: D) => string
  header: (name: string, value: number) => readonly (readonly LabelLine[])[]
  dimmed: (d: D) => boolean
  ringed: (d: D) => boolean
}

const textNode = (
  key: string,
  line: LabelLine,
  at: { x: number; y: number; fill: string; anchor?: 'end' },
  owner?: ChartPoint,
): SceneNode => ({
  kind: 'label',
  key,
  x: at.x,
  y: at.y,
  text: line.text,
  anchor: at.anchor ?? 'start',
  baseline: 'middle',
  fontSize: line.size,
  fontWeight: line.weight,
  style: { fill: at.fill },
  ...(owner && { pointOwner: owner }),
})

/** A tile's rect repainted, and the text that fits it. */
function tileNodes<D>(rect: RectNode, options: PaintOptions<D>): SceneNode[] {
  const point = rect.interaction?.point as Point<D> | undefined
  const datum = point?.datum.data?.datum
  if (!point || datum === undefined) return [rect]
  const { fill, opacity, ink } = options.paint(datum, options.dimmed(datum))
  const nodes: SceneNode[] = [{ ...rect, style: { ...rect.style, fill, fillOpacity: opacity } }]
  const glyph: LabelLine = { text: options.glyph(datum), size: BASALT.text.sm, weight: 700 }
  const label = options.lines(datum, point.datum.value)
  const lines = fitLabel(label.name, label.rest, rect.width - PAD * 2, rect.height - PAD)
  let y = rect.y + PAD / 2
  for (const [i, line] of lines.entries()) {
    const at = { x: rect.x + PAD, y: y + lineHeight(line) / 2, fill: ink }
    nodes.push(textNode(`${rect.key}:line${i}`, line, at, point))
    y += lineHeight(line)
  }
  // The state's mark, in the top corner the name leaves free: a status is not told by hue alone.
  const room = lines.length === 0 ? rect.width : rect.width - PAD * 2 - nameWidth(lines)
  if (glyph.text !== '' && fitLines([glyph], room - PAD * 2, rect.height - PAD).length > 0) {
    const at = {
      x: rect.x + rect.width - PAD,
      y: rect.y + PAD / 2 + lineHeight(glyph) / 2,
      fill: ink,
      anchor: 'end' as const,
    }
    nodes.push(textNode(`${rect.key}:glyph`, glyph, at, point))
  }
  return nodes
}

/**
 * The engine's keyed selection over the tiles: the key is a tile's row key, so the app keeps
 * holding datums. A group or the root has no datum and is not selectable.
 */
export function treemapSelection<D>(
  rows: readonly TreemapRow<D>[],
  selection: ChartSelection<D>,
): KeyedSelection<Node<D>, string, string, number> {
  const { selected, onSelect } = selection
  const byKey = new Map(rows.map((r) => [r.key, r.datum]))
  const held = selected === null ? undefined : rows.find((r) => r.datum === selected)
  return keyedSelection<Node<D>, string, string, number>({
    selected: controlledSignal<string | null>(held?.key ?? null, (next) =>
      onSelect(next === null ? null : (byKey.get(next) ?? null)),
    ),
    key: (node) => (node.data?.datum === undefined ? undefined : node.data.key),
  })
}

const nameWidth = (lines: readonly LabelLine[]): number => textWidth(lines[0] as LabelLine)

/**
 * The engine's treemap mark with basalt's paint over its scene: every tile refilled and labelled,
 * group headers, and the focus ring last so no neighbour covers it. `rects` collects each point's
 * box for the pointer.
 */
function painted<D>(
  mark: ChartMark<Node<D>, string, number, never, never>,
  headers: Map<string, HeaderBox>,
  groupNames: ReadonlyMap<string, string>,
  rects: Map<string, Rect>,
  options: PaintOptions<D>,
): ChartMark<Node<D>, string, number, never, never> {
  return {
    ...mark,
    initialize(context) {
      const initialized = mark.initialize(context)
      return {
        ...initialized,
        resolveLayout(layout) {
          headers.clear()
          const resolved = initialized.resolveLayout!(layout)
          return {
            ...resolved,
            render(rendering) {
              const scene = resolved.render(rendering)
              const group = scene.nodes[0] as Extract<SceneNode, { kind: 'group' }>
              const tiles = group.children.filter((n): n is RectNode => n.kind === 'rect')
              rects.clear()
              const ring: SceneNode[] = []
              const children = tiles.flatMap((rect) => {
                const point = rect.interaction?.point as Point<D> | undefined
                if (point) rects.set(point.key, rect)
                const datum = point?.datum.data?.datum
                if (datum !== undefined && options.ringed(datum))
                  ring.push({
                    kind: 'rect',
                    key: `${rect.key}:ring`,
                    x: rect.x + RING / 2,
                    y: rect.y + RING / 2,
                    width: Math.max(0, rect.width - RING),
                    height: Math.max(0, rect.height - RING),
                    radius: RADIUS,
                    style: { fill: 'none', stroke: CV.ink, strokeWidth: RING },
                  })
                return tileNodes(rect, options)
              })
              const titles = [...headers].flatMap(([key, box]): SceneNode[] => {
                const lines = options
                  .header(groupNames.get(key) ?? '', box.value)
                  .find((row) => row.reduce((w, l) => w + textWidth(l) + PAD, 0) <= box.width)
                let x = layout.chart.x + box.x + PAD / 2
                return (lines ?? []).map((line, i) => {
                  const at = { x, y: layout.chart.y + box.y + box.height / 2, fill: CV.inkMuted }
                  x += textWidth(line) + PAD
                  return textNode(`${key}:header${i}`, line, at)
                })
              })
              return {
                ...scene,
                nodes: [{ ...group, children: [...titles, ...children, ...ring] }],
              }
            },
          }
        },
      }
    },
  }
}

/** The distance from a pointer to a box, 0 inside it. */
const reach = (box: Rect, x: number, y: number): number =>
  Math.hypot(
    Math.max(box.x - x, 0, x - box.x - box.width),
    Math.max(box.y - y, 0, y - box.y - box.height),
  )

/**
 * The pointer reads the tile under it; the arrow keys walk the tiles in layout order (the engine's
 * point order: largest first, group by group), not by their centres' x.
 */
function tileFocus<D>(
  rects: ReadonlyMap<string, Rect>,
): ChartFocusStrategy<Node<D>, string, number> {
  return {
    resolve: (points, { x, y }) => {
      let nearest: Point<D> | undefined
      let at = REACH
      for (const point of points) {
        const box = rects.get(point.key)
        const distance = box ? reach(box, x, y) : Infinity
        if (distance <= at) [nearest, at] = [point, distance]
      }
      return nearest ? [nearest] : []
    },
    group: (_points, { point }) => [point],
    navigation: (points) => points,
  }
}

/**
 * Parts of one whole as tiles whose area is their size: a long tail of categories, a disk's folders,
 * a budget's lines. One level, or two through `parent` with a header per group (areas compare within
 * a group; headers take their height off it). A tile's name wraps after `_` and `.` and at a space,
 * never inside a word; a tile too small for its text shows the name alone, then the value, then nothing; a tiny value is weighted as a 100 px² tile and none is painted thinner than 4 px, so
 * the tail stays visible (a plot too small for that shares what it has). Hover rows are data.
 * Every fact in a hover row must also be reachable in a table or a list beside the chart: a phone has
 * no hover. The tiles are one tab stop with arrow keys (largest first), Home, End and Escape. A click
 * or Enter on a tile is `selection`: the app swaps `data` for a drill-down and keeps its breadcrumb.
 * `value`, `name`, `id`, `parent`, `color`, `getState` and `shade` need a stable identity (module scope
 * or memoized) to spare the work: a new function every render rebuilds the chart on each pass.
 *
 * @useWhen parts of one whole are many (a few dozen) and their sizes, not their order, are the answer
 * @neverWhen there are fewer than about eight parts (use a one-row stacked BarList), the exact values matter more than the pattern (use a table), or a tile must fill in parts inside itself (one fill per tile: make each part a tile) or the chart must zoom or keep a breadcrumb itself (the app swaps `data` on `selection`: recipe `treemap-drill`)
 * @instead BarList, Bars, DataTable
 */
export function Treemap<D, K extends string = string>(props: TreemapProps<D, K>): ReactElement {
  const t = useMessages(charts)
  const {
    label,
    data,
    id,
    parent,
    name,
    value,
    color,
    getState,
    states = noStates,
    shade,
    legend = true,
    format: ownFormat,
    tooltip,
    annotate,
    selection,
    height,
    phase,
    empty,
  } = props
  // The part reads the focus itself, so the page that holds the scope never renders for a hover.
  const focus = useFocusHandle(props.focus)
  // Without `focus` the chart keeps the focused tile's key itself: it still dims and rings.
  const [own, setOwn] = useState<string | null>(null)
  const held = focus?.span
  const numbers = useFormat()
  const exact = useCallback((v: number) => numbers.number(v, EXACT_DIGITS), [numbers])
  const format = ownFormat ?? exact
  const showTooltip = tooltip !== false
  const tooltipConfig = tooltip === false ? undefined : tooltip
  const tooltipRows = tooltipConfig?.rows
  const valueLabel = tooltipConfig?.valueLabel ?? t('charts.value')
  const coarse = useCoarsePointer()
  const chartId = useId()
  const stateKeys = useMemo(() => states.map((s) => s.key), [states])
  const stateByKey = useMemo(() => new Map(states.map((s) => [s.key, s])), [states])

  const rows = useMemo(
    () => treemapRows(data, { id, parent, name, value }),
    [data, id, parent, name, value],
  )
  const focused =
    focus === undefined ? (rows.find((r) => r.key === own)?.datum ?? null) : focus.datum

  // The engine reads the system setting only: a subtree the app stilled is said here.
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const still = inStillSubtree(box)

  const definition = useMemo<CartesianDefinition>(() => {
    const headers = new Map<string, HeaderBox>()
    const rects = new Map<string, Rect>()
    const heldSet = new Set<unknown>(held?.length ? held : [focused])
    const ringed = (d: D): boolean => focused !== null && heldSet.has(d)
    const dimmed = (d: D): boolean => focused !== null && !heldSet.has(d)
    const stateOf = (d: D): TreemapState<K> | undefined => {
      if (getState === undefined) return undefined
      const key = resolveNamedState('Treemap', 'Treemap.getState', getState(d), stateKeys)
      return key === undefined ? undefined : stateByKey.get(key)
    }
    const colorOf = (d: D): string => {
      const pair = typeof color === 'function' ? color(d) : color
      return pair === undefined ? CV.brand : cssColor(pair)
    }
    const shaded = data.map((d) => shade?.value(d) ?? 0)
    const [lo, hi] = shade?.domain ?? [0, Math.max(0, ...shaded.filter(Number.isFinite))]
    // A flat or inverted domain would map every value to one step; widen it to a unit.
    const levelOf = scaleQuantize<number>()
      .domain([lo, hi > lo ? hi : lo + 1])
      .range(RAMP_OPACITIES)
    const flat = (fill: string, opacity: number, dim: boolean): Paint => ({
      fill,
      opacity: opacity * (dim ? DIMMED : 1),
      ink: flatInk(fill, opacity, dim),
    })
    const paint = (d: D, dim: boolean): Paint => {
      const state = stateOf(d)
      if (state !== undefined) {
        const fill = stateFill(state)
        const strength = state.fillOpacity ?? 1
        const opacity = strength * (dim ? DIMMED : 1)
        return { fill, opacity, ink: stateInk(fill, strength, dim) }
      }
      if (shade === undefined) return flat(colorOf(d), 1, dim)
      const n = shade.value(d)
      if (n === null || !Number.isFinite(n)) return flat(CV.neutral, ABSENT_OPACITY, dim)
      return flat(colorOf(d), levelOf(n), dim)
    }
    const small = { size: BASALT.text.micro, weight: 400 }
    const options: PaintOptions<D> = {
      paint,
      dimmed,
      ringed,
      glyph: (d) => {
        const state = stateOf(d)
        return (state && glyphOf({ ...state, color: stateFill(state) })) ?? ''
      },
      lines: (d, size) => {
        const note = annotate?.(d)
        return {
          name: { text: name(d), size: BASALT.text.xs, weight: 600 },
          rest: [{ text: format(size), ...small }, ...(note ? [{ text: note, ...small }] : [])],
        }
      },
      header: (title, total) => {
        const head = { text: title, size: BASALT.text.micro, weight: 600 }
        return [[head, { text: format(total), ...small }], [head]]
      },
    }
    const groupNames = new Map(rows.map((r) => [r.key, r.name]))
    // The mark builds its hierarchy at once and throws on no rows, so no tile means no mark.
    const mark =
      rows.length === 0
        ? undefined
        : treemap(rows, {
            id: MARK_ID,
            nodeId: (r: TreemapRow<D>) => r.key,
            parentId: (r: TreemapRow<D>) => r.parent,
            value: (r: TreemapRow<D>) => r.size,
            method: treemapTiler<D>(headers),
            paddingInner: TILE_GAP,
            inset: 0,
            radius: RADIUS,
            sort: (a, b) => b.value - a.value,
          })
    const showRamp = legend && shade !== undefined
    const base = typeof color === 'function' || color === undefined ? CV.brand : cssColor(color)
    const tooltipOptions = showTooltip
      ? {
          use: engineTooltip,
          portal: cardPortal('card'),
          placement: ['top', 'bottom'] as const,
          content: (points: readonly ChartPoint[]) => {
            const node = points[0]?.datum as Node<D> | undefined
            const datum = node?.data?.datum
            if (!node || datum === undefined) return { rows: [] }
            const n = shade?.value(datum) ?? null
            const entries: ChartTooltipRow[] = [
              { label: valueLabel, value: format(node.value), color: paint(datum, false).fill },
              ...(shade && n !== null
                ? [{ label: shade.label, value: (shade.format ?? format)(n) }]
                : []),
              ...(tooltipRows?.(datum) ?? []),
            ]
            return { title: name(datum), rows: entries.map(engineRow) }
          },
        }
      : (false as const)

    const controller = selection === undefined ? undefined : treemapSelection(rows, selection)
    return {
      chart: (): StoredChartSpec => ({
        marks: mark ? [painted(mark, headers, groupNames, rects, options)] : [],
        scales: { x: null, y: null },
        // No axes, so no gutters; the ramp legend's room under the tiles is the engine's to reserve.
        margin: { top: 0, right: 0, left: 0, ...(!showRamp && { bottom: 0 }) },
        ...(shade && {
          color: {
            scale: scaleQuantize<string>()
              .domain([lo, hi > lo ? hi : lo + 1])
              .range(RAMP_OPACITIES.map((a) => alpha(base, a))),
            ...(showRamp && {
              legend: colorGradientLegend({
                steps: RAMP_LEVELS,
                format: shade.format ?? format,
                placement: 'bottom',
                label: shade.label,
              }),
            }),
          },
        }),
        theme: CHART_THEME,
      }),
      tooltip: tooltipOptions,
      // Tiles glide between two data states; the engine snaps under the system's reduced motion.
      ...(!still && { svgAnimation: true as const }),
      focus: tileFocus<D>(rects) as ChartFocusStrategy,
      // The ring is the tile's own outline; the engine's dot would sit on the label.
      focusRing: false as const,
      ...(controller === undefined
        ? {}
        : { selection: controller as unknown as NonNullable<CartesianDefinition['selection']> }),
    }
  }, [
    data,
    rows,
    color,
    name,
    getState,
    stateKeys,
    stateByKey,
    shade,
    legend,
    format,
    annotate,
    selection,
    showTooltip,
    tooltipRows,
    valueLabel,
    focused,
    held,
    still,
  ])

  // The engine reports its tile again after every rebuild; only a move may take the focus, or an
  // arrowed tile would take it back from a list row the pointer is on.
  const reported = useRef<string | null>(null)
  // The engine's own keys report as its pointer does: a key brings the joined row into view.
  const keyed = useRef(false)
  const onFocusDatum = useCallback(
    (node: unknown): void => {
      const row = (node as Node<D> | null)?.data
      const datum = row?.datum ?? null
      // By key: a rebuilt `data` hands the same tile a new object.
      const key = row?.key ?? null
      if (key === reported.current) return
      reported.current = key
      if (focus === undefined) setOwn(key)
      else engineFocusHandler(focus, () => keyed.current)?.(datum)
    },
    [focus],
  )
  // The engine lets go of an arrowed tile only when focus leaves the chart, so Escape says it left.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Escape' || focused === null) return
    event.preventDefault()
    event.stopPropagation()
    event.target.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  }

  // Legend-only series (`getValue` is always null).
  const legendSeries = useMemo<(ChartSeries<D> & GlyphKey)[]>(
    () =>
      getState === undefined
        ? []
        : states.map((s) => ({
            ...s,
            color: stateFill(s),
            mark: 'bar' as const,
            glyph: glyphOf({ ...s, color: stateFill(s) }),
            glyphInk: stateInk(stateFill(s), s.fillOpacity ?? 1, false),
            getValue: () => null,
          })),
    [states, getState],
  )
  const state = toChartState(phase, empty)
  const resolved = resolveChartState(state)
  // A `'fill'` plot is what the parent leaves after the legend row, so two maps in one grid row plot
  // at one height only when each holds one row of the same height: the state legend never wraps there. The gradient legend is the engine's own room.
  const holdsRow = legend && height === 'fill' && shade === undefined && legendSeries.length === 0
  const boxHeight = height
  const wrapStyle = height === 'fill' ? fillStyle : undefined
  return (
    <div data-basalt-chart="" style={wrapStyle}>
      {resolved === null ? (
        // The svg inside is the tab stop; this only hears its Escape.
        <div
          role="presentation"
          ref={setBox}
          onKeyDown={onKeyDown}
          onKeyDownCapture={() => (keyed.current = true)}
          // Tab enters the chart with no key press inside it.
          onFocusCapture={() => (keyed.current = true)}
          onPointerMoveCapture={() => (keyed.current = false)}
          style={height === 'fill' ? fillStyle : undefined}
        >
          <ChartEngine
            definition={definition}
            ariaLabel={label}
            height={boxHeight}
            idPrefix={idPrefixOf(chartId)}
            coarse={coarse}
            onFocusDatum={onFocusDatum}
          />
          {focus?.live}
        </div>
      ) : (
        <ChartPlaceholder state={state} height={boxHeight} ghost="grid" />
      )}
      {(holdsRow || (legend && legendSeries.length > 0)) && (
        <ChartLegend
          series={holdsRow ? reserved : legendSeries}
          hidden={noneHidden}
          mode="chips"
          oneRow={height === 'fill'}
          groups={false}
          toggle={false}
          onToggle={noop}
          onHighlight={noop}
          concealed={resolved !== null || holdsRow}
        />
      )}
    </div>
  )
}
