/**
 * `Sankey` — flows between stages as ribbons whose width is their value, on the engine's own
 * `sankeyDiagram` mark (layout, node columns and link geometry are the engine's). Over it: a fill per
 * node, a ribbon in the color of its target node, labels beside the nodes, focus along a path and the
 * keys that walk the graph. A node's or a flow's hover rows are data.
 */
import { link } from '@tanstack/charts/link'
import { sankeyDiagram } from '@tanstack/charts/network/sankey'
import { rect } from '@tanstack/charts/rect'
import { text } from '@tanstack/charts/text'
import type {
  ChartCurve,
  ChartFocusStrategy,
  ChartPoint,
  StoredChartSpec,
} from '@tanstack/charts/types/core'
import { useCallback, useId, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactElement } from 'react'
import { useFormat } from '../../core/format'
import type { FocusSource } from '../../core/focus-store'
import { charts } from '../../core/messages/charts'
import { useMessages } from '../../core/messages/use-messages'
import type { Empty } from '../../core/phase'
import type { Phase, QueryStateLike } from '../../core/ports'
import { useCoarsePointer } from '../../common/use-media-query'
import { EXACT_DIGITS } from '../../format/shared'
import { alpha, BASALT } from '../../tokens'
import { HEIGHT_MIN } from '../box'
import { chartLabels } from '../chart-labels'
import type { ChartName, SeriesColor } from '../contract'
import type { CartesianDefinition } from '../core/compile'
import { engineRow } from '../core/compile'
import { engineTooltip } from '../core/cursor'
import { cardPortal } from '../core/portal'
import { CHART_THEME, CV, DIMMED, DIMMED_TEXT } from '../core/theme'
import { engineFocusHandler, useFocusHandle } from '../focus'
import { ChartEngine, idPrefixOf } from '../host'
import { ChartPlaceholder, resolveChartState } from '../state'
import type { ChartTooltipRow } from '../types'
import { cssColor, toChartState } from './cartesian-adapt'

type SankeyBase<N extends object, L extends object> = {
  /** The nodes, one per id: stages and groups. */
  nodes: readonly N[]
  /** The flows between two nodes. A flow of zero or a negative value draws nothing. */
  links: readonly L[]
  /** A node's identity: `source` and `target` name it, focus follows it. */
  nodeId: (n: N) => string
  /** The node's label and the tooltip's header. */
  nodeName: (n: N) => string
  /** The id of the node a flow leaves. */
  source: (l: L) => string
  /** The id of the node a flow enters. */
  target: (l: L) => string
  /** The flow's size, the width of its ribbon. */
  value: (l: L) => number
  /**
   * A node's fill, a `{ light, dark }` pair: one for all, or per node (a status token). A flow takes the
   * color of its target node at a quiet alpha. Default: the brand fill.
   */
  color?: SeriesColor | ((n: N) => SeriesColor) | undefined
  /** Writes the sizes in labels and tooltips. Default: every digit, in the provider's locale. */
  format?: ((v: number) => string) | undefined
  /** Rows after the value row (and, for a flow, the share of its source), per node or flow. */
  tooltip?:
    | (
        | false
        | {
            /** Extra rows of a node, data only: a status shows only on a CartesianChart's rich tooltip. */
            nodeRows?: ((n: N) => readonly Omit<ChartTooltipRow, 'status'>[]) | undefined
            /** Extra rows of a flow, data only. */
            linkRows?: ((l: L) => readonly Omit<ChartTooltipRow, 'status'>[]) | undefined
            /** The value row's label. Default "Value". */
            valueLabel?: string | undefined
          }
      )
    | undefined
  /**
   * `useChartFocus(nodes, …)`: the hovered or arrowed node focuses its datum, the nodes and flows on its
   * paths stay drawn and the rest dims. A list row beside the chart rings its node the same way.
   */
  focus?: FocusSource<N> | undefined
  /** A second line in a node's label that has room for it, `null` for none. */
  annotate?: ((n: N) => string | null) | undefined
  /** A pixel height, or `'fill'` for the parent's height. Default: the chart height of the width. */
  height?: number | 'fill' | undefined
  /** The load state, as on every data part: a `Phase` or a query result. */
  phase?: Phase | QueryStateLike | undefined
  /** The measured-empty state once the query settled; `cause` is the line the chart prints. */
  empty?: Empty | null | undefined
}

export type SankeyProps<N extends object, L extends object> = SankeyBase<N, L> & ChartName

const MARK_ID = 'basalt-sankey'
const NODE_WIDTH = 12
const NODE_PADDING = 8
/** A node is never drawn thinner than this, px; its flows keep their widths. */
const MIN_NODE = 4
const RING = 2
/** Air between a node and its label, px. */
const LABEL_GAP = 6
const LEADING = 4
const LABEL_SIZE = BASALT.text.xs
const NOTE_SIZE = BASALT.text.micro
/** A label wraps after a space at most twice, so on three lines. */
const MAX_LINES = 3
/** The last column's labels may take this share of the plot's width. */
const LAST_SHARE = 0.4
/** A flow's alpha at rest, and on a focused node's paths. */
const LINK_QUIET = 0.3
const LINK_ON = 0.5
/** How far outside a node a pointer still reads it, px. */
const REACH = 2
const fillStyle: CSSProperties = {
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  minHeight: HEIGHT_MIN,
}

/** A flow ribbon's centre line: out of the source and into the target level, as the engine's flows are. */
const horizontalBend: ChartCurve = {
  line: (points) => {
    const [from, to] = points
    if (!from || !to) return ''
    const middle = (from[0] + to[0]) / 2
    return `M${from[0]},${from[1]}C${middle},${from[1]} ${middle},${to[1]} ${to[0]},${to[1]}`
  },
  area: () => '',
}

/** The graph as the part reads it, from the props alone: columns, order and paths need no layout. */
export type SankeyModel<N, L> = {
  ids: readonly string[]
  /** The column of each node (the engine's `left` alignment: its longest path from a start). */
  depth: readonly number[]
  /** The node indexes of each column, in the input order the layout keeps. */
  columns: readonly (readonly number[])[]
  /** What a node's flows read, largest first. */
  out: readonly (readonly Edge<L>[])[]
  inn: readonly (readonly Edge<L>[])[]
  value: readonly number[]
  nodes: readonly N[]
}
type Edge<L> = { node: number; value: number; link: L }

/** Nodes and the flows of a positive value; a flow with an unknown end is left to the engine to name. */
export function sankeyModel<N extends object, L extends object>(
  props: Pick<SankeyBase<N, L>, 'nodes' | 'links' | 'nodeId' | 'source' | 'target' | 'value'>,
): SankeyModel<N, L> {
  const { nodes, links, nodeId, source, target, value } = props
  const ids = nodes.map(nodeId)
  const at = new Map(ids.map((id, i) => [id, i]))
  const out: Edge<L>[][] = nodes.map(() => [])
  const inn: Edge<L>[][] = nodes.map(() => [])
  for (const link of links) {
    const size = value(link)
    const from = at.get(source(link))
    const to = at.get(target(link))
    if (!(size > 0) || from === undefined || to === undefined) continue
    out[from]?.push({ node: to, value: size, link })
    inn[to]?.push({ node: from, value: size, link })
  }
  const depth = nodes.map(() => 0)
  const waiting = inn.map((edges) => edges.length)
  const ready = waiting.flatMap((n, i) => (n === 0 ? [i] : []))
  for (const from of ready) {
    for (const edge of out[from] ?? []) {
      depth[edge.node] = Math.max(depth[edge.node] ?? 0, (depth[from] ?? 0) + 1)
      waiting[edge.node] = (waiting[edge.node] ?? 0) - 1
      if (waiting[edge.node] === 0) ready.push(edge.node)
    }
  }
  const columns: number[][] = []
  for (const [i, d] of depth.entries()) (columns[d] ??= []).push(i)
  const sum = (edges: readonly Edge<L>[]): number => edges.reduce((s, e) => s + e.value, 0)
  const largest = (edges: Edge<L>[]): Edge<L>[] => edges.toSorted((a, b) => b.value - a.value)
  return {
    ids,
    depth,
    columns: columns.map((c) => c ?? []),
    out: out.map(largest),
    inn: inn.map(largest),
    value: nodes.map((_, i) => Math.max(sum(out[i] ?? []), sum(inn[i] ?? []))),
    nodes,
  }
}

/** The nodes and flows on the paths through a node: upstream to the first column, downstream to the last. */
export function sankeyPaths<N, L>(
  model: SankeyModel<N, L>,
  start: number,
): { nodes: ReadonlySet<number>; links: ReadonlySet<L> } {
  const nodes = new Set<number>([start])
  const links = new Set<L>()
  const walk = (edges: SankeyModel<N, L>['out'], from: number): void => {
    for (const edge of edges[from] ?? []) {
      links.add(edge.link)
      if (nodes.has(edge.node)) continue
      nodes.add(edge.node)
      walk(edges, edge.node)
    }
  }
  walk(model.out, start)
  walk(model.inn, start)
  return { nodes, links }
}

/** Where a key takes the focus: the node it lands on, `undefined` when the key is not ours, `null` to clear. */
export function sankeyStep<N, L>(
  model: SankeyModel<N, L>,
  key: string,
  from: number | null,
): number | null | undefined {
  if (key === 'Escape') return null
  if (!/^(Arrow(Up|Down|Left|Right)|Home|End)$/.test(key)) return undefined
  const first = model.columns[0]?.[0]
  if (from === null) return first ?? null
  const column = model.columns[model.depth[from] ?? 0] ?? []
  const row = column.indexOf(from)
  switch (key) {
    case 'ArrowDown':
      return column[Math.min(column.length - 1, row + 1)] ?? from
    case 'ArrowUp':
      return column[Math.max(0, row - 1)] ?? from
    case 'ArrowRight':
      return model.out[from]?.[0]?.node ?? from
    case 'ArrowLeft':
      return model.inn[from]?.[0]?.node ?? from
    case 'Home':
      return column[0] ?? from
    default:
      return column[column.length - 1] ?? from
  }
}

/** A node as the part draws it: the engine's box, never thinner than `MIN_NODE`. */
type Box<N> = {
  kind: 'node'
  key: string | number
  data: N
  layer: number
  value: number
  x0: number
  x1: number
  y0: number
  y1: number
}

const isBox = (datum: unknown): datum is Box<unknown> =>
  typeof datum === 'object' && datum !== null && (datum as { kind?: unknown }).kind === 'node'

type Ribbon = { kind: 'link'; x1: number; y1: number; x2: number; y2: number; width: number }
const isRibbon = (datum: unknown): datum is Ribbon =>
  typeof datum === 'object' && datum !== null && (datum as { kind?: unknown }).kind === 'link'

/** The vertical centre of a ribbon at a pointer's x: the cubic's x runs one way, so a bisection finds t. */
function ribbonAt(link: Ribbon, x: number): number | undefined {
  if (x < link.x1 || x > link.x2) return undefined
  const middle = (link.x1 + link.x2) / 2
  const along = (t: number): number => {
    const u = 1 - t
    return (
      u * u * u * link.x1 + 3 * u * u * t * middle + 3 * u * t * t * middle + t * t * t * link.x2
    )
  }
  let [lo, hi] = [0, 1]
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (along(mid) < x) lo = mid
    else hi = mid
  }
  const t = (lo + hi) / 2
  const u = 1 - t
  return (u * u * u + 3 * u * u * t) * link.y1 + (3 * u * t * t + t * t * t) * link.y2
}

/** The node under a pointer, else the flow under it, else nothing; arrow keys never reach this. */
function sankeyFocus(landing: () => string | null): ChartFocusStrategy {
  return {
    resolve: (points, { x, y }) => {
      const node = points.find(({ datum }) => {
        if (!isBox(datum)) return false
        return (
          x >= datum.x0 - REACH &&
          x <= datum.x1 + REACH &&
          y >= datum.y0 - REACH &&
          y <= datum.y1 + REACH
        )
      })
      if (node) return [node]
      const flow = points.find(({ datum }) => {
        if (!isRibbon(datum)) return false
        const centre = ribbonAt(datum, x)
        return centre !== undefined && Math.abs(y - centre) <= Math.max(datum.width, 2) / 2
      })
      return flow ? [flow] : []
    },
    group: (_points, { point }) => [point],
    // Tab enters at the first node of the first column. After one of the part's keys the engine is offered
    // the node it names alone, so its next or previous point is that node.
    navigation: (points) => {
      const nodes = points.filter(({ datum }) => isBox(datum))
      const target = nodes.filter(({ datum }) => (datum as Box<unknown>).key === landing())
      return target.length > 0 ? target : sortedNodes(nodes)
    },
  }
}

/** The nodes in reading order: column by column, top to bottom. */
const sortedNodes = (nodes: readonly ChartPoint[]): ChartPoint[] =>
  nodes.toSorted((a, b) => {
    const [p, q] = [a.datum as Box<unknown>, b.datum as Box<unknown>]
    return p.layer - q.layer || p.y0 - q.y0
  })

type Line = { text: string; size: number; weight: 400 | 500 | 600 | 700 }
const widthOf = (line: Line): number =>
  chartLabels.width(line.text, { size: line.size, weight: line.weight })

/** The words of a label on at most `MAX_LINES` lines of `room` px, broken at spaces; `undefined` when a word or the count does not fit. */
export function wrapLabel(
  label: string,
  room: number,
  size: number,
): readonly string[] | undefined {
  const lines: string[] = []
  let row = ''
  for (const word of label.split(' ')) {
    const next = row === '' ? word : `${row} ${word}`
    if (row === '' || widthOf({ text: next, size, weight: 500 }) <= room) {
      row = next
      continue
    }
    lines.push(row)
    row = word
  }
  lines.push(row)
  const fits = lines.every((l) => widthOf({ text: l, size, weight: 500 }) <= room)
  return fits && lines.length <= MAX_LINES ? lines : undefined
}

type Label = {
  key: string
  x: number
  y: number
  text: string
  size: number
  weight: number
  ink: string
}

/**
 * Each node's label to the right of its node: the name and size on up to three lines, an annotation line
 * where there is room, centred on the node and kept inside the plot. Largest nodes place first; a label
 * that meets a placed one in its column, or does not fit its room, is dropped.
 */
function placeLabels<N>(
  boxes: readonly Box<N>[],
  plot: { x: number; y: number; width: number; height: number },
  describe: (box: Box<N>) => { text: string; note: string | null; ink: string },
): Label[] {
  const left = new Map<number, number>()
  for (const b of boxes) left.set(b.layer, Math.min(left.get(b.layer) ?? Infinity, b.x0))
  const last = Math.max(...boxes.map((b) => b.layer))
  const taken = new Map<number, [number, number][]>()
  const labels: Label[] = []
  for (const box of boxes.toSorted((a, b) => b.value - a.value)) {
    const from = box.x1 + LABEL_GAP
    const edge =
      box.layer === last ? plot.x + plot.width : (left.get(box.layer + 1) ?? plot.x + plot.width)
    const { text: words, note, ink } = describe(box)
    const lines = wrapLabel(words, edge - from - LABEL_GAP, LABEL_SIZE)
    if (lines === undefined) continue
    const height = (n: number): number => n * (LABEL_SIZE + LEADING)
    const noted =
      note !== null && widthOf({ text: note, size: NOTE_SIZE, weight: 400 }) <= edge - from
    const spans = taken.get(box.layer) ?? []
    const place = (withNote: boolean): number | undefined => {
      const tall = height(lines.length) + (withNote ? NOTE_SIZE + LEADING : 0)
      const top = Math.min(
        Math.max((box.y0 + box.y1) / 2 - tall / 2, plot.y),
        plot.y + plot.height - tall,
      )
      if (top < plot.y || spans.some(([a, b]) => top < b && a < top + tall)) return undefined
      spans.push([top, top + tall])
      return top
    }
    const withNote = noted && place(true) !== undefined
    const top = withNote ? spans[spans.length - 1]?.[0] : place(false)
    if (top === undefined) continue
    taken.set(box.layer, spans)
    const step = LABEL_SIZE + LEADING
    for (const [i, line] of lines.entries())
      labels.push({
        key: `${box.key}:line${i}`,
        x: from,
        y: top + step * i + step / 2,
        text: line,
        size: LABEL_SIZE,
        weight: 500,
        ink,
      })
    if (withNote && note !== null)
      labels.push({
        key: `${box.key}:note`,
        x: from,
        y: top + step * lines.length + (NOTE_SIZE + LEADING) / 2,
        text: note,
        size: NOTE_SIZE,
        weight: 400,
        ink,
      })
  }
  return labels
}

/**
 * Flows between stages as ribbons whose width is their value: a total into a few stages into a few dozen
 * groups. Two arrays, `nodes` and `links`, with ids; the columns are the longest path from a start, in the
 * order of `nodes`. A node is one fill (a status token), never filled in parts; a flow takes the color
 * of its target at a quiet alpha. Pointing at a node, or arrowing to it, keeps the nodes and flows on its
 * paths drawn, upstream to the first column and downstream to the last, and dims the rest; pointing at a
 * flow focuses its target node. Hover rows are data. Every fact in a hover row must also be reachable in
 * a list or table beside the chart: a phone has no hover. The chart is one tab stop with arrow keys:
 * up and down step within a column, right follows the largest flow out of the node and left the largest
 * in, Home and End go to the first and last node of the column, Escape lets go. A label that does not
 * fit its room is dropped and the node keeps its tooltip. A flow of zero or a negative value draws nothing;
 * a cycle, a duplicate id or an unknown end is the engine's error.
 *
 * `nodeId`, `nodeName`, `source`, `target`, `value`, `color` and `annotate` need a stable identity (module
 * scope or memoized) to spare the work: a new function every render rebuilds the chart on each pass.
 *
 * @useWhen a total flows through stages into many groups and the sizes of the flows, not their order, are the answer
 * @neverWhen there are fewer than about five nodes (use a one-row stacked BarList), the graph has a cycle, or the exact values matter more than the pattern (use a table)
 * @instead BarList, Waterfall, DataTable
 */
export function Sankey<N extends object, L extends object>(props: SankeyProps<N, L>): ReactElement {
  const t = useMessages(charts)
  const {
    label,
    nodes,
    links,
    nodeId,
    nodeName,
    source,
    target,
    value,
    color,
    format: ownFormat,
    tooltip,
    annotate,
    height,
    phase,
    empty,
  } = props
  // The part reads the focus itself, so the page that holds the scope never renders for a hover.
  const focus = useFocusHandle(props.focus)
  // Without `focus` the chart keeps the focused node itself: it still dims and rings.
  const [own, setOwn] = useState<number | null>(null)
  // The id the next arrow key lands on: `navigation` offers the engine that one node, whatever it holds.
  const landing = useRef<string | null>(null)
  const landed = useCallback(() => landing.current, [])
  const numbers = useFormat()
  const exact = useCallback((v: number) => numbers.number(v, EXACT_DIGITS), [numbers])
  const format = ownFormat ?? exact
  const showTooltip = tooltip !== false
  const tooltipConfig = tooltip === false ? undefined : tooltip
  const nodeRows = tooltipConfig?.nodeRows
  const linkRows = tooltipConfig?.linkRows
  const valueLabel = tooltipConfig?.valueLabel ?? t('charts.value')
  const coarse = useCoarsePointer()
  const chartId = useId()

  const model = useMemo(
    () => sankeyModel({ nodes, links, nodeId, source, target, value }),
    [nodes, links, nodeId, source, target, value],
  )
  const focusedNode = focus === undefined ? null : focus.datum
  const focused =
    focus === undefined ? own : focusedNode === null ? null : nodes.indexOf(focusedNode)
  const active = focused !== null && focused >= 0 ? focused : null

  const definition = useMemo<CartesianDefinition>(() => {
    const paths = active === null ? undefined : sankeyPaths(model, active)
    const colorOf = (n: N): string => {
      const pair = typeof color === 'function' ? color(n) : color
      return pair === undefined ? CV.brand : cssColor(pair)
    }
    const positive = links.filter((l) => value(l) > 0 || !Number.isFinite(value(l)))
    // The engine builds its graph at once and throws on no positive flow, so none means no mark.
    const drawn = positive.length === 0 || nodes.length === 0 ? undefined : positive
    const lastColumn = model.columns.length - 1
    const lastNames = (model.columns[lastColumn] ?? []).map((i) => {
      const n = nodes[i] as N
      return widthOf({
        text: `${nodeName(n)} ${format(model.value[i] ?? 0)}`,
        size: LABEL_SIZE,
        weight: 500,
      })
    })
    const widest = Math.max(0, ...lastNames)
    const mark =
      drawn === undefined
        ? undefined
        : sankeyDiagram({
            id: MARK_ID,
            nodes,
            links: drawn,
            nodeKey: nodeId,
            source,
            target,
            value,
            align: 'left',
            nodeSort: null,
            linkSort: null,
            nodeWidth: NODE_WIDTH,
            nodePadding: NODE_PADDING,
            inset: ({ width }) => ({
              top: RING,
              bottom: RING,
              left: RING,
              right: Math.min(widest + LABEL_GAP * 2, width * LAST_SHARE),
            }),
            marks: ({ chart, nodes: placed, links: flows }) => {
              const boxes: Box<N>[] = placed.map((n) => {
                const middle = (n.y0 + n.y1) / 2
                const tall = Math.max(n.y1 - n.y0, MIN_NODE)
                return {
                  kind: 'node',
                  key: n.key,
                  data: n.data,
                  layer: n.layer,
                  value: n.value,
                  x0: n.x0,
                  x1: n.x1,
                  y0: middle - tall / 2,
                  y1: middle + tall / 2,
                }
              })
              const indexOf = new Map(nodes.map((n, i) => [n, i]))
              const nodeOn = (n: N): boolean =>
                paths === undefined || paths.nodes.has(indexOf.get(n) ?? -1)
              const labels = placeLabels(boxes, chart, (box) => {
                const n = box.data
                return {
                  text: `${nodeName(n)} ${format(box.value)}`,
                  note: annotate?.(n) ?? null,
                  ink: nodeOn(n) ? CV.ink : alpha(CV.ink, DIMMED_TEXT),
                }
              })
              const ring = boxes
                .filter((b) => active !== null && b.data === nodes[active])
                .map(({ key, x0, x1, y0, y1 }) => ({ key: `${key}:ring`, x0, x1, y0, y1 }))
              return [
                link(flows, {
                  id: 'flows',
                  x1: 'x1',
                  y1: 'y1',
                  x2: 'x2',
                  y2: 'y2',
                  key: 'key',
                  curve: horizontalBend,
                  lineCap: 'butt',
                  strokeWidth: (flow) => flow.width,
                  stroke: (flow) => {
                    const base = colorOf(flow.targetNode.data)
                    if (paths === undefined) return alpha(base, LINK_QUIET)
                    return paths.links.has(flow.data)
                      ? alpha(base, LINK_ON)
                      : alpha(base, LINK_QUIET * DIMMED)
                  },
                }),
                // The engine's rect takes one fill, so each node is a mark of its own, named by the node: a point
                // keeps its key when the paint changes, and the engine finds the focused one again after a rebuild.
                ...boxes.map((box) => {
                  const base = colorOf(box.data)
                  return rect([box], {
                    id: `node:${box.key}`,
                    x1: 'x0',
                    x2: 'x1',
                    y1: 'y0',
                    y2: 'y1',
                    key: 'key',
                    inset: 0,
                    fill: nodeOn(box.data) ? base : alpha(base, DIMMED),
                  })
                }),
                // Rows with no `kind`: the pointer's hit test and the key order read nodes and flows only.
                rect(ring, {
                  id: 'ring',
                  x1: 'x0',
                  x2: 'x1',
                  y1: 'y0',
                  y2: 'y1',
                  key: 'key',
                  inset: 0,
                  fill: 'none',
                  stroke: CV.ink,
                  strokeWidth: RING,
                }),
                text(labels, {
                  id: 'labels',
                  x: 'x',
                  y: 'y',
                  text: 'text',
                  key: 'key',
                  anchor: 'start',
                  fontSize: LABEL_SIZE,
                  fontWeight: 500,
                  fill: (l) => l.ink,
                }),
              ] as const
            },
          })
    const content = (points: readonly ChartPoint[]) => {
      const row = points[0]?.datum
      if (isBox(row)) {
        const n = row.data as N
        return {
          title: nodeName(n),
          rows: [
            { label: valueLabel, value: format(row.value), color: colorOf(n) },
            ...(nodeRows?.(n) ?? []),
          ].map(engineRow),
        }
      }
      if (!isRibbon(row)) return { rows: [] }
      const flow = row as Ribbon & {
        data: L
        value: number
        sourceNode: { data: N; value: number }
        targetNode: { data: N }
      }
      const from = flow.sourceNode.data
      return {
        title: t('charts.flowOf', nodeName(from), nodeName(flow.targetNode.data)),
        rows: [
          { label: valueLabel, value: format(flow.value), color: colorOf(flow.targetNode.data) },
          {
            label: t('charts.shareOfSource'),
            value: numbers.percent(flow.value / (flow.sourceNode.value || 1)),
          },
          ...(linkRows?.(flow.data) ?? []),
        ].map(engineRow),
      }
    }
    const tooltipOptions = showTooltip
      ? {
          use: engineTooltip,
          portal: cardPortal('card'),
          placement: ['top', 'bottom'] as const,
          content,
        }
      : (false as const)
    return {
      chart: (): StoredChartSpec => ({
        marks: mark ? [mark] : [],
        scales: { x: null, y: null },
        guides: false,
        // No axes, so no gutters: the label room is the diagram's own inset.
        margin: { top: 0, right: 0, left: 0, bottom: 0 },
        theme: CHART_THEME,
      }),
      tooltip: tooltipOptions,
      // oxlint-disable-next-line react/refs -- `landed` is read when the engine asks for its point order on a key, never while rendering
      focus: sankeyFocus(landed),
      // The ring is the node's own outline; the engine's dot would sit on the label.
      focusRing: false as const,
    }
  }, [
    nodes,
    links,
    model,
    active,
    color,
    nodeId,
    nodeName,
    source,
    target,
    value,
    format,
    numbers,
    annotate,
    showTooltip,
    nodeRows,
    linkRows,
    valueLabel,
    t,
    landed,
  ])

  // The engine reports its node again after every rebuild; only a move may take the focus.
  const reported = useRef<string | null>(null)
  const keyed = useRef(false)
  const onFocusDatum = useCallback(
    (point: unknown): void => {
      // A flow focuses the node it enters; a node, itself.
      const row = point as { kind?: string; data?: N; targetNode?: { data: N } } | null
      const raw = row === null ? undefined : row.kind === 'link' ? row.targetNode?.data : row.data
      const key = raw === undefined ? null : nodeId(raw)
      if (key === reported.current) return
      reported.current = key
      if (focus === undefined) setOwn(raw === undefined ? null : nodes.indexOf(raw))
      else engineFocusHandler(focus, () => keyed.current)?.(raw ?? null)
    },
    [focus, nodeId, nodes],
  )
  // The engine's keys step through its point order; these walk the graph. The part picks the node and the
  // engine moves to it, so its ring, its tooltip and its report all agree.
  const onKeyDownCapture = (event: KeyboardEvent<HTMLDivElement>): void => {
    keyed.current = true
    landing.current = null
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const next = sankeyStep(model, event.key, active)
    if (next === undefined) return
    if (next === null) {
      // With nothing focused Escape is not ours: it reaches the dialog or popover around the chart.
      if (active === null) return
      event.preventDefault()
      event.stopPropagation()
      // The engine lets go of its own point only when focus leaves the chart: say it did.
      event.target.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
      return
    }
    landing.current = model.ids[next] ?? null
  }

  const state = toChartState(phase, empty)
  const resolved = resolveChartState(state)
  const wrapStyle = height === 'fill' ? fillStyle : undefined
  return (
    <div data-basalt-chart="" style={wrapStyle}>
      {resolved === null ? (
        // The svg inside is the tab stop; this only hears its keys first.
        <div
          role="presentation"
          onKeyDownCapture={onKeyDownCapture}
          // Tab enters the chart with no key press inside it.
          onFocusCapture={() => (keyed.current = true)}
          onPointerMoveCapture={() => {
            keyed.current = false
          }}
          style={height === 'fill' ? fillStyle : undefined}
        >
          <ChartEngine
            definition={definition}
            ariaLabel={label}
            height={height}
            idPrefix={idPrefixOf(chartId)}
            coarse={coarse}
            onFocusDatum={onFocusDatum}
          />
          {focus?.live}
        </div>
      ) : (
        <ChartPlaceholder state={state} height={height} ghost="grid" />
      )}
    </div>
  )
}
