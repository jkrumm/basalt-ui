/**
 * `useChartFocus` — the focus-and-readout half of the geometry seam (`v3-expr-1-seam`). One focused
 * datum that three readers share: the marks dim the rest against it, a card fact reads it through
 * `readout` (the total again on leave), and one polite live region says it.
 *
 * The focus lives in a store (`core/focus-store`). `useFocusScope` creates it in the page without
 * subscribing the page, so a hover renders only what reads the focus: the card that calls
 * `useChartFocus(scope)` for its readout, and the chart host. Marks and rows are painted by the store.
 *
 * A host (`CartesianChart`, `Heatmap`) takes a scope or a handle as `focus` and owns the tab stop and
 * the live region. A page that draws its own marks, a list of `Meter`s included, spreads `focus.target`
 * on the container, `focus.item(i)` on each mark, and renders `focus.live` once. A list of a coarser grain beside it
 * (versions beside samples) spreads `focus.groupItem(name)` on each row and shares the one focus.
 */
import { useEffect, useEffectEvent } from 'react'
import type { CSSProperties, KeyboardEvent, ReactElement } from 'react'
import type { ChartFocus, ChartFocusOptions } from './contract'
import { scopeOf, storeOf } from '../core/focus-seam'
import { stepFocus } from '../core/focus-store'
import type { FocusSource } from '../core/focus-store'
import { NO_OPTIONS, useFocusScope, useScopeHandle } from '../core/focus-handle'
import { chartCursor } from './core/cursor'

export type {
  ChartFocus,
  ChartFocusClick,
  ChartFocusGroupItem,
  ChartFocusItem,
  ChartFocusOptions,
  ChartFocusTarget,
} from './contract'
export type { FocusScope, FocusSource } from '../core/focus-store'
export { stepFocus, stepGroup } from '../core/focus-store'
export { useFocusHandle, useFocusScope } from '../core/focus-handle'
import { mark } from '../core/messages/mark'
import { useText } from '../core/messages/use-text'

/** What an engine host spreads on the wrapper around the engine: the one tab stop and its keys. */
export type HostFocusProps = {
  tabIndex: 0
  role: 'group'
  'aria-roledescription': string
  'aria-label': string
  'data-chart-role': ''
  onKeyDown: (event: KeyboardEvent<Element>) => void
  onBlur: () => void
  'data-chart-focus': ''
}

/**
 * The wrapper props of an engine host with a `focus` (the engine's own keyboard is off: TanStack's
 * cursor-bound focus never reports a point back, and a host must step its own order). `step` maps
 * a key to the next item index (`null` clears, `undefined` is not ours); `onStep` sees each result
 * after the focus is set.
 */
export function hostFocusProps<D>(
  focus: ChartFocus<D>,
  names: { label: string; role: string },
  step: (key: string, index: number | null) => number | null | undefined = (key) => focus.step(key),
  onStep?: (index: number | null) => void,
): HostFocusProps {
  const go = (next: number | null): void => {
    focus.set(next)
    onStep?.(next)
  }
  return {
    tabIndex: 0,
    role: 'group',
    'aria-roledescription': names.role,
    'data-chart-role': '',
    'aria-label': names.label,
    onKeyDown: (event) => {
      const next = step(event.key, focus.index)
      if (next === undefined) return
      event.preventDefault()
      go(next)
    },
    onBlur: () => go(null),
    'data-chart-focus': '',
  }
}

/**
 * The focus wrapper takes the place a bare engine box has in the chart root: the root's height
 * (`100%`, shrunk by the legend row under it), so a `fill` box inside it still fills its card.
 */
const WRAP_STYLE: CSSProperties = { height: '100%', flex: '0 1 auto', minHeight: 0 }

/** An engine host's body: wrapped in the focus tab stop with its live region, or as it is. */
export function FocusWrap(props: {
  props: HostFocusProps | undefined
  live: ReactElement | undefined
  children: ReactElement
}): ReactElement {
  if (props.props === undefined) return props.children
  return (
    <div {...props.props} style={WRAP_STYLE}>
      {props.children}
      {props.live}
    </div>
  )
}

/**
 * The setter a chart host uses for what its own pointer reports. A row that set the focus on pointer
 * entry holds it against a chart's clear: the engine reports its pointer leave (or an empty cursor)
 * after the row's enter whenever the pointer crosses the chart on its way, and that clear must not
 * undo the row. A chart's focus of an item, the row's own leave and a key all still replace it.
 */
function chartSet<D>(focus: ChartFocus<D>): (next: number | null, byKey?: boolean) => void {
  return storeOf(focus).fromChart
}

const timeOf = (v: unknown): unknown => (v instanceof Date ? v.getTime() : v)

/** The item a cursor at (`x`, `y`) names: the one at that x, and by `y` the nearest of those sharing it.
 * `held` wins where the cursor names it too, so items at one place never steal each other's focus. */
function itemAt<D>(
  items: readonly D[],
  at: { x: unknown; y: unknown },
  read: { x: (d: D) => unknown; y: ((d: D) => number | null) | undefined },
  held: number | null,
): number {
  if (read.y === undefined) {
    const holds = held !== null && held < items.length && timeOf(read.x(items[held] as D)) === at.x
    return holds ? held : items.findIndex((d) => timeOf(read.x(d)) === at.x)
  }
  let best = -1
  let distance = Number.POSITIVE_INFINITY
  items.forEach((d, i) => {
    const y = read.y?.(d)
    if (timeOf(read.x(d)) !== at.x || y === null || y === undefined) return
    const next = Math.abs(y - (at.y as number))
    if (next < distance || (next === distance && i === held)) {
      best = i
      distance = next
    }
  })
  return best
}

/**
 * A cartesian host's focus rides the shared cursor of its group: the engine publishes the hovered
 * x there, and the host's own arrow keys publish the stepped item's x. Each cursor change maps back
 * to the item at that x; a cleared cursor clears the focus. A point chart passes `y` too, so two
 * points sharing an x stay apart, and `descending` for an axis that runs from high to low (the arrow
 * keys follow the picture). Returns the wrapper props, or `undefined` without a `focus`.
 */
export function useCursorFocus<D>(
  focus: ChartFocus<D> | undefined,
  options: {
    group: string | undefined
    x: (d: D) => unknown
    y?: ((d: D) => number | null) | undefined
    descending?: boolean | undefined
    label: string
    /** Enter on the focused item: the wrapper owns the keys, so the engine's own Enter is off. */
    select?: ((d: D) => void) | undefined
  },
): HostFocusProps | undefined {
  const { group, x, y, descending, label, select } = options
  const role = useText(mark)('mark.chartRole')
  const follow = useEffectEvent(() => {
    if (focus === undefined) return
    const set = chartSet(focus)
    const state = chartCursor(group).getState()
    if (state === null) return set(null)
    if (state.anchor !== 'value' || state.value.x === undefined) return
    const at = { x: timeOf(state.value.x), y: state.value.y }
    // The store's index, not the rendered one: a key sets the focus and publishes its x in one press.
    const held = storeOf(focus).read(focus.items).index
    const index = itemAt(focus.items, at, { x, y }, held)
    // Another chart of the group stepped by key: this focus's lists scroll to it, a pointer's does not.
    set(index >= 0 ? index : null, state.source === 'keyboard')
  })
  const active = focus !== undefined
  useEffect(() => (active ? chartCursor(group).subscribe(follow) : undefined), [active, group])
  if (focus === undefined) return undefined
  const publish = (index: number | null): void => {
    const d = index === null ? undefined : focus.items[index]
    const cursor = chartCursor(group)
    if (d === undefined) return cursor.setState(null)
    cursor.setState({
      anchor: 'value',
      value: {
        x: x(d) as Date | number | string,
        ...(y !== undefined && { y: y(d) ?? Number.NaN }),
      },
      source: 'keyboard',
      pinned: false,
    })
  }
  // From rest ArrowLeft enters at the oldest point, as the engine's own keyboard does for a chart
  // without a `focus` (a list or a heat grid, stepping by `focus.step`, still enters it at the last).
  const wrapper = hostFocusProps(
    focus,
    { label, role },
    (key, index) =>
      stepInX(
        focus,
        descending === true ? (d) => -(timeOf(x(d)) as number) : x,
        index === null && key === 'ArrowLeft' ? 'ArrowRight' : key,
        index,
        // A row with no y is no point on a point chart: the keys pass it.
        y === undefined ? undefined : (d) => y(d) !== null,
      ),
    publish,
  )
  if (select === undefined) return wrapper
  return {
    ...wrapper,
    onKeyDown: (event) => {
      if (event.key !== 'Enter') return wrapper.onKeyDown(event)
      // A control inside the chart keeps its own Enter.
      if (event.target !== event.currentTarget) return
      // A held run is no single datum; the store's index, as a key may not have rendered yet.
      const { index, indexes } = storeOf(focus).read(focus.items)
      const d = index === null || indexes.length > 1 ? undefined : focus.items[index]
      if (d === undefined) return
      event.preventDefault()
      select(d)
    },
  }
}

/**
 * The next index for a key, stepping in x order when every x is a number or a time: the data may
 * come in any order (a ranking, a descending list), the arrow keys walk the axis. A categorical
 * x keeps the data's own order, which is the axis order of a band.
 */
function stepInX<D>(
  focus: ChartFocus<D>,
  x: (d: D) => unknown,
  key: string,
  index: number | null,
  drawn?: (d: D) => boolean,
): number | null | undefined {
  const xs = focus.items.map((d) => timeOf(x(d)) as number)
  if (!/^(Arrow(Left|Right)|Home|End)$/.test(key) || xs.some((v) => typeof v !== 'number'))
    return focus.step(key)
  const order = xs
    .map((_, i) => i)
    .filter((i) => drawn?.(focus.items[i] as D) !== false)
    .sort((a, b) => xs[a]! - xs[b]!)
  const at = index === null ? -1 : order.indexOf(index)
  const next = stepFocus(key, at < 0 ? null : at, order.length)
  return typeof next === 'number' ? order[next] : next
}

/**
 * The handler an engine host passes `ChartEngine` as `onFocusDatum`: the engine's focused point
 * (pointer or its own arrow keys) back to an index of `focus.items`. An engine datum is the item
 * itself or a wrapper holding it as `datum` (a cartesian row, a heat-grid cell); one that names no
 * item clears the focus.
 */
export function engineFocusHandler<D>(
  focus: ChartFocus<D> | undefined,
  byKey?: () => boolean,
): ((datum: unknown) => void) | undefined {
  if (focus === undefined) return undefined
  return (datum) => {
    const report = chartSet(focus)
    const set = (next: number | null): void => report(next, byKey?.() === true)
    if (datum === null || datum === undefined) return set(null)
    const direct = focus.items.indexOf(datum as D)
    if (direct >= 0) return set(direct)
    const inner =
      typeof datum === 'object' && 'datum' in datum
        ? (datum as { datum: unknown }).datum
        : undefined
    const index = inner === undefined ? -1 : focus.items.indexOf(inner as D)
    set(index >= 0 ? index : null)
  }
}

/**
 * The focus handle: one focused datum the marks dim the rest against, a readout a card fact binds to,
 * and one polite live region. Two forms:
 *
 * - `useChartFocus(items, options)` creates the scope and subscribes this component: the page that
 *   calls it renders on every hover, with everything it draws. Right for a page of cards; a page with a
 *   long table creates the scope with `useFocusScope` instead.
 * - `useChartFocus(scope)` subscribes this component to a scope the page created: the card that reads
 *   the readout renders on a hover, the page does not.
 *
 * ```tsx
 * const focus = useChartFocus(rows, { announce: (d) => `${d.stage}: ${duration(d.ms)}` })
 * <ChartCard title="Pace" footer={[{ label: 'Behind best', value: focus.readout(total, (d) => d.behind) }]}
 *   chart={<CartesianChart … focus={focus} />} />
 * ```
 *
 * `items` is `undefined` until the query settles: `useChartFocus(query.data, …)` is the one loading shape, so
 * no fallback array stands in for data that is not there (a `phase` on the card says it is loading).
 * With no items nothing is focused and a held index reads as none. With `options.pinBy` (the record's
 * id) a click on a marked record pins it (`focus.pinned`, `focus.pin`) until the next click or Escape.
 *
 * A mark spreading `focus.item(i)` is dimmed by the kit while another is focused, at the opacity
 * the kit's own marks use; a page sets no opacity of its own. With `group`, PageUp and PageDown step
 * by group, and a list of groups beside the marks spreads `focus.groupItem(name)` on each row to
 * share the focus both ways. A list of the same grain spreads `focus.item(i)` instead. A list whose
 * rows are the chart's series (one row per line) spreads `focus.seriesItem(key)`: pointing at a row
 * emphasises its series across every x as the legend does, and the legend marks the row. A list whose
 * rows stand for several items each (a window of hours, the probe of a finding) calls
 * `focus.hold(indexes)`, as `DataTable focus={{ focus, holds }}` does: every held item is focused, a cartesian
 * host draws the run as one x band, and `focus.span` reads them. Leaving a row
 * keeps its group focused, so crossing the gap to the next row or to the chart never flickers; leaving
 * the chart's container or a blur clears it.
 *
 * While a record is pinned (a mark, a table row, a list row or a `Schedule` event was clicked) no
 * pointer or key moves the focus; a second click on it lets go, and an open dialog, menu or peek
 * takes Escape first.
 *
 * @useWhen a chart, a heat grid, a meter or hand-drawn marks should dim the rest around one datum and drive a readout
 * @neverWhen only a tooltip is wanted (the hosts draw one already)
 * @instead useFocusScope, Lines
 */
export function useChartFocus<D>(
  settled: readonly D[] | undefined,
  options: ChartFocusOptions<D>,
): ChartFocus<D>
export function useChartFocus<D>(scope: FocusSource<D>): ChartFocus<D>
export function useChartFocus<D>(
  first: FocusSource<D> | readonly D[] | undefined,
  options?: ChartFocusOptions<D>,
): ChartFocus<D> {
  const given = first !== undefined && !Array.isArray(first) ? (first as FocusSource<D>) : undefined
  const own = useFocusScope(
    given === undefined ? (first as readonly D[] | undefined) : undefined,
    options ?? (NO_OPTIONS as ChartFocusOptions<D>),
  )
  return useScopeHandle(given === undefined ? own : scopeOf(given))
}
