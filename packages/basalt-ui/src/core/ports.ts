/**
 * Ports: the structural types that replace sideways imports between layers
 * (docs/v3/ARCHITECTURE.md section 1). Types only, no value symbols.
 */
import type { ComponentProps, FC, KeyboardEvent, ReactElement, ReactNode } from 'react'
import type { FocusSource } from './focus-store'

/** Closed tone vocabulary shared by `Status`, `MeterZone` and the composites. */
export type Tone = 'good' | 'warn' | 'bad' | 'info' | 'accent' | 'neutral'

// ---- Phases and frames (charts-cards-kanban 4) --------------------------------------------

/** `'empty'` is derived from `Empty`, never an input: it cannot lack a cause. */
export type Phase =
  | 'ready'
  | 'loading'
  | 'stale'
  /** Kept data after a failed refresh: the body draws, the head says how old it is (`dataAt`) and why (`message`). */
  | { tag: 'stale'; dataAt?: number | Date; message?: string }
  | { tag: 'error'; kind?: 'forbidden' | 'not-found'; retry?: () => void; message?: string }

/** Structural TanStack Query result; no Query import. A `status` of 403/404 on `error` sets `kind`. */
export type QueryStateLike = {
  isPending: boolean
  isError: boolean
  isRefetchError?: boolean
  isPlaceholderData?: boolean
  error: unknown
  refetch?: () => unknown
}

/** Geometry a composite owns and hands to a box slot. */
export type Box = { height: number | 'fill'; phase: 'ready' | 'stale' }

/** The composite owns the box at every phase; the slot only draws inside it. */
export type BoxSlot = (box: Box) => ReactNode

/**
 * A change against a base: the figure's delta pill. `polarity` names whether up is good, bad or neither,
 * which sets the tint; the sign of `value` sets the arrow.
 *
 * @useWhen a figure carries its change against a period, passed as `delta` on a stat card or a chart figure
 * @neverWhen the change is not a number the reader can act on (state it in `sub`) or no base exists
 * @instead StatCard, Status
 * @example
 * delta={{ value: '+12%', polarity: 'up-good', label: 'vs last week' }}
 */
export type Delta = {
  /** Printed as given, never scaled: `0.12` shows 0.12, not 12 %, so pass `'+12%'`; the sign sets the arrow. */
  value: number | string
  polarity: 'up-good' | 'up-bad' | 'neutral'
  label?: string
}

/**
 * The verdict a card shows: a tone and a word, the type of `StatCard status`.
 *
 * @useWhen a card states a state in one word with a tone (`status` on a stat card)
 * @neverWhen the state is a count or a sentence, or the row is a table cell (use `Status` from `basalt-ui/ui/status`)
 * @instead Status
 * @example
 * status={{ tone: 'warn', label: 'Degraded' }}
 */
export type Verdict = { tone: Tone; label: string }

export type MeterZone = { to: number; tone: Tone; label: string }

export type MeterSpec = {
  /** What the meter shows, in one sentence ("ROAS 4.3x against a 2.5x target"): its accessible name. */
  sentence: string
  value: number | null
  min?: number
  max: number
  zones?: readonly [MeterZone, MeterZone, ...MeterZone[]]
  format?: (v: number) => string
  /** Words after the value that name it on screen: "spent", "of 150 listed". */
  caption?: string
}

// ---- A list joined to a chart's focus -----------------------------------------------------

/** What a list row spreads to join a chart's focus: pointing at it focuses its item. */
export type ListFocusItem = {
  'data-focused'?: ''
  ref: (element: Element | null) => void
  onPointerEnter: () => void
  onPointerDown: () => void
  /** Present on a focus that pins (`useChartFocus` with `pinBy`): a row spreads it as its click. */
  onClick?: (event?: {
    readonly target: EventTarget | null
    readonly currentTarget: EventTarget | null
  }) => void
}

/**
 * The focus a kit list takes: the page's scope (`useFocusScope` from `basalt-ui/charts`) or a handle
 * (`useChartFocus`) that carries one. The store behind it is index-based, so the list contracts stay
 * free of `./charts`.
 */
export type ListFocus<T> = FocusSource<T>

// ---- Icons and links ----------------------------------------------------------------------

/** Structural icon: Lucide, Tabler, Phosphor and a hand-written SVG component all satisfy it. */
export type IconComponent = (props: {
  className?: string
  size?: number | string
  'aria-hidden'?: boolean | 'true' | 'false'
}) => ReactNode

/** Opaque product of `navTarget(linkOptions)`; only the `link` adapter opens it. */
export type NavTarget = { readonly __brand: 'NavTarget' }

/** A URL string that passed `externalHref(url)`: checked at runtime to leave the app. */
export type ExternalUrl = string & { readonly __brand: 'ExternalHref' }

/** A root-relative path that passed `inAppHref(path)`: an in-app route an app with no router names at runtime. */
export type InAppUrl = string & { readonly __brand: 'InAppHref' }

/**
 * A destination outside the route tree: a literal `https:`, `http:`, `mailto:` or `tel:` URL, a
 * `#fragment` on this page, or a runtime string branded by `externalHref(url)`. A root-relative path
 * (`'/runs'`) is none of these, so it does not compile: an in-app route is a `NavTarget`, or
 * `inAppHref(path)` where there is no route tree to check it against.
 */
export type ExternalHref =
  | `https://${string}`
  | `http://${string}`
  | `mailto:${string}`
  | `tel:${string}`
  | `#${string}`
  | ExternalUrl

/** What every link prop takes: a typed route (`navTarget(...)`), a URL that leaves the app or a branded in-app path. */
export type LinkHref = NavTarget | ExternalHref | InAppUrl

/**
 * Router-free link. Default is a plain `<a>` (a `NavTarget` has no plain form, so it renders without
 * a destination); `BasaltProvider link={routerDefaults().link}` installs the router `Link` for every
 * link prop. The adapter receives a prop's `LinkHref`, or an in-app path the framework built through
 * the router itself (a push field's entry, a stored favorite), so `href` is wider than any link prop.
 */
export type LinkComponent = (props: {
  href: string | NavTarget
  tabIndex?: number | undefined
  title?: string | undefined
  /** `path`: current while the path matches, whatever the search (a route `InnerNav` item under a filter). Default: path and search. */
  match?: 'path'
  className?: string
  'data-slot'?: string
  children?: ReactNode
  'aria-current'?:
    | 'page'
    | 'step'
    | 'location'
    | 'date'
    | 'time'
    | boolean
    | 'true'
    | 'false'
    | undefined
  'aria-label'?: string
  'aria-describedby'?: string | undefined
  onClick?: (event: never) => void
}) => ReactNode

// ---- Controls and forms (controls-url-state 5, state-persistence-forms 6) -----------------

/**
 * The only thing `./controls` sees of the router half. `clear()` unsets, never writes the fallback;
 * a `history: 'push'` URL field unsets as a push too (the close is an entry Back can leave), and
 * `clear({ replace: true })` overwrites the current entry instead (a cleanup, not a user close).
 */
export type ControlHandle<T> = {
  key: string
  kind: 'enum' | 'multi' | 'string' | 'number' | 'boolean' | 'range'
  options?: readonly { value: T; label: string }[]
  useValue(): [T, (v: T) => void]
  useSource(): { source: 'own' | 'inherited' | 'override'; inherited: T | undefined }
  clear(options?: { replace?: boolean }): void
  isDefault: boolean
}

/**
 * Opaque product of `filters(specs)` from `./controls`. Composites render it and never read
 * the specs; `count` lets a dev assertion cap inline controls without opening it. `Scope` is a
 * type-only brand `filters` sets from its specs, so a card slot (`ControlsSlot<'widget'>`)
 * rejects a slot built from a global or page spec; an unbranded slot (`filters.custom`,
 * `globalControls`) fits anywhere. In a pill home (`page-bar`, `section-header`) the slot renders
 * as `FilterSet`, so the measured fold and the phone's `Filters (n)` sheet apply (F2 amendment n12).
 */
export type ControlsSlot<Scope extends string = never> = {
  readonly kind: 'controls-slot'
  readonly count: number
  /**
   * The slot draws its own compact form (below `md`). The shell header keeps `globalControls` in
   * the row at every width then; without it the header hides the slot below `md`, as it hides any
   * row of controls that has no narrow form.
   */
  readonly compact?: boolean
  /**
   * The slot's node. The shell header passes the route it draws on, so a spec with `when` can hide
   * there; a slot drawn elsewhere takes none and draws every spec.
   */
  render(route?: { pathname: string }): ReactNode
} & ([Scope] extends [never] ? unknown : { readonly scope?: Scope })

export type FieldLike<T> = {
  state: { value: T; meta: { errors: unknown[] } }
  handleChange(v: T): void
  handleBlur(): void
}

export type FormLike<V> = {
  /** `errors` are form-level. */
  state: {
    values: V
    isSubmitting: boolean
    canSubmit: boolean
    errors: unknown[]
    /** True once a value differs from its default; TanStack Form sets it. Read by `FormFooter`'s status. */
    isDirty?: boolean
  }
  /** Stays the server value under `keepDefaultValues`. */
  options: { defaultValues?: V }
  store: { subscribe(cb: () => void): { unsubscribe(): void } }
  reset(values: V, o?: { keepDefaultValues?: boolean }): void
}

// ---- Storage and saved views (state-persistence-forms 6, data-table 4) --------------------

/** Sync only: an async backend preloads before the first render. */
export type StorageLike = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
  subscribe?(cb: (key: string | null) => void): () => void
}

/**
 * `S` is the table state the table concept supplies (`View<TableState>`), kept generic so
 * L1 imports nothing from `src/table`.
 */
export type ViewStore<S = unknown> = {
  list(table: string): Promise<{ id: string; name: string; state: S }[]>
  save(table: string, v: { id: string; name: string; state: S }): Promise<void>
  remove(table: string, id: string): Promise<void>
}

// ---- Hosts (shell-nav-router 3.2) ---------------------------------------------------------

/**
 * The ordered records a panel was opened from: `ids` in the opener's order, `id` the one shown, and
 * `onStep` swaps the panel to another of them. A panel draws previous and next from it, disabled at
 * the ends.
 */
export type RecordSequence = {
  readonly ids: readonly string[]
  readonly id: string
  onStep(id: string): void
}

/**
 * What a detail host shows. The default host is a sheet, a `Peek` under `AppShell`; `PageAside`
 * hosts it inside `AppShell`. `records` lets the host step through the opener's rows.
 */
export type DetailEntry = { title: string; body: BoxSlot; records?: RecordSequence }

export type DetailHost = {
  readonly isOpen: boolean
  show(entry: DetailEntry): void
  hide(): void
}

/** Region a page claims in the frame. Without a provider each region renders inline, sticky. */
export type PageRegion = 'actions' | 'breadcrumb' | 'aside' | 'title'

/** Context value `AppShell` supplies to `PageBar` and `PageAside`. A claim returns its release. */
export type PageHost = {
  claim(region: PageRegion, node: ReactNode, id: string): () => void
  setBarHeight(px: number): void
}

// ---- Virtualisation (data-table 4) --------------------------------------------------------

export type VirtualItem = { index: number; key: string | number; start: number; size: number }

/**
 * Supplied by `VirtualList` from `ui/virtual-list`, so no composite `.d.ts` names `ui/*` and
 * `./table` needs no virtual peer. `keepIndex` is always rendered (the focused row).
 */
export type VirtualLike = (props: {
  count: number
  estimateSize(index: number): number
  getItemKey(index: number): string | number
  keepIndex?: number
  overscan?: number
  children(items: readonly VirtualItem[], totalSize: number): ReactNode
}) => ReactElement | null

/** Attributes the table puts on the `<table>` or `<tbody>` its virtual port renders. */
export type TableVirtualElementProps<E extends 'table' | 'tbody'> = Omit<
  ComponentProps<E>,
  'className' | 'ref' | 'children'
> & {
  [name: `data-${string}`]: string | undefined
  className?: string
}

/**
 * What `DataTable virtual` calls: the table as its rows' scroller (`spacer: 'tr'` with the head and
 * the element attributes), and a board column as a plain list, which passes none of those. A
 * component that renders rows only drops the table's head, so pass `VirtualList` or a wrapper that
 * forwards every prop to it.
 */
export type TableVirtualLike = (
  props: Parameters<VirtualLike>[0] & {
    className?: string
    spacer?: 'tr'
    columns?: number
    head?: ReactNode
    tableProps?: TableVirtualElementProps<'table'>
    bodyProps?: TableVirtualElementProps<'tbody'>
    role?: 'region'
    'aria-label'?: string
    tabIndex?: 0
    onKeyDown?(event: KeyboardEvent<HTMLElement>): void
  },
) => ReactElement | null

/** The data a drag carries and a drop target names: flat, so it survives any engine. */
export type DragData = Readonly<Record<string, string | number>>

/** Which half of a target the pointer is over: the drop lands before or after it. */
export type DragEdge = 'before' | 'after'

/**
 * Supplied by `drag` from `ui/sortable-list`, so `./cards` names no drag library and needs no
 * peer. Each call registers one element and returns its cleanup. `item` makes an element
 * draggable (by `handle` when given; `tilt` draws the preview as a tilted copy) and reports its
 * own drag; `target` reports the edge the pointer is over, `null` on leave (the upper half is
 * `before`, the left half when the target's data names `axis: 'x'`); `watch` gets every finished
 * drag with its innermost target, `null` when it was dropped on none.
 */
export type DragLike = {
  item(o: {
    element: HTMLElement
    handle?: HTMLElement | undefined
    data: DragData
    tilt?: boolean | undefined
    onDrag?(dragging: boolean): void
  }): () => void
  target(o: {
    element: HTMLElement
    data: DragData
    onHover?(edge: DragEdge | null): void
  }): () => void
  watch(o: {
    onStart?(source: DragData): void
    onDrop(drop: { source: DragData; target: DragData | null; edge: DragEdge | null }): void
  }): () => void
}

// ---- Realtime views (live-realtime 3) -----------------------------------------------------

export type ChannelStatus =
  | 'idle'
  | 'connecting'
  | 'live'
  | 'retrying'
  | 'unauthorized'
  | 'failed'
  | 'done'

export type ConnectionView = {
  state: 'live' | 'polling' | 'offline'
  stream: 'none' | ChannelStatus
  online: boolean
  reachable: boolean
  lastFrameAt?: number
  lastUpdatedAt?: number
}

export type FreshnessView = {
  fetch: 'fresh' | 'stale' | 'paused' | 'error' | 'none'
  source?: 'fresh' | 'stale' | 'absent'
  /** The upstream timestamp (epoch ms) behind `source`, when the reader found one. */
  sourceAt?: number
  /**
   * `RefreshButton` props: `onSync` invalidates the keys; `error` is the failing query's message;
   * `dataAt` is `sourceAt` and `dataStale` is true when `source` is `'stale'`.
   */
  button: {
    syncing: boolean
    lastCompletedAt?: number
    onSync(): void
    error?: string
    dataAt?: number
    dataStale?: boolean
  }
}

// ---- Catalog (ai-mdx 4) -------------------------------------------------------------------

/**
 * Structural so `./testing` (L5) imports nothing from `src/ai` (L4). `Block` renders a spec in a
 * phase (every `defineCatalog` product has one); a block's `limits` default to the catalog's.
 */
export type CatalogLike = {
  validate(x: unknown): { ok: true; block: unknown } | { ok: false; error: string }
  blocks: readonly {
    name: string
    props: unknown
    sample: readonly unknown[]
    limits?: { maxBytes: number; maxDepth: number }
    textKeys?: readonly string[]
  }[]
  discriminator?: string
  Block?: FC<{ spec: unknown; phase: Phase }>
}

// ---- Control binding (reach-controls) ----------------------------------------------------

/** What every binding carries beside its value: the home's blur, name and state. */
type BindingState = {
  onBlur?(): void
  'aria-invalid'?: true
  required?: true
  disabled?: true
}

/** The control's accessible name, always one of the two: a text label, or the id of an element label. */
type BindingName =
  | { 'aria-label': string; 'aria-labelledby'?: never }
  | { 'aria-labelledby': string; 'aria-label'?: never }

/**
 * What a control home hands its control: the value and its change handler (`checked` and
 * `onCheckedChange` for a boolean), the blur, the name and the state. A shipped control takes it
 * spread (`<Input {...bind} />`); a control whose value type is not `T` does not compile. A control
 * that empties itself (a cleared select or number field) writes `null` at runtime; give its field a
 * nullable type.
 */
export type ControlBinding<T> = BindingState &
  BindingName &
  ([T] extends [boolean]
    ? { checked: T; onCheckedChange(next: T): void }
    : { value: T; onValueChange(next: T | null): void })

/** The control height a home asks for. */
export type ControlSize = 'sm' | 'md'

/** What a home tells a declared kind beside the binding. */
export type ControlKindContext<T> = {
  /** The spec's label: name the input with it. */
  label: string
  size: ControlSize
  /** Layout only: the width the home gives the control. */
  className: string
  /** The spec's options, else the handle's, with their facet counts. */
  options: readonly { value: T; label: string }[]
  /** Unsets the field (`handle.clear()`). */
  clear(): void
}

/** A control kind an app declares once with `defineControlKind`; `filter(..., { as: kind })` draws it. */
export type ControlKind<T> = {
  readonly kind: 'control-kind'
  readonly id: string
  render(binding: ControlBinding<T>, context: ControlKindContext<T>): ReactNode
  /** The text a pill prints beside the label; an empty string leaves the pill its label alone. */
  valueText?(value: T, context: Pick<ControlKindContext<T>, 'label' | 'options'>): string
}
