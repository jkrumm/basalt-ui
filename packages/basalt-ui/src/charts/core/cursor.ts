/**
 * The shared cursor (`docs/v3/concepts/charts-cards-kanban.md`). One TanStack `createChartCursor()` per group in a
 * module map — no provider. Every chart joins `'default'` unless it names a `cursorGroup`.
 *
 * CLIENT-ONLY BY CONSTRUCTION. The map is module state, so on a server it would be shared by every
 * concurrent request. Without `window`, `chartCursor()` is the inert controller (null state, no-op
 * set/subscribe) and no entry is created. The engine never reads a binding during SSR anyway:
 * `prerender()` renders the scene, and the binding is consumed by `mountChartRenderer` from a layout
 * effect. Bindings resolve their controller per call, never at compile time.
 *
 * TEARDOWN. A group's entry is refcounted by its live `subscribe` registrations; the last
 * unsubscribe drops it one microtask later (a host re-binding unsubscribes before it resubscribes,
 * and must not lose the group's state in between). Only `subscribe` creates an entry: `getState` on
 * a missing group returns `null` and `setState` on one is a no-op.
 */
import { createChartCursor, cursorHost } from '@tanstack/charts/cursor'
import type { ChartCursorController } from '@tanstack/charts/cursor'
import { tooltip } from '@tanstack/charts/tooltip'
import type { ChartTooltipExtension } from '@tanstack/charts/tooltip'
import type { ChartCursorBinding, ChartValue } from '@tanstack/charts/types/core'
import type { ChartX, CursorResolution } from '../types'
import { speakTooltip } from './tooltip-said'

type CursorState = ReturnType<ChartCursorController['getState']>

type Entry = { controller: ChartCursorController; subscribers: number }

const groups = new Map<string, Entry>()
const facades = new Map<string, ChartCursorController>()

const INERT: ChartCursorController = {
  getState: () => null,
  setState: () => {},
  subscribe: () => () => {},
}

const isServer = (): boolean => typeof window === 'undefined'

/** Drops `key` a microtask after its entry idles: a host re-binding releases before it re-acquires. */
function sweepWhenIdle<E extends { subscribers: number }>(
  map: Map<string, E>,
  key: string,
  entry: E,
): void {
  queueMicrotask(() => {
    if (entry.subscribers === 0 && map.get(key) === entry) map.delete(key)
  })
}

/** Counts a live subscription; the returned release runs `unsubscribe` once, sweeping at zero. */
function retain<E extends { subscribers: number }>(
  map: Map<string, E>,
  key: string,
  entry: E,
  unsubscribe: () => void,
): () => void {
  entry.subscribers += 1
  let live = true
  return () => {
    if (!live) return
    live = false
    unsubscribe()
    entry.subscribers -= 1
    if (entry.subscribers === 0) sweepWhenIdle(map, key, entry)
  }
}

function ensure(group: string): Entry {
  let entry = groups.get(group)
  if (!entry) {
    entry = { controller: createChartCursor(), subscribers: 0 }
    groups.set(group, entry)
  }
  return entry
}

const facade = (group: string): ChartCursorController => ({
  getState: () => groups.get(group)?.controller.getState() ?? null,
  // No subscriber, no entry: a write to a group nothing listens to would only leak one.
  setState: (next) => groups.get(group)?.controller.setState(next),
  subscribe: (listener) => {
    const entry = ensure(group)
    return retain(groups, group, entry, entry.controller.subscribe(listener))
  },
})

/**
 * The cursor controller for a group (default `'default'`), for app-side sync: a map timeline that
 * follows the charts, or drives them. Read it with `useSyncExternalStore`.
 *
 * ```ts
 * const cursor = chartCursor()
 * const state = useSyncExternalStore(cursor.subscribe, cursor.getState, () => null)
 * ```
 *
 * The same object for the same group, so `useSyncExternalStore` never resubscribes per render. On
 * the server it is inert.
 *
 * @useWhen app code outside the charts follows or drives the shared cursor (a map timeline, a detail readout)
 * @neverWhen two charts only need to share a crosshair, which they already do by default (name a group with cursorGroup to isolate one)
 * @instead useChartFocus
 */
export function chartCursor(group = 'default'): ChartCursorController {
  if (isServer()) return INERT
  let controller = facades.get(group)
  if (!controller) {
    controller = facade(group)
    facades.set(group, controller)
  }
  return controller
}

/** Test seam: whether a group currently has an entry. */
export const hasCursorGroup = (group: string): boolean => groups.has(group)

/**
 * Which chart published a state, keyed by the state OBJECT: TanStack clears only the exact object a
 * host published, so a stamp must never change its identity. A programmatic state (an app timeline)
 * has no owner, so every chart treats it as foreign.
 */
type Owner = { chartId: string; xChip: boolean }
const owners = new WeakMap<object, Owner>()

function stamp(state: CursorState, owner: Owner): CursorState {
  if (state) owners.set(state, owner)
  return state
}

const ownerOf = (group: string | undefined): { state: CursorState; owner: Owner | undefined } => {
  const state = chartCursor(group).getState()
  return { state, owner: state === null ? undefined : owners.get(state) }
}

export function isForeign(group: string | undefined, chartId: string): boolean {
  const { state, owner } = ownerOf(group)
  return state !== null && owner?.chartId !== chartId
}

/**
 * Whether the stacked leader that published the cursor's state leaves its x chip to this chart: this chart
 * follows it and draws no chip of its own. A leader with no chip (an upper pane with no x tick labels) hands
 * the chip to the follower of its stack that labels the axis. A stack the leader is not in (another card) has
 * no leader to explain its panes, so it prints one chip of its own, on its lowest pane that draws one.
 */
export function followsChart(group: string | undefined, chartId: string): boolean {
  const { state, owner } = ownerOf(group)
  if (state === null || owner === undefined || owner.chartId === chartId) return false
  const boxes = chartBoxes(state)
  if (stackedWith(boxes, owner.chartId, chartId)) return owner.xChip
  return !printsForStack(boxes, group, chartId)
}

/** Charts this close one above the other (or closer), in one column, are one stack, px. */
export const STACK_GAP = 24

const sameColumn = (a: DOMRect, b: DOMRect): boolean =>
  Math.abs(a.left - b.left) < 1 && Math.abs(a.width - b.width) < 1

type Boxes = ReadonlyMap<string, DOMRect>
const boxesAt = new WeakMap<object, Boxes>()

/**
 * Every chart's box on the page, read once per published state: each follower asks per tick label, so a move
 * would otherwise measure the page a hundred times. A layout change under a resting pointer shows on the next move.
 * `null` without a page (a server render).
 */
function chartBoxes(state: object): Boxes | null {
  if (typeof document === 'undefined') return null
  const held = boxesAt.get(state)
  if (held !== undefined) return held
  const boxes = new Map<string, DOMRect>()
  for (const el of document.querySelectorAll('[data-chart-id]'))
    boxes.set(el.getAttribute('data-chart-id') ?? '', el.getBoundingClientRect())
  boxesAt.set(state, boxes)
  return boxes
}

/** The ids of the charts in one stack with `startId`: the same column, each within {@link STACK_GAP} of the next. */
function stackOf(boxes: Boxes, startId: string): Set<string> {
  const reached = new Set<string>([startId])
  const start = boxes.get(startId)
  const queue = start === undefined ? [] : [start]
  for (let from = queue.shift(); from !== undefined; from = queue.shift()) {
    for (const [id, box] of boxes) {
      if (reached.has(id) || !sameColumn(from, box)) continue
      const gap = Math.max(from.top, box.top) - Math.min(from.bottom, box.bottom)
      if (gap > STACK_GAP) continue
      reached.add(id)
      queue.push(box)
    }
  }
  return reached
}

/**
 * Whether two charts are panels of one stack: the same column, each within {@link STACK_GAP} of the
 * next, so a chain of panels counts and a chart in another card does not. A leader with no x chip hands
 * the chip to a labelled chart of its stack, never to one elsewhere on the page (a chart of another
 * card would draw a chip no pane of its own explains). Charts the page does not hold (a server render,
 * an unmounted one) count as stacked, which keeps the hand-over.
 */
function stackedWith(boxes: Boxes | null, ownerId: string, chartId: string): boolean {
  if (boxes === null || !boxes.has(ownerId) || !boxes.has(chartId)) return true
  return stackOf(boxes, ownerId).has(chartId)
}

/**
 * Whether this chart prints the x chip for its own stack while a chart outside it leads: the stack's lowest
 * chart that draws an x chip, so its panes show the hovered value once, not once per pane. A page that does
 * not hold the chart, or a stack with no chip to draw, leaves the chart to print.
 */
function printsForStack(boxes: Boxes | null, group: string | undefined, chartId: string): boolean {
  if (boxes === null || !boxes.has(chartId)) return true
  let lowest: string | undefined
  for (const id of stackOf(boxes, chartId)) {
    if (!views.get(`${group ?? 'default'}\u0000${id}`)?.config.xChip()) continue
    const bottom = boxes.get(id)?.bottom ?? 0
    const best = lowest === undefined ? undefined : boxes.get(lowest)?.bottom
    if (best === undefined || bottom > best || (bottom === best && id < (lowest as string)))
      lowest = id
  }
  return lowest === undefined || lowest === chartId
}

const valueX = (state: CursorState): ChartValue | undefined =>
  state?.anchor === 'value' ? state.value.x : undefined

/**
 * Snaps a foreign x value onto this chart's own x values; `null` = no snap (a string x). A value
 * outside the rendered x extent (`extent`; a caller with none gets the keys' own) resolves to
 * `undefined`: the chart claims no datum at an x it does not cover, so it draws neither crosshair
 * nor dots. The edges are inside. Only keys inside the extent are candidates, so a snap never lands
 * on a datum the chart does not render; with none inside, a snapping mode resolves to `undefined`.
 */
function snapper(
  keys: readonly ChartX[],
  mode: CursorResolution,
  extent?: readonly [number, number],
): ((x: ChartValue) => ChartValue | undefined) | null {
  const first = keys[0]
  if (typeof first === 'string') return null
  const ts = keys
    .map((k) => (k instanceof Date ? k.getTime() : (k as number)))
    .toSorted((a, b) => a - b)
  const [lo, hi] = extent ?? [ts[0], ts.at(-1)]
  if (lo === undefined || hi === undefined) return null
  const inside = ts.filter((k) => k >= lo && k <= hi)
  // No keys to read the x type from (an extent-only chart): either type is compared by its time.
  const isDate = first === undefined ? undefined : first instanceof Date
  return (x) => {
    // Charts whose x value types differ never sync (the 1.x `DomainKind` partition).
    if (isDate !== undefined && isDate !== x instanceof Date) return undefined
    if (!(x instanceof Date) && typeof x !== 'number') return undefined
    const t = x instanceof Date ? x.getTime() : x
    if (t < lo || t > hi) return undefined
    if (mode === 'exact') return x
    const last = inside.length - 1
    if (last < 0) return undefined
    let i = inside.findLastIndex((k) => k <= t)
    if (
      mode === 'nearest' &&
      i < last &&
      (i < 0 || (inside[i + 1] as number) - t < t - (inside[i] as number))
    )
      i += 1
    const snapped = inside[Math.max(i, 0)] as number
    if (snapped === t) return x
    return x instanceof Date ? new Date(snapped) : snapped
  }
}

type Snap = {
  snap: ReturnType<typeof snapper>
  memo: WeakMap<object, CursorState>
  /** Whether this chart draws an x chip while it leads (read when it publishes). */
  xChip: () => boolean
}
type View = { controller: ChartCursorController; config: Snap; subscribers: number }

/** One stable view per mounted chart: TanStack compares the binding's controller by reference and
 * re-creates the cursor session when it changes, so a fresh object per compile would reset it on
 * every re-render. Recompiling only swaps the view's snapping config. */
const views = new Map<string, View>()

function makeView(
  group: string | undefined,
  chartId: string,
  config: () => Snap,
  track: (unsubscribe: () => void) => () => void = (unsubscribe) => unsubscribe,
): ChartCursorController {
  // Resolved per call, never at build time: a definition compiled during SSR holds no controller.
  const shared = (): ChartCursorController => chartCursor(group)
  const owner = (): Owner => ({ chartId, xChip: config().xChip() })
  return {
    subscribe: (listener) => track(shared().subscribe(listener)),
    setState: (next) =>
      shared().setState(
        typeof next === 'function' ? (prev) => stamp(next(prev), owner()) : stamp(next, owner()),
      ),
    getState: () => {
      const state = shared().getState()
      const x = valueX(state)
      const { snap, memo } = config()
      if (!state || !snap || x === undefined) return state
      const hit = memo.get(state)
      if (hit !== undefined) return hit
      const snapped = snap(x)
      const next = snapped === x ? state : snappedState(state, snapped)
      memo.set(state, next)
      return next
    },
  }
}

/** A foreign value of another x type never shows (`undefined`); otherwise a copy at the snap. */
function snappedState(state: NonNullable<CursorState>, x: ChartValue | undefined): CursorState {
  if (x === undefined) return null
  return { ...state, value: { ...state.value, x } }
}

export type CursorViewOptions = {
  group: string | undefined
  chartId: string
  keys: readonly ChartX[]
  mode: CursorResolution
  /** The x extent the chart renders (`xDomain`, else the data's); default: the keys' own. */
  extent?: readonly [number, number] | undefined
  /** Whether the chart draws an x chip while it leads, read when it publishes; default yes. */
  xChip?: (() => boolean) | undefined
}

/**
 * Each chart's view of its group's controller. Two jobs:
 *  - stamp what this chart publishes with its id (ownership, above);
 *  - snap a foreign value onto THIS chart's x values. TanStack matches a shared value exactly, so a
 *    weekly chart following a daily one would paint an unsnapped rule. State identity is preserved:
 *    the same object when no snap is needed, one memoized copy otherwise.
 *
 * The view object itself is stable per `group` + `chartId` on the client (see `views`); its entry
 * is dropped a microtask after its last subscription ends, or after its creation if nothing
 * subscribed by then.
 */
export function chartCursorView(opts: CursorViewOptions): ChartCursorController {
  const { group, chartId } = opts
  const config: Snap = {
    snap: snapper(opts.keys, opts.mode, opts.extent),
    memo: new WeakMap(),
    xChip: opts.xChip ?? (() => true),
  }
  if (isServer()) return makeView(group, chartId, () => config)
  const id = `${group ?? 'default'}\u0000${chartId}`
  const existing = views.get(id)
  if (existing) {
    existing.config = config
    return existing.controller
  }
  const view: View = { controller: INERT, config, subscribers: 0 }
  view.controller = makeView(
    group,
    chartId,
    () => view.config,
    (unsubscribe) => retain(views, id, view, unsubscribe),
  )
  views.set(id, view)
  // Swept unless subscribed by then — a chart rendering a `state` placeholder compiles a view it
  // never mounts, and must not leave a permanent entry.
  sweepWhenIdle(views, id, view)
  return view.controller
}

/**
 * The extra key a chart puts on its tooltip options to name itself to {@link quietWhileFollowing}.
 * Absent, the tooltip paints for followers too.
 */
export type TooltipFollowerOptions = {
  readonly follower?: { readonly group: string | undefined; readonly chartId: string } | undefined
}

const isFollowerOptions = (options: unknown): options is TooltipFollowerOptions => {
  if (typeof options !== 'object' || options === null || !('follower' in options)) return false
  const { follower } = options
  return (
    follower === undefined ||
    (typeof follower === 'object' &&
      follower !== null &&
      'group' in follower &&
      'chartId' in follower &&
      typeof follower.chartId === 'string')
  )
}

/**
 * The tooltip options a chart spreads next to `use: quietWhileFollowing`: its identity, unless the
 * chart opted into following tooltips (`tooltip.onFollow`). The one place `onFollow` is read for
 * this, shared by `compileCartesian` and the panel rung.
 */
export function followerOptions(
  tooltip: { onFollow?: boolean | undefined } | false | null | undefined,
  group: string | undefined,
  chartId: string,
): TooltipFollowerOptions {
  const onFollow = typeof tooltip === 'object' && tooltip !== null && tooltip.onFollow === true
  return onFollow ? {} : ({ follower: { group, chartId } } satisfies TooltipFollowerOptions)
}

/** The engine host's hover readout element. */
export const TOOLTIP_READOUT = '.ts-chart-tooltip'

/**
 * The engine host stamps `role="status"` on its readout on every paint; a hover readout is a
 * tooltip, and {@link speakTooltip} says its reading for it. The host hands
 * out no element: the readout is in the chart's container, except in the portal's fallback, which
 * parks it on `<body>` — only then is the owner document searched (and every chart's readout
 * stamped, which is right for each). Idempotent; a pinned custom body's `role="dialog"` is left
 * alone.
 */
function stampTooltipRole(container: Element): void {
  const own = container.querySelectorAll(TOOLTIP_READOUT)
  const readouts = own.length > 0 ? own : container.ownerDocument.querySelectorAll(TOOLTIP_READOUT)
  for (const el of readouts)
    if (el.getAttribute('role') === 'status') el.setAttribute('role', 'tooltip')
}

/**
 * Decorates a tooltip host so every `paint` is followed by {@link stampTooltipRole} and its reading is
 * spoken as one sentence ({@link speakTooltip}). The one
 * stamping seam: `quietWhileFollowing` is built on it, and so is any chart that wires the engine host
 * directly (Donut, Heatmap).
 */
export function withTooltipRole(extension: ChartTooltipExtension): ChartTooltipExtension {
  return {
    ...extension,
    create: (context) => {
      const host = extension.create(context)
      const stamp = (): void => stampTooltipRole(context.container)
      const silence = speakTooltip(context.container, TOOLTIP_READOUT, stamp)
      return {
        ...host,
        paint: (paint) => {
          host.paint(paint)
          stamp()
        },
        destroy: () => {
          silence()
          host.destroy()
        },
      }
    },
  }
}

/**
 * The engine's tooltip host with its readout stamped, built once: a chart passes this as
 * `tooltip.use`, so the extension keeps one identity across memo rebuilds.
 */
export const engineTooltip = withTooltipRole(tooltip)

/**
 * The engine's DOM tooltip host, silent while this chart FOLLOWS another's cursor. A follower
 * resolves the leader's focus group (so the engine draws the same dots at the shared x); the host
 * would then paint a tooltip and fill its live region. Whenever `isForeign` holds,
 * this wrapper calls the host's `hide()` instead of `paint()`: a follower that has never led never
 * creates the element, and one that has led keeps it in the DOM, hidden. Otherwise (leader, no
 * `follower` option, or after the leader clears) it defers to the host.
 *
 * The chart's identity arrives only through `update` (the engine calls it before every `paint`);
 * a `paint` before the first `update` has nothing to tell it who is leading, so it hides.
 *
 * It wraps `create`/`update`/`paint` of the engine's tooltip host, whose lifecycle is undocumented:
 * re-check this wrapper, the live region included, on every `@tanstack/charts` upgrade.
 */
export const quietWhileFollowing: ChartTooltipExtension = {
  ...engineTooltip,
  create: (context) => {
    const host = engineTooltip.create(context)
    let configured = false
    let follower: TooltipFollowerOptions['follower']
    return {
      ...host,
      update: (options) => {
        configured = true
        follower = isFollowerOptions(options) ? options.follower : undefined
        host.update(options)
      },
      paint: (paint) => {
        if (!configured || (follower && isForeign(follower.group, follower.chartId))) host.hide()
        else host.paint(paint)
      },
    }
  },
}

export function cursorBinding(
  opts: CursorViewOptions & {
    /** Activation pins and unpins the cursor — on for a coarse pointer (§ 9.6: tap to pin). */
    pin: boolean
    /** `'xy'` names one point of a chart where points share an x (`Scatter`). Default `'x'`. */
    match?: 'x' | 'xy'
  },
): ChartCursorBinding {
  return {
    use: cursorHost,
    controller: chartCursorView(opts),
    mode: 'focus',
    match: opts.match ?? 'x',
    pin: opts.pin,
  }
}

/** Test seam: whether a chart's view entry exists. */
export const hasCursorView = (group: string | undefined, chartId: string): boolean =>
  views.has(`${group ?? 'default'}\u0000${chartId}`)
