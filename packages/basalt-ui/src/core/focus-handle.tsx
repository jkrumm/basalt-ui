/**
 * The focus handle over a scope (reach-focus), the React half of `core/focus-store`: `useFocusScope`
 * creates the store in the page, `useFocusHandle` subscribes a part to it, and the handle's live region
 * reads the store itself. It imports no chart engine, so a table or a list joins a focus without one.
 */
import {
  createElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'
import type { CSSProperties, ReactElement } from 'react'
import type {
  ChartFocus,
  ChartFocusGroupItem,
  ChartFocusOptions,
  ChartFocusTarget,
} from '../charts/contract'
import { createFocusStore, markProps, targetProps } from './focus-store'
import { FOCUS_STORE, NO_STORE, scopeOf } from './focus-seam'
import type { FocusScope, FocusSource, FocusState, FocusStore, StoreOptions } from './focus-store'
import { mark } from './messages/mark'
import { useMessages } from './messages/use-messages'
import { useText } from './messages/use-text'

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
  { state: FocusState; items: readonly unknown[]; range: Range; text: string }
>()

/** How a held run reads its two ends: `mark.rangeBetween`. */
type Range = (from: string, to: string) => string

function liveText(store: FocusStore, range: Range): string {
  const state = store.getState()
  const items = store.items()
  const last = said.get(store)
  if (last !== undefined && last.state === state && last.items === items && last.range === range)
    return last.text
  const { announce, announceSpan, group } = store.options() as ChartFocusOptions<unknown>
  const { index, pinned, indexes, entered } = store.read()
  const span = indexes.map((i) => items[i])
  const datum = index === null ? null : items[index]
  const text =
    index === null
      ? ''
      : span.length > 1
        ? (announceSpan?.(span) ?? range(announce(datum), announce(span.at(-1))))
        : announce(datum)
  // Entering a group at a later item names the group by its first item's announcement, never by its
  // key (a key is an id as often as a name); entering at the first item says only that datum.
  const lead =
    pinned === null && entered && index !== null && group !== undefined
      ? items.findIndex((d) => group(d) === group(items[index]))
      : -1
  const name = lead < 0 || lead === index ? undefined : announce(items[lead])
  const out = name === undefined ? text : `${name}: ${text}`
  said.set(store, { state, items, range, text: out })
  return out
}

/**
 * The polite live region of a focus. It reads the store itself, so whoever renders it never renders
 * for a hover; two charts on one focus each render one, and only the first mounted speaks.
 */
function FocusLive(props: { store: FocusStore }): ReactElement | null {
  const { store } = props
  const id = useId()
  const t = useMessages(mark)
  const range = useCallback<Range>((from, to) => t('mark.rangeBetween', from, to), [t])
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
    () => liveText(store, range),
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

/** The items of a focus whose data has not arrived: one array, so the scope keeps its identity while it waits. */
const NO_ITEMS: readonly never[] = []
export const NO_OPTIONS: ChartFocusOptions<unknown> = { announce: () => '' }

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
 * @instead useChartFocus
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
  const role = useText(mark)('mark.chartRole')
  return useMemo(
    () => ({
      items,
      [FOCUS_STORE]: store,
      item: (i: number) => markProps(store, i),
      target: targetProps(store, role),
      live: liveOf(store),
    }),
    [items, store, role],
  )
}

/** The handle over a scope, subscribed in the calling component. */
export function useScopeHandle<D>(scope: FocusScope<D>): ChartFocus<D> {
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
