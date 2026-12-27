/**
 * Widget scope: a card's own state on a page store. A widget field is BOUND to a handle (a global,
 * or a page field) and inherits its value, or OWNS its choice: a `field.*` spec with its own
 * fallback and nothing inherited. Setting it writes only the page's own `w.<widget>.<field>` URL
 * key, so a widget can never change a global. The effective value follows
 * `override > inherited > fallback` (`./precedence`), an override equal to the inherited value still
 * pins, and `clear()` unsets the key (explicit `undefined`, never a delete). A widget field is any
 * URL kind (`enum`, `multi`, `string`, `number`, `boolean`, `range`); a range adds
 * `w.<widget>.<field>.from` and `.to` for a custom window, and a multi keeps its own selection
 * whole (an override never merges with the inherited one). A widget has as many fields as its card
 * draws: the cap of two is on the head's `controls` slot, not on the widget. The `w.` prefix is
 * reserved.
 */
import type { ControlHandle } from '../../core/ports'
import { BRAND, brandedValidator, extendValidator } from './brand'
import type { ControlsValidator, Scope } from './brand'
import { rangeCodec, writableRange } from './codec'
import type { Codec, NumberBounds, Raw, RangeValue } from './codec'
import { labelOf, optionsOf } from './field'
import type { FieldOption, FieldSpec } from './field'
import type { LinkWrite, LooseRouter, UnionToIntersection } from './define'
import { resolveWidget } from './precedence'

/** The kinds a widget field may have: every handle kind a URL field makes. */
export type WidgetKind = 'enum' | 'multi' | 'string' | 'number' | 'boolean' | 'range'

/** What a widget field binds to: any URL handle of a widget kind. */
export type WidgetSource = {
  readonly kind: WidgetKind
  readonly key: string
  readonly useValue: () => readonly [unknown, (value: never) => void]
}

/** A widget field that owns its choice: a URL field spec of a widget kind, its fallback the only default. */
export type OwnWidgetField = FieldSpec<unknown, WidgetKind, true>

/** What `widgets` takes per field: a handle to inherit from, or a spec the card owns. */
export type WidgetField = WidgetSource | OwnWidgetField

export type WidgetsInput = Readonly<Record<string, Readonly<Record<string, WidgetField>>>>

type ValueOf<H extends WidgetField> = H extends WidgetSource
  ? ReturnType<H['useValue']>[0]
  : H extends FieldSpec<infer V, WidgetKind, true>
    ? V
    : never

/** What `options` list: a multi's members, a range's presets, a closed scalar's values. */
type Member<V> = V extends readonly (infer M)[] ? M : V extends RangeValue<infer P> ? P : V & string

/**
 * The URL params of one widget field under `Key`: the value itself, or for a range the preset under
 * `Key` and a custom window under `${Key}.from` and `${Key}.to`.
 */
type WidgetParams<Key extends string, V> = [V] extends [RangeValue<infer P>]
  ? { [k in Key]: P } & { [k in `${Key}.from` | `${Key}.to`]?: string | undefined }
  : { [k in Key]: V }

/**
 * A widget field's handle: the frozen `ControlHandle` over the effective value, where `key` is the
 * URL key `w.<widget>.<field>` and `isDefault` means "no override". `scope: 'widget'` keeps a
 * global handle from standing in for one. `options` list members, as a field handle's do, so
 * `filter(handle, label, options)` takes a multi's or a range's handle in a card slot.
 */
export type WidgetHandle<V, K extends WidgetKind = WidgetKind, S = Raw> = Omit<
  ControlHandle<V>,
  'kind' | 'options'
> & {
  readonly scope: 'widget'
  readonly kind: K
  readonly options: readonly FieldOption<Member<V>>[]
  /** An option's label at `locale` (default `DEFAULT_LOCALE`), from the field's `.labels()`. */
  readonly label?: (value: Member<V>, locale?: string) => string
  readonly widget: string
  readonly field: string
  readonly codec: Codec<V>
  /** The bound handle's fallback, or the owned field's own. */
  readonly fallback: V
  /** The number field's `min`, `max`, `step` and `int`: what a card's slider or number input reads. */
  readonly bounds?: NumberBounds | undefined
  readonly history: 'replace'
  readonly url: true
  /** Every URL param the field owns: its key, and for a range `.from` and `.to`. */
  readonly params: readonly string[]
  link(value: V): LinkWrite<S>
}

export type WidgetHandles<W> = {
  readonly [I in keyof W & string]: {
    readonly [F in keyof W[I] & string]: W[I][F] extends WidgetField
      ? WidgetHandle<
          ValueOf<W[I][F]>,
          W[I][F]['kind'],
          WidgetParams<`w.${I}.${F}`, ValueOf<W[I][F]>>
        >
      : never
  }
}

/** Any widget handle of a store: what its `useReset({ only })` takes beside its field handles. */
export type AnyWidgetHandle<W> = {
  [I in keyof W & string]: WidgetHandles<W>[I][keyof WidgetHandles<W>[I]]
}[keyof W & string]

/** The optional `w.<widget>.<field>` keys a page route's search carries. */
export type WidgetSearch<W> = UnionToIntersection<
  {
    [I in keyof W & string]: {
      [F in keyof W[I] & string]: W[I][F] extends WidgetField
        ? Partial<WidgetParams<`w.${I}.${F}`, ValueOf<W[I][F]>>>
        : never
    }[keyof W[I] & string]
  }[keyof W & string]
>

/** What `useOverrides()` reports: the live `w.` keys, the widgets they belong to, the exit. */
export type Overrides = {
  readonly keys: readonly string[]
  readonly widgets: readonly string[]
  /** Unsets every `w.` key of the store in one navigate; globals and page fields are untouched. */
  clearAll(): void
}

// ------------------------------------------------------------------------------- runtime

/** What a store lends the widget layer, so no router access is duplicated here. */
export type StoreIo = {
  /** The router, lent to `clear()` for as long as the caller is mounted. */
  useRouter(): LooseRouter
  useSelect<T>(select: (search: Raw) => T, structuralSharing: boolean): T
  /** One navigate that writes `patch` (never resets sibling params), judged against the route. */
  write(router: LooseRouter, patch: Raw): void
  /** Unsets `keys` on every mounted router that runs the store. */
  unset(keys: readonly string[]): void
  /** The raw search of a mounted router, or empty. */
  currentSearch(): Raw
  liveSearch(router: LooseRouter): Raw
}

export type WidgetContext = {
  readonly id: string
  readonly scope: Scope
  readonly widgets: WidgetsInput | undefined
  readonly io: StoreIo
}

/** The store as ctl-3 sees it: the parts it replaces or extends. */
export type WidgetStore = {
  validateSearch: ControlsValidator<string, Scope, unknown, unknown>
  extend: (schema: never) => unknown
  widget?: unknown
  useOverrides?: () => Overrides
}

type RuntimeSource = WidgetSource & {
  readonly url?: boolean
  readonly codec: Codec<unknown>
  readonly options?: readonly FieldOption<unknown>[]
  /** A field handle's option label at a locale (its `.labels()` may be lazy). */
  readonly label?: (value: unknown, locale?: string) => string
  readonly fallback: unknown
  readonly bounds?: NumberBounds | undefined
  /** A widget field that owns its choice: no global or page field stands behind it. */
  readonly owned?: true
}

type Binding = {
  readonly widget: string
  readonly field: string
  readonly key: string
  readonly source: RuntimeSource
  /** The source's codec keyed to `w.<widget>.<field>`: a range gets its own `.from` and `.to` params. */
  readonly codec: Codec<unknown>
  /** Every URL param the binding owns. */
  readonly params: readonly string[]
}

const SEGMENT_RE = /^[A-Za-z0-9_-]+$/
const WIDGET_KINDS: readonly string[] = ['enum', 'multi', 'string', 'number', 'boolean', 'range']

/**
 * Widget id to the stores that declare it. Two page stores on sibling routes may each declare `trend`:
 * the `w.trend.<field>` key lives in each page's own URL. A clash is two stores mounted at once, and
 * `assertNoWidgetClash` raises it from the store's mount (a throw at definition blanks every route).
 */
const widgetOwners = new Map<string, Set<string>>()

/**
 * Dev: throws when a widget id this store declares is also declared by a store whose route is
 * matched with it (`runs(otherId)`): both would write one `w.` key.
 */
export function assertNoWidgetClash(id: string, runs: (otherId: string) => boolean): void {
  if (process.env.NODE_ENV === 'production') return
  for (const [widget, owners] of widgetOwners) {
    if (!owners.has(id)) continue
    for (const other of owners) {
      if (other === id || !runs(other)) continue
      throw new Error(
        `basalt-ui: controls "${id}": widget id "${widget}" is also declared by "${other}", ` +
          `and both stores are mounted at once, so both write "w.${widget}.<field>". ` +
          'Rename the widget in one of them; ids may repeat only across stores on sibling routes.',
      )
    }
  }
}

/** @internal Tests only; see `resetControlsOwnersForTests`. */
export function resetWidgetOwnersForTests(): void {
  widgetOwners.clear()
}

const noInherited = (): readonly [unknown, () => void] => [undefined, () => {}]

/** A bound handle as it is; an owned spec as a source with its own key, no inherited value and its own options. */
function runtimeSource(declared: WidgetField, key: string): RuntimeSource | undefined {
  if ('useValue' in declared) return declared as RuntimeSource
  const own = declared as OwnWidgetField
  if (own.lane?.remember === true) {
    throw new Error(
      'basalt-ui: controls widget field "' +
        key +
        '" takes no "remember": its "w." param overrides ' +
        'what the widget inherits. Put "remember" on a page or global field and bind that.',
    )
  }
  if (own.lane?.url !== true || typeof own.fallback === 'function') return undefined
  return {
    kind: own.kind,
    key,
    useValue: noInherited,
    url: true,
    codec: own.codec,
    options: optionsOf(own),
    label: (value, locale) => labelOf(own, value, locale),
    fallback: own.fallback,
    bounds: own.bounds,
    owned: true,
  }
}

/**
 * The codec a binding reads and writes. A single-param kind shares its source's codec (it takes the
 * key per call); a range is rebuilt from the source's presets, with its three params under the widget
 * key, so a bound global's own `from` and `to` never leak into the card.
 */
function codecFor(source: RuntimeSource, key: string): Codec<unknown> {
  if (source.kind !== 'range') return source.codec
  const values = (source.options ?? []).map((option) => String(option.value))
  return rangeCodec({
    presets: values.filter((value) => value !== 'custom'),
    custom: values.includes('custom'),
    params: { preset: key, from: `${key}.from`, to: `${key}.to` },
  }) as Codec<unknown>
}

function bindingsOf(ctx: WidgetContext): Binding[] {
  const out: Binding[] = []
  const fail = (message: string): never => {
    throw new Error(`basalt-ui: controls "${ctx.id}": ${message}`)
  }
  if (ctx.widgets === undefined) return out
  if (ctx.scope !== 'page') fail('widgets belong on a page store, not a global')
  for (const [widget, fields] of Object.entries(ctx.widgets)) {
    if (!SEGMENT_RE.test(widget)) fail(`widget id "${widget}" is not a plain identifier`)
    const names = Object.keys(fields)
    for (const field of names) {
      const declared = fields[field] as WidgetField | undefined
      if (!SEGMENT_RE.test(field))
        fail(`widget field "${widget}.${field}" is not a plain identifier`)
      const key = `w.${widget}.${field}`
      const source = declared === undefined ? undefined : runtimeSource(declared, key)
      if (source === undefined || !WIDGET_KINDS.includes(source.kind) || source.url === false) {
        fail(`widget field "${widget}.${field}" must bind a URL handle or own a URL field`)
      }
      const runtime = source as RuntimeSource
      const codec = codecFor(runtime, key)
      out.push({ widget, field, key, source: runtime, codec, params: codec.params(key) })
    }
  }
  // A redefinition under the same id (HMR, a test) replaces its own claims.
  for (const [widget, owners] of widgetOwners) {
    owners.delete(ctx.id)
    if (owners.size === 0) widgetOwners.delete(widget)
  }
  for (const widget of new Set(out.map((b) => b.widget))) {
    const owners = widgetOwners.get(widget) ?? new Set<string>()
    owners.add(ctx.id)
    widgetOwners.set(widget, owners)
  }
  return out
}

/** The decoded override of one binding from a raw or validated search; `undefined` when absent or invalid. */
function overrideOf(binding: Binding, search: Raw): unknown {
  return binding.codec.decode(binding.key, search)
}

function widgetHandle(binding: Binding, io: StoreIo): WidgetHandle<unknown> {
  const { source, key, widget, field, codec, params } = binding
  const encode = (value: unknown): Raw => codec.encode(key, value)
  const useValue = (): [unknown, (value: unknown) => void] => {
    const router = io.useRouter()
    const override = io.useSelect((search) => overrideOf(binding, search), true)
    const [inherited] = source.useValue()
    return [
      resolveWidget(override, inherited, source.fallback).value,
      (next) => {
        if (source.kind === 'range' && !writableRange(next as RangeValue)) return
        const live = overrideOf(binding, io.liveSearch(router))
        if (live !== undefined && codec.equals(live, next)) return
        io.write(router, encode(next))
      },
    ]
  }
  return {
    scope: 'widget',
    key,
    kind: source.kind,
    options: (source.options ?? []) as WidgetHandle<unknown>['options'],
    // The source's labels, so a control reads a lazy `.labels()` entry at the provider's locale.
    ...(source.label !== undefined && { label: source.label }),
    widget,
    field,
    codec,
    get fallback() {
      return source.fallback
    },
    bounds: source.bounds,
    history: 'replace',
    url: true,
    params,
    useValue,
    useSource: () => {
      io.useRouter()
      const override = io.useSelect((search) => overrideOf(binding, search), true)
      const [inherited] = source.useValue()
      // An owned field overrides nothing: no `Local` cue and no reset to a global.
      if (source.owned === true) return { source: 'own', inherited: undefined }
      const resolved = resolveWidget(override, inherited, source.fallback)
      return { source: resolved.source, inherited: resolved.inherited }
    },
    clear: () => io.unset(params),
    get isDefault() {
      return overrideOf(binding, io.currentSearch()) === undefined
    },
    link: (value) => ({ search: encode(value), replace: true, resetScroll: false }),
  }
}

/** `useOverrides()` over the store's bindings. */
function overridesFor(bindings: readonly Binding[], io: StoreIo): () => Overrides {
  const allKeys = bindings.flatMap((binding) => binding.params)
  const widgetOf = new Map(bindings.map((binding) => [binding.key, binding.widget]))
  const clearAll = (): void => io.unset(allKeys)
  const none: Overrides = { keys: [], widgets: [], clearAll }
  if (bindings.length === 0) return () => none
  return () => {
    io.useRouter()
    const keys = io.useSelect(
      (search) => bindings.filter((b) => overrideOf(b, search) !== undefined).map((b) => b.key),
      true,
    )
    const widgets = [...new Set(keys.map((k) => widgetOf.get(k) as string))]
    return { keys, widgets, clearAll }
  }
}

/** The widget-aware validator: widget keys that decode are part of the validated search. */
function withWidgetKeys(store: WidgetStore, bindings: readonly Binding[]): void {
  if (bindings.length === 0) return
  const base = store.validateSearch
  const brand = base[BRAND]
  const parseWidgets = (raw: Raw): Raw => {
    const out: Raw = {}
    for (const binding of bindings) {
      const value = overrideOf(binding, raw)
      if (value === undefined) continue
      for (const [param, written] of Object.entries(binding.codec.encode(binding.key, value))) {
        if (written !== undefined) out[param] = written
      }
    }
    return out
  }
  const own = (raw: Raw): Raw => ({
    ...(base['~standard'].validate(raw) as { value: Raw }).value,
    ...parseWidgets(raw),
  })
  const validateSearch = brandedValidator(brand, own)
  store.validateSearch = validateSearch as never
  store.extend = ((schema: Parameters<typeof extendValidator>[1]) =>
    extendValidator(validateSearch as never, schema)) as never
}

/** Whether `handle` is one of the store's own, a field or a widget field: what `useReset` takes. */
export function ownsHandle(fields: object, store: object, handle: unknown): boolean {
  const cards = Object.values((store as { widget?: Record<string, object> }).widget ?? {})
  return [fields, ...cards].some((group) => Object.values(group).includes(handle))
}

/** Attaches `widget` and `useOverrides` to a finished store and widens its validator. */
export function attachWidgets<S extends WidgetStore>(store: S, ctx: WidgetContext): S {
  const bindings = bindingsOf(ctx)
  const widget: Record<string, Record<string, WidgetHandle<unknown>>> = {}
  for (const binding of bindings) {
    ;(widget[binding.widget] ??= {})[binding.field] = widgetHandle(binding, ctx.io)
  }
  withWidgetKeys(store, bindings)
  store.widget = widget
  store.useOverrides = overridesFor(bindings, ctx.io)
  return store
}
