/**
 * `defineControls`: one store of typed fields over the URL (global and page scope) and the device
 * and memory lanes (`url: false`). The URL is the truth for a URL field; its validated search is
 * always complete, and a default never reaches the URL (the strip middleware removes it), except
 * a push enum's fallback once chosen (`?section=general`): `useIsSet()` reads it until `clear()`,
 * and a `remember` field, whose absent param reads the device's last pick instead of the fallback.
 *
 * Route ownership is the brand on `validateSearch` (`./brand`): a page store's write from a route
 * that does not run it is refused, and a global store off the root route is refused in development.
 */
import { useIsomorphicLayoutEffect } from '../../common/isomorphic-layout-effect'
import { useRouter, useRouterState, useSearch } from '@tanstack/react-router'
import { draftLeftPage, lendPage } from '../../core/debounce'
import type { ControlHandle, ControlsSlot } from '../../core/ports'
import { batching, clearTogether, resettingBatch } from '../../core/write-batch'
import { brandOf, brandedValidator, extendValidator } from './brand'
import type { ControlsValidator, Scope, StandardSchemaV1 } from './brand'
import { writableRange } from './codec'
import type { Codec, CodecKind, NumberBounds, Raw, RangeParams, RangeValue } from './codec'
import type {
  AnyFieldSpec,
  FieldOption,
  FieldSpec,
  History,
  RangePresets,
  RangeSpec,
  RangeWindow,
} from './field'
import { labelOf, optionsOf } from './field'
import { hrefHook } from './href'
import { NO_LANE, deviceLane, memoryLane, useLaneRecord } from './local-lane'
import type { LocalLane } from './local-lane'
import type { ValuesOf, WindowOf } from './values'
import { KEEP_KEY, chosenStrip, orderMiddlewares } from './middleware'
import { asRecord, liveSearch, movesOf, queueWrite, report } from './write-queue'
import { assertNoConflict, assertNoUrlThunk, claimParams } from './ownership'
import { attachWidgets, ownsHandle } from './widgets'
import type {
  AnyWidgetHandle,
  Overrides,
  StoreIo,
  WidgetHandles,
  WidgetSearch,
  WidgetStore,
  WidgetsInput,
} from './widgets'

export { resetControlsOwnersForTests } from './ownership'

// ---------------------------------------------------------------------------- type plumbing

export type UnionToIntersection<U> = (U extends unknown ? (arg: U) => void : never) extends (
  arg: infer I,
) => void
  ? I
  : never

type Flatten<T> = { [K in keyof T]: T[K] } & {}

type NameOr<Pm, K extends keyof RangeParams, D extends string> = Pm extends {
  readonly [k in K]: infer N extends string
}
  ? N
  : D

type RangeSearch<Key extends string, P extends string, C extends boolean, Pm> = {
  [k in NameOr<Pm, 'preset', Key>]: RangePresets<P, C>
} & { [k in NameOr<Pm, 'from', 'from'>]?: string | undefined } & {
  [k in NameOr<Pm, 'to', 'to'>]?: string | undefined
}

/** The params one field adds to the route's search; none for a `url: false` field. */
export type ParamsOf<Key extends string, X> = X extends { readonly lane: { readonly url: false } }
  ? {}
  : X extends RangeSpec<infer P, infer C, infer Pm, string, boolean>
    ? RangeSearch<Key, P, C, Pm>
    : X extends FieldSpec<infer V>
      ? { [k in Key]: V }
      : never

/** A store's complete validated search: every URL param, defaults included. */
export type SearchOf<F> = Flatten<
  UnionToIntersection<{ [K in keyof F & string]: ParamsOf<K, F[K]> }[keyof F & string]>
>

type Member<V> = V extends readonly (infer M)[] ? M : V extends RangeValue<infer P> ? P : V

/**
 * The type of `search.middlewares` entries. A route's middleware array is typed by its FULL search
 * (its own validator plus every parent's), which a store cannot know, and the parameter is
 * contravariant, so a middleware typed by the store's own search would not be assignable under a
 * global (spike S1). This shape is assignable on any route.
 */
export type AnyMiddleware = (context: unknown) => never

/** Props for a typed `Link` that writes one field: `<Link to="/x" {...h.link(v)} />`. */
export type LinkWrite<S> = { search: S; replace: boolean; resetScroll: false }

/**
 * A field's handle: the frozen `ControlHandle` (`useValue`, `useSource`, `clear`, `isDefault`) plus the
 * definition a renderer or a link needs. `options` lists members (a multi's `value` is one member).
 */
export type FieldHandle<
  V,
  K extends CodecKind = CodecKind,
  S = Raw,
  H extends History = History,
> = Omit<ControlHandle<V>, 'kind' | 'options'> & {
  readonly kind: K
  readonly options: readonly FieldOption<Member<V>>[]
  /** The field spec's codec, the same object. */
  readonly codec: Codec<V>
  readonly fallback: V
  readonly history: H
  /** False for a device or memory field. */
  readonly url: boolean
  /** The URL params the field owns (none off the URL). */
  readonly params: readonly string[]
  readonly bounds?: NumberBounds | undefined
  link(value: V): LinkWrite<S>
  /** A hook: each value's `link` href, built by the router (`./href`); what `InnerNav` draws. */
  useHref(): (value: V) => string
  /**
   * Writes what a click on `link(value)` writes: a push enum keeps its fallback in the URL
   * (`?section=general`, read by `useIsSet()`), where `useValue()`'s setter unsets it (a view tab back on
   * its default). What `InnerNav` calls.
   */
  choose(value: V): void
  /** The label `.labels()` declared for a member, read at `locale` (default `DEFAULT_LOCALE`). */
  label(value: Member<V>, locale?: string): string
  /** Chosen: the URL param is present (a push enum keeps its written fallback) or the device or memory value is held. */
  useIsSet(): boolean
}

export type RangeHandle<
  P extends string,
  W extends string,
  S,
  H extends History = History,
> = FieldHandle<RangeValue<P>, 'range', S, H> & {
  /**
   * The API-facing window: `{ window: preset }` for a preset, `{ from, to }` for a custom range or a
   * preset declared with a `window` resolver (resolved now, never stale). A `custom` value without
   * both dates reads as the field's fallback, as the URL codec reads it, so `window` is never
   * `'custom'`.
   */
  toWindow(value: RangeValue<P>): WindowOf<Exclude<P, W | 'custom'>>
}

export type HandleOf<Key extends string, X> =
  X extends RangeSpec<infer P, infer C, RangeParams, infer W, boolean, infer H>
    ? RangeHandle<RangePresets<P, C>, W, ParamsOf<Key, X>, H>
    : X extends FieldSpec<infer V, infer K, boolean, infer H>
      ? FieldHandle<V, K, ParamsOf<Key, X>, H>
      : never

type OwnHandle<F, W> =
  | { [K in keyof F & string]: HandleOf<K, F[K]> }[keyof F & string]
  | AnyWidgetHandle<W>

export type DefineControlsConfig<Id extends string, Scp extends Scope, F, W = {}> = {
  /** App-unique; the device lane stores under `basalt:<id>`. */
  readonly id: Id
  /** `global` mounts on the root route only; `page` on a page or a layout route. */
  readonly scope: Scp
  /** The fields; each key is the field's URL param (a range's preset param). */
  readonly fields: F
  /**
   * Params unset in the same navigate as any URL write of this store: `['page']` on a list, so a
   * narrowed filter lands on the first page and Back restores both together.
   */
  readonly resets?: readonly string[]
  /**
   * Page stores only: URL params kept across navigations inside the subtree of the layout route
   * that mounts the store, and dropped on leaving it. A global retains all of its params.
   */
  readonly retain?: readonly string[]
  /**
   * Page stores only: cards bound to a URL handle, or owning a URL `field.*` spec. A widget
   * inherits the handle's value, writes only its own `w.<widget>.<field>` key.
   */
  readonly widgets?: W
}

export type Controls<Id extends string, Scp extends Scope, F, W = {}> = {
  readonly id: Id
  readonly scope: Scp
  /** Every URL param the store owns. */
  readonly keys: readonly string[]
  /** `createRoute({ validateSearch })`: branded, partial `types.input`, complete output. */
  readonly validateSearch: ControlsValidator<
    Id,
    Scp,
    Partial<SearchOf<F>> & WidgetSearch<W>,
    SearchOf<F> & WidgetSearch<W>
  >
  /** The store's params plus a foreign Standard Schema's; keeps the brand. */
  extend<I, O>(
    schema: StandardSchemaV1<I, O>,
  ): ControlsValidator<
    Id,
    Scp,
    Partial<SearchOf<F>> & WidgetSearch<W> & I,
    SearchOf<F> & WidgetSearch<W> & O
  >
  /** `search: { middlewares }` on the route that mounts the store. */
  readonly middlewares: AnyMiddleware[]
  readonly field: { readonly [K in keyof F & string]: HandleOf<K, F[K]> }
  /** One handle per widget field, by widget id then field. */
  readonly widget: WidgetHandles<W>
  /** The live `w.` keys, their widgets and the reset (`Reset overrides`). */
  useOverrides(): Overrides
  /** Every URL field's value under its key, as its handle's `useValue()` returns it; stable while they do not change. */
  useValues(): ValuesOf<F>
  /** How many fields differ from their fallback: the `n` of `Filters (n)`. */
  useActiveCount(): number
  /**
   * Unsets every field of the store (the view tab and open record too); never writes a fallback.
   * `useReset({ only })` unsets just those field or widget handles, a Clear filters, in one navigate.
   */
  useReset(options?: { readonly only: readonly OwnHandle<F, W>[] | NamedSlot }): () => void
}

// --------------------------------------------------------------------------- router access

type Navigate = (options: {
  to: '.'
  search: (prev: Raw) => Raw
  replace: boolean
  resetScroll: false
}) => Promise<unknown> | void

type LooseRoute = { id: string; options: { validateSearch?: unknown } }

/** The router surface the store reads; typed loosely because a store serves every router. */
export type LooseRouter = {
  navigate: Navigate
  history: { subscribe(listener: () => void): () => void }
  state: {
    matches: readonly { routeId: string }[]
    location: { pathname: string; search: unknown; state?: { __TSR_key?: string | undefined } }
    resolvedLocation?: { pathname: string } | undefined
  }
  getMatchedRoutes(pathname: string): readonly [readonly { id: string }[], ...unknown[]]
  routesById: Record<string, LooseRoute | undefined>
}

type SelectSearch = <T>(options: {
  strict: false
  select: (search: Raw) => T
  structuralSharing: boolean
}) => T

const useSelectedSearch = useSearch as unknown as SelectSearch
const useLooseRouter = useRouter as unknown as () => LooseRouter

const ROOT_ROUTE_ID = '__root__'

/** Dev: a global store's validator on any route but the root is a mounting mistake. */
function assertGlobalsOnRoot(router: LooseRouter): void {
  if (process.env.NODE_ENV === 'production') return
  for (const route of Object.values(router.routesById)) {
    const brand = brandOf(route?.options.validateSearch)
    if (route === undefined || brand?.scope !== 'global' || route.id === ROOT_ROUTE_ID) continue
    throw new Error(
      `basalt-ui: controls "${brand.id}" is a global store and mounts on the root route only; ` +
        `route "${route.id}" runs its validateSearch. Use scope: 'page' for a page or layout route.`,
    )
  }
}

const carries = (router: LooseRouter, routeId: string, id: string): boolean =>
  brandOf(router.routesById[routeId]?.options.validateSearch)?.id === id

/** Whether a matched route runs the store (its validator carries the store's brand). */
const runsStore = (router: LooseRouter, id: string): boolean =>
  router.state.matches.some((match) => carries(router, match.routeId, id))

/**
 * A debounced draft whose page is gone: it flushes on unmount, or its timer fires while the next
 * route still loads. Judged by the address, not the matches, which lag behind it then.
 */
function isStaleDraft(router: LooseRouter, id: string, scope: Scope): boolean {
  if (!draftLeftPage(router)) return false
  if (scope === 'global') return true
  const [routes] = router.getMatchedRoutes(router.state.location.pathname)
  return !routes.some((route) => carries(router, route.id, id))
}

type NamedSlot = ControlsSlot & { readonly handles: readonly { readonly key: string }[] }

// ---------------------------------------------------------------------------- ctl-3 seams

type SeamContext = {
  readonly id: string
  readonly scope: Scope
  readonly keys: readonly string[]
  readonly defaults: Raw
  readonly retain: readonly string[] | undefined
  readonly widgets: WidgetsInput | undefined
  readonly io: StoreIo
}

/** The middleware array of a store: `[strip, retain]` in that order (`./middleware`). */
function mountMiddlewares(strip: AnyMiddleware, ctx: SeamContext): AnyMiddleware[] {
  return orderMiddlewares(strip, ctx)
}

/** `widget` and `useOverrides` attach to the finished store, and its validator learns the `w.` keys. */
function extendStore(store: WidgetStore, ctx: SeamContext): WidgetStore {
  return attachWidgets(store, ctx)
}

// --------------------------------------------------------------------------- defineControls

type Entry = { name: string; spec: AnyFieldSpec; codec: Codec<unknown>; params: readonly string[] }

/**
 * Defines one store of typed fields: `scope: 'global'` on the root route, `'page'` on a page or a
 * layout route. Fields come from `field`: `enum(values, fallback, { aliases })`, `multi(values,
 * fallback)` (empty is "all" unless the fallback is the full list), `openMulti()` (any strings, from
 * data), `string(fallback, { max })`, `number({ fallback, min, max, int, step })`, `boolean(fallback)`,
 * `range({ presets, fallback, custom, params, window })` with `toWindow(value)`, `composite(codec)`;
 * options labels via `.labels()`. Lanes are declared once: `{ history: 'push', remember }` on a URL field,
 * `{ url: false, persist }` for a device (`basalt:<id>`) or memory field, the only ones with a thunk.
 * Mount `validateSearch` (or `extend(schema)` for foreign params; never a hand wrapper, which loses
 * the brand) with `search: { middlewares }`. A handle's `useValue()` gives `[value, set]`, `clear()`
 * unsets (explicit `undefined`; a push field unsets as a push, `clear({ replace: true })` or a reset replaces), `link(v)` spreads into a typed `Link`; `batchWrites(run)` writes several fields in one navigation; `resets` unsets sibling
 * params in the same navigate. Defaults stay out of the URL while the validated search is
 * complete. A global's params are exclusive (a second store naming one throws at definition), a
 * page store refuses a write from a route that does not run it, and a global mounted below the
 * root throws in development. `retain: [keys]` on a page store keeps those params across the
 * subtree of the layout route that mounts it; `widgets: { card: { field: handle } }` binds a card to a
 * URL handle (a global or page field): it inherits the value and writes only its own
 * `w.<card>.<field>` key (`store.widget`, `store.useOverrides()`; see `docs/widgets.md`).
 * A route mounts one page store: `extend()` takes foreign params, and `a.extend(b.validateSearch)` keeps only
 * the brand of `a`, so a write of `b` throws. A second page store on a leaf mounts on a pathless layout
 * route above it (its `validateSearch` and `middlewares` there, the first store's on the leaf); both stores
 * then read and write on the leaf. Give them different param names.
 * The store reads whole: `useValues()` gives every URL field's value in one call, as its `useValue()` returns it
 * (a range as its `RangeValue`, so `toWindow(values.opened)` compiles), instead of one `useValue()` per field; `useActiveCount()` counts the fields that differ from their fallback (the `n` of
 * `Filters (n)`); `useReset()` returns the callback that unsets every field, the view tab and the open
 * record with the filters; `useReset({ only: [list.field.q, list.field.status] })` unsets just those
 * in one navigate and keeps the rest: the Clear filters of a table's or chart card's `empty.filtered`
 * (`FilterSet`'s Reset all is the same call); `only` also takes the `filters([...])` the page draws, so the fields are named once. A push enum set back to its fallback (`ViewTabs` on its
 * default) leaves the URL and still pushes; `InnerNav` keeps the fallback pane via `choose(v)`. A `range` with `window:
 * { '7d': (now) => ({ from, to }) }` makes `toWindow(value)` return `{ from, to }` ISO days for that
 * preset, resolved at call time (a preset without a resolver gives `{ window: preset }`; with every preset resolved the type has no `{ window }` member), so the
 * result goes straight into a query key.
 * With `{ remember: true }`, a URL field such as an environment switch resolves as: the link
 * wins, else what was picked last on this device, else the default. Without the param, loaders
 * and the address bar show the pick, with no URL rewrite in app code. Only `useValue()`'s setter
 * and `choose()` count as a pick, never opening a shared link or following a `link()`. The field
 * stays out of the URL at its default while nothing is stored, and in it once a pick is stored. The
 * pick is stored in `basalt:<id>`; `clear()` or
 * `useReset()` forgets it. Use this on client-rendered routes, since a server renders the
 * fallback.
 *
 * @useWhen a page or the whole app has filters, tabs, a range or pagination that belong in the URL or on the device
 * @neverWhen the state is the draft of a form (use a form) or owned by another store (use externalField)
 * @instead externalField, useAppForm
 *
 * @example
 * ```ts
 * export const globals = defineControls({
 *   id: 'globals',
 *   scope: 'global',
 *   fields: { range: field.enum(['1h', '24h', '7d'], '24h', { aliases: { day: '24h' } }) },
 * })
 * export const list = defineControls({
 *   id: 'list',
 *   scope: 'page',
 *   resets: ['page'],
 *   fields: { q: field.string(''), status: field.multi(['open', 'closed'], []) },
 * })
 *
 * createRootRoute({ validateSearch: globals.validateSearch, search: { middlewares: globals.middlewares } })
 * createFileRoute('/list')({
 *   validateSearch: list.extend(z.object({ item: z.string().optional() })),
 *   search: { middlewares: list.middlewares },
 * })
 *
 * // a second page store on the same page: a pathless layout route above the leaf mounts it
 * export const view = defineControls({ id: 'view', scope: 'page', fields: { dense: field.boolean(false) } })
 * createFileRoute('/_view')({ validateSearch: view.validateSearch, search: { middlewares: view.middlewares } })
 * // and the leaf above moves to createFileRoute('/_view/list'), its URL still `/list`
 *
 * const [q, setQ] = useControl(list.field.q)
 * <Link to="/list" {...list.field.status.link(['open'])} />
 * // beside `empty: { filtered: { reset } }`: clear the filters, keep the view and the open record
 * const reset = list.useReset({ only: [list.field.q, list.field.status] }) // or `{ only: slot }`, the page's filters([...])
 * ```
 */
export function defineControls<
  const Id extends string,
  const Scp extends Scope,
  const F extends Record<string, AnyFieldSpec>,
  const W extends WidgetsInput = {},
>(config: DefineControlsConfig<Id, Scp, F, W>): Controls<Id, Scp, F, W> {
  const { id, scope, fields } = config
  assertNoUrlThunk(id, fields)

  const entries: Entry[] = Object.entries(fields).map(([name, spec]) => ({
    name,
    spec,
    codec: spec.codec as Codec<unknown>,
    params: spec.lane.url ? spec.codec.params(name) : [],
  }))
  const urlEntries = entries.filter((entry) => entry.spec.lane.url)
  const localEntries = entries.filter((entry) => !entry.spec.lane.url)
  const keys = urlEntries.flatMap((entry) => entry.params)
  claimParams(id, scope, keys)

  const resetPatch: Raw = Object.fromEntries((config.resets ?? []).map((p) => [p, undefined]))
  const fallbackOf = (entry: Entry): unknown =>
    typeof entry.spec.fallback === 'function'
      ? (entry.spec.fallback as () => unknown)()
      : entry.spec.fallback

  /** What an absent or invalid param reads: a `remember` field's last pick, else the fallback. */
  const absentOf = (entry: Entry): unknown =>
    entry.spec.lane.remember ? readLocal(entry, device.snapshot()) : fallbackOf(entry)

  /** One field from a raw or validated search: invalid or absent falls back. */
  const readUrl = (entry: Entry, search: Raw): unknown =>
    entry.codec.decode(entry.name, search) ?? absentOf(entry)

  const parse = (raw: Raw): Raw => {
    const out: Raw = {}
    for (const entry of urlEntries)
      Object.assign(out, entry.codec.encode(entry.name, readUrl(entry, raw)))
    return out
  }

  // The stripped values, never storage. A `remember` field's fallback is stripped only while the
  // device holds no pick for it (`unstored`): an absent param then reads the same fallback.
  const defaults: Raw = Object.assign(
    {},
    ...urlEntries
      .filter((entry) => !entry.spec.lane.remember)
      .map((entry) => entry.codec.encode(entry.name, fallbackOf(entry))),
  )
  type Search = SearchOf<F>
  const validateSearch = brandedValidator<Id, Scp, Partial<Search>, Search>(
    { id, scope },
    (raw) => parse(raw) as Search,
  )

  const device = entries.some((entry) => entry.spec.lane.persist || entry.spec.lane.remember)
    ? deviceLane(id)
    : NO_LANE
  const memory = localEntries.some((entry) => !entry.spec.lane.persist) ? memoryLane() : NO_LANE
  const laneOf = (entry: Entry): LocalLane => (entry.spec.lane.persist ? device : memory)

  /** A stored pick, re-validated through the codec; absent or malformed reads as undefined. */
  const storedPick = (entry: Entry, record: Raw): unknown => {
    const stored = record[entry.name]
    if (stored === undefined) return undefined
    try {
      return entry.codec.decode(entry.name, entry.codec.encode(entry.name, stored))
    } catch {
      return undefined
    }
  }
  /** A stored value is re-validated through the codec; a malformed one falls back. */
  const readLocal = (entry: Entry, record: Raw = laneOf(entry).snapshot()): unknown =>
    storedPick(entry, record) ?? fallbackOf(entry)

  // Routers lent by mounted hooks, in the layout phase so a `clear()` in a child's mount effect navigates.
  const mounts = new Map<LooseRouter, number>()
  const useLend = (router: LooseRouter): void => {
    assertNoConflict(id, (other) => runsStore(router, other))
    useIsomorphicLayoutEffect(() => {
      assertGlobalsOnRoot(router)
      mounts.set(router, (mounts.get(router) ?? 0) + 1)
      const release = lendPage(router)
      return () => {
        release()
        const left = (mounts.get(router) ?? 1) - 1
        if (left > 0) mounts.set(router, left)
        else mounts.delete(router)
      }
    }, [router])
  }

  /** Every URL write: explicit `undefined` unsets (a `delete` would leave a retained key in place). */
  const commit = (
    router: LooseRouter,
    patch: Raw,
    history: History,
    resets: Raw = resetPatch,
  ): void => {
    assertGlobalsOnRoot(router)
    if (isStaleDraft(router, id, scope)) return
    if (scope === 'page' && !runsStore(router, id)) {
      throw new Error(
        `basalt-ui: controls "${id}": a write from a route that does not run the store. Mount ` +
          `${id}.validateSearch (or ${id}.extend(...)) on this route or a parent layout route.`,
      )
    }
    if (batching()) {
      queueWrite(router, resets, patch, history === 'push')
      return
    }
    const result = router.navigate({
      to: '.',
      search: (prev) => ({ ...prev, ...resets, ...patch }),
      replace: history !== 'push',
      resetScroll: false,
    })
    if (result !== undefined) result.catch(report)
  }

  /** A pick on a `remember` field, kept before the navigation that reads it back. */
  const keep = (entry: Entry, value: unknown): void => {
    if (entry.spec.lane.remember) device.write(entry.name, value)
  }
  const forget = (targets: readonly Entry[]): void => {
    const names = targets.filter((e) => e.spec.lane.remember).map((e) => e.name)
    if (names.length > 0) device.unset(names)
  }

  const unsetPatch = (entry: Entry): Raw =>
    Object.fromEntries(entry.params.map((param) => [param, undefined]))

  const handleFor = (entry: Entry): FieldHandle<unknown> => {
    const { spec, codec, name } = entry
    const history = spec.lane.history
    // A `remember` field's pick is stored before its navigation, so its strip keeps it.
    const choice = history === 'push' && spec.kind === 'enum' && !spec.lane.remember
    const inUrl = (search: unknown): boolean =>
      entry.params.some((param) => asRecord(search)[param] !== undefined)
    const atFallback = (value: unknown): boolean => codec.equals(value, fallbackOf(entry))
    /** A choice: a push enum keeps its fallback in the URL (`?section=general`); `link` and `choose` write it. */
    const encodeWrite = (value: unknown): Raw =>
      choice && atFallback(value)
        ? { ...codec.encode(name, value), [KEEP_KEY]: [name] }
        : codec.encode(name, value)
    /** Choosing a value changes the address: another value, or a push enum not yet written. */
    const changes = (value: unknown, search: Raw): boolean =>
      !codec.equals(value, readUrl(entry, search)) ||
      ((choice || spec.lane.remember) && !inUrl(search))
    const useUrlField = (): [unknown, (v: unknown) => void] => {
      const router = useLooseRouter()
      useLend(router)
      const value = useSelectedSearch({
        strict: false,
        select: (search) => readUrl(entry, search),
        structuralSharing: true,
      })
      return [
        value,
        (next) => {
          if (spec.kind === 'range' && !writableRange(next as RangeValue)) return
          // What the page shows before this pick: read first, since a remember pick is stored below.
          const live = liveSearch(router)
          const inAddress = entry.codec.decode(entry.name, live) !== undefined
          const sameValue = codec.equals(next, readUrl(entry, live))
          // Picking the value a shared link shows is still a pick.
          keep(entry, next)
          // A write of the live value is a no-op: it must not fire `resets` (page back to 1). A remember
          // field whose param is not in the address still navigates: its pick is stored, so it must show.
          if (sameValue && (inAddress || !spec.lane.remember)) return
          // A push enum back on its fallback unsets its key (`ViewTabs` on its default), still as a push.
          const patch = choice && atFallback(next) ? unsetPatch(entry) : codec.encode(name, next)
          // The shown value written into the address for the first time fires no resets: the page stays.
          commit(router, patch, history, sameValue ? {} : resetPatch)
        },
      ]
    }
    const useUrlIsSet = (): boolean =>
      useRouterState({ select: (state) => inUrl(state.location.search) })
    const useLocalField = (): [unknown, (v: unknown) => void] => {
      const record = useLaneRecord(laneOf(entry))
      return [readLocal(entry, record), (next) => laneOf(entry).write(name, next)]
    }
    const current = (): unknown => {
      if (!spec.lane.url) return readLocal(entry)
      const [router] = mounts.keys()
      return readUrl(entry, router ? asRecord(router.state.location.search) : {})
    }
    /** `~heading`, internal: what the router is heading for, where a table starts its write. */
    const heading = (): { at: string | undefined; value: unknown } | undefined => {
      for (const router of mounts.keys()) {
        if (scope === 'page' && !runsStore(router, id)) continue
        const value = readUrl(entry, liveSearch(router))
        return { at: `${movesOf(router)}:${router.state.location.state?.__TSR_key}`, value }
      }
      return undefined
    }
    const handle: FieldHandle<unknown> & { toWindow?: unknown; '~heading'?: typeof heading } = {
      key: name,
      kind: spec.kind,
      options: optionsOf(spec),
      codec,
      get fallback() {
        return fallbackOf(entry)
      },
      history,
      url: spec.lane.url,
      ...(spec.lane.url && { '~heading': heading }),
      params: entry.params,
      bounds: spec.bounds,
      useValue: spec.lane.url ? useUrlField : useLocalField,
      useIsSet: spec.lane.url
        ? useUrlIsSet
        : () => Object.hasOwn(useLaneRecord(laneOf(entry)), name),
      useSource: () => ({ source: 'own', inherited: undefined }),
      clear: (options) => {
        if (!spec.lane.url) {
          laneOf(entry).unset([name])
          return
        }
        forget([entry])
        for (const router of mounts.keys()) {
          // Judged where the reader is now: a router whose matches do not run a page store is left alone.
          if (scope === 'page' && !runsStore(router, id)) continue
          // A push field closes as a push; a reset replaces.
          const lane = options?.replace === true || resettingBatch() ? 'replace' : history
          commit(router, unsetPatch(entry), lane)
        }
      },
      get isDefault() {
        return codec.equals(current(), fallbackOf(entry))
      },
      label: (value, locale) => labelOf(spec, value, locale),
      choose: (value) => {
        if (!spec.lane.url) {
          laneOf(entry).write(name, value)
          return
        }
        keep(entry, value)
        for (const router of mounts.keys()) {
          if (scope === 'page' && !runsStore(router, id)) continue
          const search = liveSearch(router)
          if (!changes(value, search)) continue
          commit(router, encodeWrite(value), history)
        }
      },
      link: (value) => ({
        search: encodeWrite(value),
        replace: history !== 'push',
        resetScroll: false,
      }),
      useHref: hrefHook(id, name, (value, router) =>
        changes(value, liveSearch(router))
          ? { ...resetPatch, ...encodeWrite(value) }
          : encodeWrite(value),
      ),
    }
    if (spec.kind === 'range') {
      handle.toWindow = toWindowFor(
        spec as unknown as RangeSpecLike,
        () => fallbackOf(entry) as RangeValue,
      )
    }
    return handle
  }

  const field = Object.fromEntries(entries.map((entry) => [entry.name, handleFor(entry)]))

  const valuesOf = (search: Raw): Record<string, unknown> =>
    Object.fromEntries(urlEntries.map((entry) => [entry.name, readUrl(entry, search)]))

  const useValues = (): ValuesOf<F> => {
    useLend(useLooseRouter())
    return useSelectedSearch({
      strict: false,
      select: valuesOf,
      structuralSharing: true,
    }) as ValuesOf<F>
  }

  const useActiveCount = (): number => {
    useLend(useLooseRouter())
    const records = { device: useLaneRecord(device), memory: useLaneRecord(memory) }
    const urlCount = useSelectedSearch({
      strict: false,
      select: (search) =>
        urlEntries.filter((entry) => !entry.codec.equals(readUrl(entry, search), fallbackOf(entry)))
          .length,
      structuralSharing: false,
    })
    const localCount = localEntries.filter((entry) => {
      const record = entry.spec.lane.persist ? records.device : records.memory
      return !entry.codec.equals(readLocal(entry, record), fallbackOf(entry))
    }).length
    return urlCount + localCount
  }

  const useReset = (options?: {
    readonly only: readonly FieldHandle<never>[] | NamedSlot
  }): (() => void) => {
    const router = useLooseRouter()
    useLend(router)
    const given = options?.only
    if (given !== undefined) {
      const only = ((given as Partial<NamedSlot>).handles ?? given) as readonly FieldHandle<never>[]
      for (const handle of only) {
        if (!ownsHandle(field, store, handle)) {
          throw new Error(
            `basalt-ui: controls "${id}": reset names "${handle.key}", not a field of this store`,
          )
        }
      }
      return () => clearTogether(only)
    }
    return () => {
      // Before the navigation, which reads the remembered value into the params it unsets.
      forget(urlEntries)
      if (urlEntries.length > 0 && (scope === 'global' || runsStore(router, id))) {
        commit(router, Object.fromEntries(keys.map((param) => [param, undefined])), 'replace')
      }
      const persistedNames = localEntries.filter((e) => e.spec.lane.persist).map((e) => e.name)
      const memoryNames = localEntries.filter((e) => !e.spec.lane.persist).map((e) => e.name)
      if (persistedNames.length > 0) device.unset(persistedNames)
      if (memoryNames.length > 0) memory.unset(memoryNames)
    }
  }

  /** A `remember` field's fallback, while the device holds no pick for it. */
  const unstored = (): Raw => {
    const record = device.snapshot()
    return Object.assign(
      {},
      ...urlEntries
        .filter((entry) => entry.spec.lane.remember && storedPick(entry, record) === undefined)
        .map((entry) => entry.codec.encode(entry.name, fallbackOf(entry))),
    )
  }
  const strip = chosenStrip({
    defaults,
    unstored,
    choices: urlEntries.filter((e) => e.spec.lane.history === 'push' && e.spec.kind === 'enum'),
    inUrl: (param) => {
      const [router] = mounts.keys()
      if (router) return asRecord(router.state.location.search)[param] !== undefined
      return typeof window !== 'undefined' && new URLSearchParams(location.search).has(param)
    },
  })

  const io: StoreIo = {
    useRouter: () => {
      const router = useLooseRouter()
      useLend(router)
      return router
    },
    useSelect: (select, structuralSharing) =>
      useSelectedSearch({ strict: false, select, structuralSharing }),
    write: (router, patch) => commit(router, patch, 'replace', {}),
    unset: (names) => {
      for (const router of mounts.keys()) {
        // Judged where the reader is now: a router that does not run this page store is left alone.
        if (!runsStore(router, id)) continue
        const patch = Object.fromEntries(names.map((name) => [name, undefined]))
        commit(router, patch, 'replace', {})
      }
    },
    currentSearch: () => {
      const [router] = mounts.keys()
      return router ? asRecord(router.state.location.search) : {}
    },
    liveSearch,
  }
  const ctx: SeamContext = {
    id,
    scope,
    keys,
    defaults,
    retain: config.retain,
    widgets: config.widgets as WidgetsInput | undefined,
    io,
  }

  const store = {
    id,
    scope,
    keys,
    validateSearch,
    extend: (schema: StandardSchemaV1<unknown, unknown>) => extendValidator(validateSearch, schema),
    middlewares: mountMiddlewares(strip, ctx),
    field: field as Controls<Id, Scp, F>['field'],
    useValues,
    useActiveCount,
    useReset,
  }
  return extendStore(store as unknown as WidgetStore, ctx) as unknown as Controls<Id, Scp, F, W>
}

// ---------------------------------------------------------------------------------- range

type RangeSpecLike = { readonly windows: Partial<Record<string, RangeWindow>> }

const toWindowFor =
  (spec: RangeSpecLike, fallback: () => RangeValue) =>
  (input: RangeValue): { window: string } | { from: string; to: string } => {
    // The codec decodes an incomplete custom range as the fallback; so does the window.
    const value = input.preset === 'custom' && !writableRange(input) ? fallback() : input
    if (value.preset === 'custom' && value.from !== undefined && value.to !== undefined) {
      return { from: value.from, to: value.to }
    }
    const resolve = Object.hasOwn(spec.windows, value.preset)
      ? spec.windows[value.preset]
      : undefined
    return resolve ? resolve(new Date()) : { window: value.preset }
  }
