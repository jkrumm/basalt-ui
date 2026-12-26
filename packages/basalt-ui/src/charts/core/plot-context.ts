/**
 * The one place a `PlotContext` is built and the plot-size feedback loop
 * around it. The engine lays a plot out AFTER `marks` runs, so `plotWidth`/`plotHeight` cannot be
 * known when `marks(plot)` is called: the first pass reports the frame, the host reads the laid-out
 * plot of every pane off the engine's `onRender` scene ({@link plotSizesOf}, no DOM is read) and hands
 * it back, and a definition that READ the size is recompiled with it. `compileCartesian` and every
 * composed kind (`panelDefinition`) build their context here, so all of them report the plot area the
 * same way.
 */
import type { ChartScene, SceneNode } from '@tanstack/charts/types/core'
import { measureChartText } from '../text-measure'
import type { ChartX, PlotContext } from '../types'

/** A plot area in px. */
export type PlotSize = { width: number; height: number }

/** The laid-out plot area of every pane, by pane id. A single chart is one pane, {@link MAIN_PANE}. */
export type PlotSizes = Readonly<Record<string, PlotSize>>

export const MAIN_PANE = 'main'

/** Two measurements closer than this are the same plot: layout jitter must not trigger a recompile. */
export const PLOT_EPSILON_PX = 0.01

export const samePlot = (a: PlotSize, b: PlotSize): boolean =>
  Math.abs(a.width - b.width) < PLOT_EPSILON_PX && Math.abs(a.height - b.height) < PLOT_EPSILON_PX

export function samePlots(a: PlotSizes | null, b: PlotSizes): boolean {
  if (a === null) return false
  const keys = Object.keys(b)
  return (
    keys.length === Object.keys(a).length &&
    keys.every((k) => {
      const prev = a[k]
      const next = b[k]
      return prev !== undefined && next !== undefined && samePlot(prev, next)
    })
  )
}

/** A single chart's x axis as drawn: where its plot starts in the frame and each tick label's span from there, px. */
export type DrawnXAxis = { left: number; labels: readonly (readonly [from: number, to: number])[] }

/** The x tick labels the engine kept after thinning, off the rendered scene (no DOM is read). */
export function drawnXAxisOf(scene: Pick<ChartScene, 'chart' | 'nodes'>): DrawnXAxis {
  const { x: left, y, height } = scene.chart
  const labels: [number, number][] = []
  const walk = (nodes: readonly SceneNode[], shift: number): void => {
    for (const node of nodes) {
      if (node.kind === 'group') walk(node.children, shift + (node.translateX ?? 0))
      // The tick labels under the plot: a y tick label never stands below the plot's floor.
      else if (
        node.kind === 'label' &&
        node.text !== '' &&
        String(node.key).includes('-tick-label:')
      ) {
        if (node.y <= y + height) continue
        const box = labelBox(node)
        const from = shift + node.x + box.x - left
        labels.push([from, from + box.width])
      }
    }
  }
  walk(
    find(scene.nodes, (g) => g.className === AXES),
    0,
  )
  return { left, labels }
}

/** Per definition: did any `marks` read the plot size, and who to tell when that read comes late. */
type PlotReads = {
  read: boolean
  onLateRead: (() => void) | undefined
  measured: PlotSizes | null
  xAxis?: DrawnXAxis
}
const READS = new WeakMap<object, PlotReads>()
const readsOf = (definition: object): PlotReads => {
  const found = READS.get(definition)
  if (found) return found
  const created: PlotReads = { read: false, onLateRead: undefined, measured: null }
  READS.set(definition, created)
  return created
}

/** Whether `marks` read `plotWidth`/`plotHeight` while building this definition: only such a chart
 * recompiles on the measured plot. A read is registered when the getter runs, so a branch-only read,
 * a destructure and a lazy channel accessor all count. */
export const readsPlot = (definition: object): boolean => READS.get(definition)?.read === true

/** The host's hook for a read that happens AFTER it measured (an accessor the engine calls later):
 * it fires once, on the first read, so the host can report what it already measured. */
export function watchPlotReads(definition: object, onLateRead: (() => void) | undefined): void {
  readsOf(definition).onLateRead = onLateRead
}

/** The host records what it measured for a definition, so a late read can be answered at once. */
export const recordPlots = (definition: object, sizes: PlotSizes, xAxis?: DrawnXAxis): void => {
  const reads = readsOf(definition)
  reads.measured = sizes
  if (xAxis !== undefined) reads.xAxis = xAxis
}
export const drawnXAxis = (definition: object): DrawnXAxis | undefined =>
  READS.get(definition)?.xAxis
export const measuredPlots = (definition: object): PlotSizes | null =>
  READS.get(definition)?.measured ?? null

/** What a pane's `PlotContext` reads its plot size through: the measurement and the read hook. */
export type PlotAccess = { size: () => PlotSize | null; read: () => void }

export function plotAccess(
  definition: object,
  sizes: PlotSizes | null | undefined,
  pane: string,
): PlotAccess {
  return {
    size: () => sizes?.[pane] ?? null,
    read: () => {
      const reads = readsOf(definition)
      if (reads.read) return
      reads.read = true
      reads.onLateRead?.()
    },
  }
}

/** `focused` is optional here: a composed kind with no `focus` leaves it out and reads `null`. */
export type PlotBase<T, X extends ChartX> = Omit<
  PlotContext<T, X>,
  'plotWidth' | 'plotHeight' | 'focused'
> & { focused?: T | null }

/** A `PlotContext`: `base` plus `plotWidth`/`plotHeight` as read-registering getters, the frame
 * (`base.width`/`height`) until the pane has been measured. */
export function plotContext<T, X extends ChartX>(
  base: PlotBase<T, X>,
  access: PlotAccess,
): PlotContext<T, X> {
  const measured = (side: keyof PlotSize): number => {
    access.read()
    return access.size()?.[side] ?? (side === 'width' ? base.width : base.height)
  }
  return Object.defineProperties(
    { ...base, focused: base.focused ?? null },
    {
      plotWidth: { enumerable: true, get: () => measured('width') },
      plotHeight: { enumerable: true, get: () => measured('height') },
    },
  ) as PlotContext<T, X>
}

type Group = Extract<SceneNode, { kind: 'group' }>

const VIEW = 'ts-chart__view'
const isGroup = (node: SceneNode): node is Group => node.kind === 'group'

function find(nodes: readonly SceneNode[], hit: (g: Group) => boolean, out: Group[] = []): Group[] {
  for (const node of nodes) {
    if (!isGroup(node)) continue
    if (hit(node)) out.push(node)
    else find(node.children, hit, out)
  }
  return out
}

/**
 * The laid-out plot of each pane. A single chart is the scene's own `chart` bounds. A composed
 * chart lays its panes out as `ts-chart__view` groups keyed `<owner>:<pane>:view`; each pane's
 * plot is its `<owner>:<pane>:marks` group's clip, which the rung's `clip: true` makes the plot.
 */
export function plotSizesOf(scene: Pick<ChartScene, 'chart' | 'nodes'>): PlotSizes {
  const views = find(scene.nodes, (g) => g.className === VIEW)
  if (views.length === 0) return { [MAIN_PANE]: size(scene.chart.width, scene.chart.height) }
  const sizes: Record<string, PlotSize> = {}
  for (const view of views) {
    const base = view.key.replace(/view$/, '')
    const pane = base.split(':').at(-2)
    const [marks] = find(view.children, (g) => g.key === `${base}marks` && g.clip !== undefined)
    if (!pane || !marks?.clip) continue
    sizes[pane] = size(marks.clip.width, marks.clip.height)
  }
  return sizes
}

const size = (width: number, height: number): PlotSize => ({ width, height })

/** The engine's room outside its outermost tick label (`scene.js` `automaticGuideInset`), px. */
const GUIDE_INSET = 4
const AXES = 'ts-chart__axes'

/** A label's box from its own x, as the engine measures it. */
const labelBox = (node: Extract<SceneNode, { kind: 'label' }>): { x: number; width: number } =>
  measureChartText(node.text, {
    fontSize: node.fontSize ?? 16,
    fontWeight: node.fontWeight,
    anchor: node.anchor ?? 'start',
    fontScale: 1,
    letterSpacing: 0,
    direction: 'inherit',
  } as Parameters<typeof measureChartText>[1])

/** The leftmost edge of any label under `nodes`, in the scene's px; `Infinity` with none. */
function labelsLeft(nodes: readonly SceneNode[], shift: number): number {
  let left = Number.POSITIVE_INFINITY
  for (const node of nodes) {
    if (node.kind === 'group')
      left = Math.min(left, labelsLeft(node.children, shift + (node.translateX ?? 0)))
    else if (node.kind === 'label' && node.text !== '') {
      left = Math.min(left, shift + node.x + labelBox(node).x)
    }
  }
  return left
}

/**
 * The left margin the first plot would take from its own axis labels (ticks and titles), px, whatever margin is locked: the
 * room from the leftmost label to the plot's edge, as the engine measures it. A pane that locked a
 * shared gutter still reports what its labels need now, so the shared one follows them both ways.
 * `undefined` before the engine has laid the plot out.
 */
export function naturalLeftOf(scene: Pick<ChartScene, 'nodes'>): number | undefined {
  const [marks] = find(scene.nodes, (g) => g.key.endsWith('marks') && g.clip !== undefined)
  if (marks?.clip === undefined) return undefined
  return Math.max(
    GUIDE_INSET,
    marks.clip.x -
      labelsLeft(
        find(scene.nodes, (g) => g.className === AXES),
        0,
      ) +
      GUIDE_INSET,
  )
}
