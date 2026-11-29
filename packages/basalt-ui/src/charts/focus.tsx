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
import {
  createElement,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'
import type { CSSProperties, KeyboardEvent, ReactElement } from 'react'
import type {
  ChartFocus,
  ChartFocusGroupItem,
  ChartFocusOptions,
  ChartFocusTarget,
} from './contract'
import {
  FOCUS_STORE,
  NO_STORE,
  createFocusStore,
  markProps,
  scopeOf,
  stepFocus,
  storeOf,
  targetProps,
} from '../core/focus-store'
import type {
  FocusScope,
  FocusSource,
  FocusState,
  FocusStore,
  StoreOptions,
} from '../core/focus-store'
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

/** What an engine host spreads on the wrapper around the engine: the one tab stop and its keys. */
export type HostFocusProps = {
  tabIndex: 0
  role: 'group'
  'aria-roledescription': string
  'aria-label': string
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
  label: string,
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
    'aria-roledescription': 'chart',
    'aria-label': label,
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
function chartSet<D>(focus: ChartFocus<D>): (next: number | null) => void {
  return storeOf(focus).fromChart
}

const timeOf = (v: unknown): unknown => (v instanceof Date ? v.getTime() : v)

/**
 * A cartesian host's focus rides the shared cursor of its group: the engine publishes the hovered
 * x there, and the host's own arrow keys publish the stepped item's x. Each cursor change maps back
 * to the item at that x; a cleared cursor clears the focus. Returns the wrapper props, or
 * `undefined` without a `focus`.
 */
export function useCursorFocus<D>(
  focus: ChartFocus<D> | undefined,
  options: { group: string | undefined; x: (d: D) => unknown; label: string },
): HostFocusProps | undefined {
  const { group, x, label } = options
  const follow = useEffectEvent(() => {
    if (focus === undefined) return
    const set = chartSet(focus)
    const state = chartCursor(group).getState()
    if (state === null) return set(null)
    if (state.anchor !== 'value' || state.value.x === undefined) return
    const at = timeOf(state.value.x)
    const index = focus.items.findIndex((d) => timeOf(x(d)) === at)
    set(index >= 0 ? index : null)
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
      value: { x: x(d) as Date | number | string },
      source: 'keyboard',
      pinned: false,
    })
  }
  return hostFocusProps(focus, label, (key, index) => stepInX(focus, x, key, index), publish)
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
): number | null | undefined {
  const xs = focus.items.map((d) => timeOf(x(d)) as number)
  if (!/^(Arrow(Left|Right)|Home|End)$/.test(key) || xs.some((v) => typeof v !== 'number'))
    return focus.step(key)
  const order = xs.map((_, i) => i).sort((a, b) => xs[a]! - xs[b]!)
  const next = stepFocus(key, index === null ? null : order.indexOf(index), xs.length)
  return typeof next === 'number' ? order[next] : next
}

const noRef = (): void => undefined

/** Visually hidden, still read: the live region speaks without taking room. */
const HIDDEN: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
}

function claim(store: FocusStore, id: string): () => void {
  const { claims } = store
  claims.ids = [...claims.ids, id]
  for (const notify of claims.listeners) notify()
  return () => {
    claims.ids = claims.ids.filter((other) => other !== id)
    for (const notify of claims.listeners) notify()
  }
}

/** What the live region says for the store's state: the datum, a held run, or the group it entered. */
const said = new WeakMap<
  FocusStore,
  { state: FocusState; items: readonly unknown[]; text: string }
>()

function liveText(store: FocusStore): string {
  const state = store.getState()
  const items = store.items()
  const last = said.get(store)
  if (last !== undefined && last.state === state && last.items === items) return last.text
  const { announce, announceSpan, group } = store.options() as ChartFocusOptions<unknown>
  const { index, pinned, indexes, entered } = store.read()
  const span = indexes.map((i) => items[i])
  const datum = index === null ? null : items[index]
  const text =
    index === null
      ? ''
      : span.length > 1
        ? (announceSpan?.(span) ?? `${announce(datum)} to ${announce(span.at(-1))}`)
        : announce(datum)
  // Entering a group at a later item names the group by its first item's announcement, never by its
  // key (a key is an id as often as a name); entering at the first item says only that datum.
  const lead =
    pinned === null && entered && index !== null && group !== undefined
      ? items.findIndex((d) => group(d) === group(items[index]))
      : -1
  const name = lead < 0 || lead === index ? undefined : announce(items[lead])
  const out = name === undefined ? text : `${name}: ${text}`
  said.set(store, { state, items, text: out })
  return out
}

/**
 * The polite live region of a focus. It reads the store itself, so whoever renders it never renders
 * for a hover; two charts on one focus each render one, and only the first mounted speaks.
 */
function FocusLive(props: { store: FocusStore }): ReactElement | null {
  const { store } = props
  const id = useId()
  useLayoutEffect(() => claim(store, id), [store, id])
  const speaker = useSyncExternalStore(
    (notify) => {
      store.claims.listeners.add(notify)
      return () => store.claims.listeners.delete(notify)
    },
    () => store.claims.ids[0],
    () => undefined,
  )
  const text = useSyncExternalStore(
    store.subscribe,
    () => liveText(store),
    () => '',
  )
  if (speaker !== undefined && speaker !== id) return null
  return (
    <output aria-live="polite" aria-atomic="true" style={HIDDEN} data-chart-focus-live="">
      {text}
    </output>
  )
}

const lives = new WeakMap<FocusStore, ReactElement>()

/** One live region element per store: its props never change, so a re-render reuses it. */
function liveOf(store: FocusStore): ReactElement {
  const known = lives.get(store)
  if (known !== undefined) return known
  const made = createElement(FocusLive, { store })
  lives.set(store, made)
  return made
}

/**
 * The handler an engine host passes `ChartEngine` as `onFocusDatum`: the engine's focused point
 * (pointer or its own arrow keys) back to an index of `focus.items`. An engine datum is the item
 * itself or a wrapper holding it as `datum` (a cartesian row, a heat-grid cell); one that names no
 * item clears the focus.
 */
export function engineFocusHandler<D>(
  focus: ChartFocus<D> | undefined,
): ((datum: unknown) => void) | undefined {
  if (focus === undefined) return undefined
  return (datum) => {
    const set = chartSet(focus)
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

/** The items of a focus whose data has not arrived: one array, so the scope keeps its identity while it waits. */
const NO_ITEMS: readonly never[] = []
const NO_OPTIONS: ChartFocusOptions<unknown> = { announce: () => '' }

/** The state a handle was built from, so a part handed a fresh handle keeps it. */
const BUILT_FROM = Symbol('basalt.focusState')
type Built = { readonly [BUILT_FROM]?: FocusState }

/** The handle over `scope` at `state`: values read over the scope's items, methods on the store. */
function handleOf<D>(scope: FocusScope<D>, state: FocusState): ChartFocus<D> {
  const store = scope[FOCUS_STORE]
  const { items } = scope
  const { index, pinned, indexes } = store.read(items)
  const datum = index === null ? null : (items[index] as D)
  const span = indexes.map((i) => items[i] as D)
  const { group } = store.options() as ChartFocusOptions<D>
  const target: ChartFocusTarget = scope.target
  const item = scope.item
  const groupItem = (name: string): ChartFocusGroupItem => {
    const first = group === undefined ? -1 : items.findIndex((d) => group(d) === name)
    return {
      ref: store.groupRow(name),
      onPointerEnter: () => store.point(first),
      onPointerDown: () => store.point(first),
    }
  }
  // A row per series: it emphasises its series on pointing and is marked while the series is. No
  // keyboard step lands on a series, so its row never needs scrolling into view: the ref is inert.
  const seriesItem = (key: string): ChartFocusGroupItem => ({
    ...(state.series === key && { 'data-focused': '' as const }),
    ref: noRef,
    onPointerEnter: () => store.setSeries(key),
    onPointerDown: () => store.setSeries(key),
  })
  const handle: ChartFocus<D> & Built = {
    [BUILT_FROM]: state,
    scope,
    items,
    index,
    datum,
    set: store.set,
    pinned,
    pin: store.pin,
    hold: store.hold,
    span,
    // `read` also takes the held span (`[datum]` for one item) as a second argument.
    readout: (rest, read) =>
      datum === null ? rest : (read as (d: D, span: readonly D[]) => typeof rest)(datum, span),
    dimmed: (d) => datum !== null && !span.includes(d),
    target,
    item,
    groupItem,
    series: state.series,
    setSeries: store.setSeries,
    seriesItem,
    step: store.step,
    live: liveOf(store),
  }
  return handle
}

/**
 * The focus scope over `items`, in reading order (the order arrow keys step): the store a page creates
 * and hands to every part that shares the focus (`focus={scope}`), without subscribing the page. A hover
 * then renders only the parts that read it: the chart host, and the card that calls
 * `useChartFocus(scope)` for its readout. The table's rows and the lists' rows are painted by the store.
 *
 * ```tsx
 * const scope = useFocusScope(rows, { announce: (d) => `${d.stage}: ${duration(d.ms)}` })
 * <PaceCard scope={scope} />
 * <DataTable table={table} focus={scope} />
 * // in PaceCard:
 * const focus = useChartFocus(scope)
 * <ChartCard title="Pace" figure={{ value: total, period: focus.readout('whole run', (d) => d.stage) }}
 *   chart={<CartesianChart … focus={focus} />} />
 * ```
 *
 * @useWhen a chart shares its focus with a table or a long list, so a hover must not render the page
 * @neverWhen the page itself reads the readout and has no long list (`useChartFocus(items, options)` is one call)
 */
export function useFocusScope<D>(
  settled: readonly D[] | undefined,
  options: ChartFocusOptions<D>,
): FocusScope<D> {
  const items: readonly D[] = settled ?? (NO_ITEMS as readonly D[])
  const own = options as unknown as StoreOptions
  const [store] = useState(() => createFocusStore(items, own))
  useLayoutEffect(() => store.commit(items, own))
  useEffect(() => () => store.dispose(), [store])
  return useMemo(
    () => ({
      items,
      [FOCUS_STORE]: store,
      item: (i: number) => markProps(store, i),
      target: targetProps(store),
      live: liveOf(store),
    }),
    [items, store],
  )
}

/** The handle over a scope, subscribed in the calling component. */
function useScopeHandle<D>(scope: FocusScope<D>): ChartFocus<D> {
  const store = scope[FOCUS_STORE]
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState)
  return useMemo(() => handleOf(scope, state), [scope, state])
}

/**
 * The focus a part takes as `focus`, as a handle subscribed in the part (`undefined` without one). A
 * handle already built for the current state is returned as it is.
 */
export function useFocusHandle<D>(source: FocusSource<D> | undefined): ChartFocus<D> | undefined {
  const scope = source === undefined ? undefined : scopeOf(source)
  const store = scope?.[FOCUS_STORE] ?? NO_STORE
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState)
  return useMemo(() => {
    if (scope === undefined || source === undefined) return undefined
    const given = source as Partial<ChartFocus<D>> & Built
    if (given[BUILT_FROM] === state && given.scope === scope) return given as ChartFocus<D>
    return handleOf(scope, state)
  }, [scope, source, state])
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
 */
export function useChartFocus<D>(scope: FocusSource<D>): ChartFocus<D>
export function useChartFocus<D>(
  settled: readonly D[] | undefined,
  options: ChartFocusOptions<D>,
): ChartFocus<D>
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
