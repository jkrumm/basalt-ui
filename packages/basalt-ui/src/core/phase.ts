import type { Action } from './action'
import type {
  BoxSlot,
  ControlHandle,
  ControlsSlot,
  Delta,
  IconComponent,
  LinkHref,
  Phase,
  QueryStateLike,
  Tone,
  Verdict,
} from './ports'
import { askedShot, FORCED_EMPTY, FORCED_ERROR } from './shot-flag'
import type { ShotPhase } from './shot-flag'

/** A card action: a link or a handler, never both (`CardTarget` in the cards contract). */
export type CardAction = { label: string } & ({ href: LinkHref } | { onClick: () => void })

/** The `menu` prop: action data the frame draws as its menu, one `Action` per entry. Min 2 entries; one action is a plain button. */
export type CardMenu = readonly [Action, Action, ...Action[]]

/**
 * The measured-empty state. It cannot lack a cause. `filtered` is the no-results case under active
 * filters: it renders Clear filters instead of `action`.
 *
 * Every frame given a query as its `phase` reads `empty` by one rule (`settledEmpty`), once the
 * query settled with data: `when(data)` decides when it is given, so a result that is an object, or
 * rows the page derived from it, says when it is empty (`when: (data) => data.runs.length === 0`,
 * `when: () => rows.length === 0`); else an `empty` with `filtered` holds as given, since the page
 * measured what its filters left; else array data is empty at length 0, so for array data the empty
 * can be passed unconditionally; else the data is an object and cannot measure itself, so the empty
 * does not hold and a development warning names the frame. A frame given a `Phase` or no phase has
 * no data to read: `empty` applies whenever it is set, or, with a `when`, when `when(undefined)` holds
 * (`when: () => rows.length === 0`).
 *
 * @useWhen a frame's query settled with no rows and the card must say why and what to do next
 * @neverWhen the query is pending or failed (pass the phase) or the card is merely short of data
 * @instead EmptyState
 * @example
 * empty={{ cause: 'No deploys in this range', action: { label: 'Widen range', onClick: widen } }}
 */
export type Empty = {
  cause: string
  action?: CardAction
  filtered?: { reset: () => void }
  when?(data: unknown): boolean
}

/** The phase half of every frame's props; `empty` wins once the query settled. */
export type FrameState = {
  phase?: Phase | QueryStateLike | undefined
  empty?: Empty | null | undefined
}

/**
 * One labelled fact in a footer. `value` is data, never a node, so every card formats alike.
 *
 * @useWhen a card footer states a fact beside its figure: a source, a time, an id
 * @neverWhen the text is the card's headline figure or a sentence (use `value` or `sub`)
 * @instead Facts, CardFooter
 * @example
 * { label: 'Updated', value: '14:02', mono: true }
 */
export type Fact = {
  label: string
  /** `null` is a value that is not there: a muted dash, never zero. Give a `reason` when the reader will ask why. */
  value: string | number | null
  /** The value is a time or an id: drawn in the mono face with tabular numerals. */
  mono?: boolean | undefined
  /** Why a `null` value is missing, one short phrase (`Not reported by this host`): the dash gets a glyph that opens it. Ignored while the frame loads, failed or is empty. */
  reason?: string | undefined
  /** What the label means, one or two sentences: a glyph after the label opens it. */
  info?: string | undefined
}

/**
 * Capped at 2; `null` or `undefined` drops one, so a conditional fact type-checks without a hole.
 *
 * @useWhen a card's `footer` prop takes one or two facts
 * @neverWhen a card needs three facts or a node in the footer (cut a fact: the footer holds two)
 * @instead CardFooter
 * @example
 * footer={[{ label: 'Source', value: 'CI' }, stale ? { label: 'Age', value: '2 h' } : null]}
 */
export type FootFacts = readonly [Fact | null | undefined, (Fact | null | undefined)?]

/** A series color: the pair a scheme switch picks from. */
export type LegendColor = { light: string; dark: string }

/**
 * A legend entry: the key of a series, or of a mark a page draws through the seam (no fake series).
 * One declaration for `./charts` (`ChartCard legend`) and `./cards` (`DataPanel legend`, `BarList
 * series`), so one array types both. Its swatch is a series `color` (a `{ light, dark }` pair) or, for
 * a mark drawn in a status tone (a table row's bar by `rowTone`), that `tone`; exactly one of the two.
 */
export type LegendEntry = {
  key: string
  label: string
  /**
   * `dot` is a filled dot, `ring` a hollow one; a `mark: 'dot'` series legends as `dot`. `bar` is a
   * filled square and `hollow` an outlined one: the keys of marks a page draws through the seam.
   */
  swatch?: 'solid' | 'dashed' | 'dot' | 'ring' | 'bar' | 'hollow'
  failed?: boolean
  /** The entry's reading, drawn after its label in tabular figures: a count (`Healthy 10`) or a total. */
  value?: string | number | undefined
} & ({ color: LegendColor; tone?: undefined } | { tone: Tone; color?: undefined })

const TONE_COLOR: Record<Tone, string> = {
  good: 'var(--basalt-good)',
  warn: 'var(--basalt-warn)',
  bad: 'var(--basalt-bad)',
  info: 'var(--basalt-info)',
  accent: 'var(--basalt-brand-fill)',
  neutral: 'var(--basalt-ink-muted)',
}

/** The color a tone draws in, the one a legend entry by `tone` and a table row's bar share. */
export function toneColor(tone: Tone): string {
  return TONE_COLOR[tone]
}

/** The `{ light, dark }` pair an entry draws in: its `color`, or its `tone`'s variable for both schemes. */
export function legendColor(entry: Pick<LegendEntry, 'color' | 'tone'>): LegendColor {
  if (entry.color !== undefined) return entry.color
  const value = toneColor(entry.tone ?? 'neutral')
  return { light: value, dark: value }
}

/**
 * A line of facts: one string, or two or more facts the frame joins with the separator dot
 * (`18 SLOs · 5 exhausted`). The dot is the frame's, never typed into a string.
 */
export type FrameFacts = string | readonly [string, ...string[]]

/**
 * The chip beside a frame's title: a word in a tone, with a leading dot or icon. Data, never a node.
 *
 * @example
 * badge={{ label: 'Alert 2.30 ETH', icon: Bell }}
 */
export type FrameBadge = {
  label: string
  tone?: Tone | undefined
  icon?: IconComponent | undefined
  dot?: boolean | undefined
}

/**
 * A frame's headline figure: the value with its unit and delta, the readout line (status and period),
 * a label above it and a line of small facts under it. `ChartCard`'s `figure` and `CardFigure`.
 */
export type FrameFigure = {
  value: number | string | null
  unit?: string | undefined
  delta?: Delta | undefined
  period?: string | undefined
  /** The period is a time or an id: drawn in the mono face with tabular numerals. */
  periodMono?: boolean | undefined
  status?: Verdict | undefined
  /** What the value is, above it (`Lowest ask`): a label, never the card's title again. */
  label?: string | undefined
  /** Small facts under the figure, joined by the separator dot (`$7,854.63 · Top bid 2.355 ETH`). */
  facts?: FrameFacts | undefined
}

/**
 * One entry of a frame's `info`: a paragraph of plain words, or a paragraph that ends with a link
 * (`Read more in the language guide`). The link draws through the provider's link, inside the panel.
 *
 * @useWhen an info paragraph points to a longer explanation, a guide or a definition elsewhere
 * @neverWhen the words alone explain the figure (a plain string entry)
 * @instead FrameHead
 * @example
 * { text: 'A held signal waits for a person.', href: 'https://example.com/guide', label: 'Read more' }
 */
export type InfoEntry = string | { text: string; href: LinkHref; label: string }

/** The header every frame shares. An `undefined` field is an absent one. */
export type FrameHead = {
  title: string
  /** A context line under the title: a string, or facts joined by the separator dot. */
  subtitle?: FrameFacts | undefined
  icon?: IconComponent | undefined
  /** The definition behind the glyph: a string, or one paragraph per entry (a definition, its parts, its context); an entry may end with a link. */
  info?: string | readonly InfoEntry[] | undefined
  /** The title is a heading of this level: `3` by default; a card under a section titled `h2` keeps `3`, one under an `h3` takes `4`. */
  headingLevel?: 2 | 3 | 4 | undefined
  /** The chip beside the title. */
  badge?: FrameBadge | undefined
}

/** A boolean field handle, the state a header toggle or check reads and writes. */
export type BooleanHandle = Pick<ControlHandle<boolean>, 'key' | 'useValue'>

/**
 * A header button: one `Action` (a handler or a link), drawn with its label, or as an icon alone with
 * `display: 'icon'` (the label is then its accessible name). One action of a head may be `primary`.
 */
export type HeadButton = Action & {
  kind?: 'button' | undefined
  display?: 'label' | 'icon' | undefined
  primary?: boolean | undefined
}

/** A pressed-state button bound to a boolean handle (`Trend line`, `Compare`). */
export type HeadToggle = {
  kind: 'toggle'
  id: string
  label: string
  icon?: IconComponent | undefined
  handle: BooleanHandle
}

/** One row of a check menu. */
export type HeadCheck = { label: string; handle: BooleanHandle }

/** A button that opens a menu of checks, each bound to a boolean handle (a `Display` menu). */
export type HeadChecks = {
  kind: 'checks'
  id: string
  label: string
  icon?: IconComponent | undefined
  items: readonly [HeadCheck, ...HeadCheck[]]
}

export type HeadAction = HeadButton | HeadToggle | HeadChecks

/**
 * The header's buttons: one to three. A fourth does not compile. At most one is a toggle and one a
 * check menu; the dev build asserts both.
 *
 * @useWhen a card offers a verb beside its title: Export, New, Alert, a Display menu
 * @neverWhen the verb acts on a row (a row action) or there are more than three (the rest go in `menu`)
 * @example
 * actions={[{ id: 'export', label: 'Export', icon: Download, run: exportRows }, { id: 'new', label: 'New SLO', icon: Plus, primary: true, href: '/slos/new' }]}
 */
export type HeadActions = readonly [HeadAction, HeadAction?, HeadAction?]

/**
 * The header's controls: a card slot of one or two controls. A third does not compile; more filters go
 * in the toolbar, which is uncapped.
 */
export type HeadControls = ControlsSlot<'widget'> & { readonly count: 1 | 2 }

/**
 * A footer status line: facts joined by the separator dot on the start side, and one fact at the end
 * (`Showing 18 of 18 · 2 muted` ... `Evaluated 14:20`).
 */
export type FootLine = { line: FrameFacts; end?: Fact | undefined }

/** A frame footer: at most two facts, or one status line. */
export type FrameFooter = FootFacts | FootLine

/**
 * One stat of a frame's strip: a label, the figure with its unit, a delta and one sub line. It shares
 * the frame's phase, so it has none of its own.
 *
 * @example
 * { label: 'Spend', value: '$643.6K', sub: '76% of $846K budget' }
 */
export type StripStat = {
  label: string
  /** `null` prints a muted dash: absent, never zero. */
  value: number | string | null
  unit?: string | undefined
  delta?: Delta | undefined
  sub?: string | undefined
  /** The sub line is a time or an id: the mono face with tabular numerals. */
  subMono?: boolean | undefined
  /**
   * A chart under the figure and the sub line, in a 24 px box: an outcome bar, a sparkline, a meter.
   * Called only while the frame shows its data; every phase holds the box once any stat has one.
   */
  chart?: BoxSlot | undefined
}

/** A frame's stat strip: two or more stats in one row, hairline-divided, inside the inset. */
export type FrameStrip = readonly [StripStat, StripStat, ...StripStat[]]

/**
 * Counted tabs, built by `frameTabs(filter(handle, label, { facets }))`: the spec's options as line tabs,
 * each with its facet count. Opaque, so a handle of any option type fits one frame prop.
 */
export type FrameTabs = {
  readonly kind: 'frame-tabs'
  readonly label: string
  readonly options: readonly {
    readonly value: string
    readonly label: string
    readonly count?: number | undefined
  }[]
  /** An option's label at a locale, from a field handle whose `.labels()` may be lazy: the row reads it with the provider's. */
  readonly labelAt?: ((value: string, locale: string) => string) | undefined
  useValue(): readonly [string, (value: string) => void]
}

/**
 * Counted tiles, built by `frameTiles(filter(handle, label, { facets }), …)`: one pressable tile per option of
 * an enum or multi handle, with its tone, count, share of the total and note. Opaque, so a handle of any
 * option type fits one frame prop. `useValue` is a hook: the pressed values and a toggle that presses a tile or,
 * on the pressed one, clears the handle (a multi keeps the other members).
 */
export type FrameTiles = {
  readonly kind: 'frame-tiles'
  readonly label: string
  readonly options: readonly {
    readonly value: string
    readonly label: string
    readonly tone: Tone
    /** `undefined` when the spec carries no facets: the tile draws a dash and no share. */
    readonly count: number | undefined
    readonly note?: string | undefined
  }[]
  /** An option's label at a locale, from a field handle whose `.labels()` may be lazy: the row reads it with the provider's. */
  readonly labelAt?: ((value: string, locale: string) => string) | undefined
  useValue(): readonly [readonly string[], (value: string) => void]
}

/**
 * A chart pane beside a frame's body: its own small head with one button, a legend and a chart box.
 * From the wide class it sits right of the body; narrower, under it. The page links it to the body's
 * focus with one `useChartFocus`; the focused item's reading goes in `readout`, the one line of the
 * head a hover may change. In the panel's empty phase the pane holds its box and says nothing (the
 * panel says the cause); its error names the pane ("Could not load “Budget index”.").
 *
 * @example
 * pane={{ title: 'Budget index', subtitle: 'Worst first', readout: focus.readout('', (r) => `${r.name} ${r.left}`), chart: (box) => <CartesianChart … /> }}
 */
export type FramePane = {
  title: string
  /** Fixed words under the title; never a reading that follows focus (that is `readout`). */
  subtitle?: FrameFacts | undefined
  /**
   * The focused item's reading (`focus.readout`), one line at the end of the subtitle's row that holds
   * its box at every length: the text changes on a hover, never the head. Held empty before ready.
   */
  readout?: string | undefined
  /** The readout is a time or an id: the mono face with tabular numerals. */
  readoutMono?: boolean | undefined
  action?: HeadButton | undefined
  legend?: readonly LegendEntry[] | undefined
  chart: BoxSlot
}

/** The six states `data-phase` prints. */
export type PhaseTag = 'ready' | 'loading' | 'offline' | 'stale' | 'error' | 'empty'

export type ErrorKind = 'forbidden' | 'not-found'

/** What a stale frame knows about its kept data: when it was read (epoch ms) and why no newer one came. */
export type Kept = { refreshFailed: boolean; dataAt?: number; message?: string }

/** The stale data a frame's head speaks for, when it has an age or a cause to say; else undefined. */
export function keptOf(resolved: ResolvedPhase): Kept | undefined {
  if (resolved.tag !== 'stale') return undefined
  return resolved.dataAt === undefined && resolved.message === undefined ? undefined : resolved
}

/** What a frame renders. `body` is true exactly when the box slot may be called. */
export type ResolvedPhase =
  | { tag: 'ready'; body: true }
  | ({ tag: 'stale'; body: true } & Kept)
  | { tag: 'loading'; body: false }
  | { tag: 'offline'; body: false }
  | { tag: 'empty'; body: false; empty: Empty }
  | {
      tag: 'error'
      body: false
      kind?: ErrorKind
      message?: string
      /** `message` is the text of a failed query's `Error`, not a sentence the page wrote: a group never prints it. */
      raw?: true
      retry?: () => void
    }

/**
 * A TanStack query result also carries fields `QueryStateLike` does not name (the port is frozen),
 * read here as optional extras. A `paused` fetch with no data waits for the connection, not for the
 * server. A query that never loaded drops its `error` and goes back to pending on every refetch;
 * `errorUpdatedAt` alone still says it failed.
 */
type QueryResultLike = QueryStateLike & {
  fetchStatus?: 'fetching' | 'paused' | 'idle'
  errorUpdatedAt?: number
  dataUpdatedAt?: number
}

/** The age and cause of kept data, each only where known. */
const keptFields = (at: number | Date | undefined, message: string | undefined) => ({
  ...(at !== undefined && Number(at) > 0 && { dataAt: Number(at) }),
  ...(message !== undefined && message !== '' && { message }),
})

/**
 * The last failure of each query observer, by its stable `refetch`: the retry drops the error from
 * the result, and the frame has to go on printing it. `at` keeps one query key's error off the next.
 */
const lastFailure = new WeakMap<() => unknown, { at: number; error: unknown }>()

/** A never-loaded query that is retrying, read as the failure it still is. Any other input is as given. */
function held(phase: QueryResultLike): QueryResultLike {
  const at = phase.errorUpdatedAt ?? 0
  if (at === 0) return phase
  const { refetch } = phase
  if (phase.isError) {
    if (refetch !== undefined) lastFailure.set(refetch, { at, error: phase.error })
    return phase
  }
  // A retry paused for lack of a connection is no retry: the frame says Offline.
  if (!phase.isPending || phase.fetchStatus === 'paused') return phase
  const last = refetch === undefined ? undefined : lastFailure.get(refetch)
  // A frame that mounted during the retry never saw the error: it says it failed, with no message.
  const error = last?.at === at ? last.error : null
  return { ...phase, isPending: false, isError: true, isRefetchError: false, error }
}

const isQueryState = (phase: Phase | QueryStateLike): phase is QueryStateLike =>
  typeof phase === 'object' && 'isPending' in phase

/** A structural `status` of 403 or 404 on the error picks the kind; `forbidden` never retries. */
function kindOf(error: unknown): ErrorKind | undefined {
  if (typeof error !== 'object' || error === null || !('status' in error)) return undefined
  if (error.status === 403) return 'forbidden'
  if (error.status === 404) return 'not-found'
  return undefined
}

type Base = Exclude<ResolvedPhase, { tag: 'empty' }>

const retryOfRefetch = new WeakMap<() => unknown, () => void>()

/**
 * One `retry` per query `refetch`, however often the card renders: frames fed one query result
 * hold the same function, so a group runs it once and frames can tell they share a source.
 */
export function retryOf(refetch: () => unknown): () => void {
  const known = retryOfRefetch.get(refetch)
  if (known !== undefined) return known
  const retry = (): void => {
    void refetch()
  }
  retryOfRefetch.set(refetch, retry)
  return retry
}

type Refetch = () => unknown

type RefetchSet = { refetch?: Refetch; next: WeakMap<Refetch, RefetchSet> }

const refetchSets: RefetchSet = { next: new WeakMap() }
const refetchOrder = new WeakMap<Refetch, number>()
let refetchCount = 0

const orderOf = (refetch: Refetch): number => {
  const known = refetchOrder.get(refetch)
  if (known !== undefined) return known
  refetchOrder.set(refetch, ++refetchCount)
  return refetchCount
}

/**
 * One `refetch` per set of queries, in any order and however often the card renders, so `retryOf`
 * keeps one `retry` per set. A set of one is that query's own `refetch`, shared with its frames.
 */
function refetchOf(results: readonly QueryResultLike[]): Refetch | undefined {
  const all = [...new Set(results.flatMap((r) => (r.refetch === undefined ? [] : [r.refetch])))]
  if (all.length < 2) return all[0]
  all.sort((a, b) => orderOf(a) - orderOf(b))
  let node = refetchSets
  for (const refetch of all) {
    const next = node.next.get(refetch) ?? { next: new WeakMap() }
    node.next.set(refetch, next)
    node = next
  }
  node.refetch ??= () => {
    for (const refetch of all) void refetch()
  }
  return node.refetch
}

/** The failure the one error frame speaks for: a 403 or a 404 outranks a message, a message nothing. */
function causeOf(failed: readonly QueryResultLike[]): unknown {
  const errors = failed.map((r) => r.error)
  return (
    errors.find((e) => kindOf(e) === 'forbidden') ??
    errors.find((e) => kindOf(e) === 'not-found') ??
    errors.find((e) => e instanceof Error) ??
    errors[0]
  )
}

/**
 * One query result for a part that several queries feed, so every `phase` prop takes it and page
 * code asks `phaseTag` what it shows. The first that applies wins: a first load that failed, offline (a paused
 * first load), loading, stale (a refresh that failed, or placeholder data), ready. Retry refetches
 * only the queries that failed. One query comes back as a frame reads it.
 *
 * With two or more, `data` is `{ each }`, the results in the order given, set once every query has
 * one: an `empty` needs its own `when` (or `filtered`), since no one array measures it.
 *
 * @useWhen a card, table or page summary draws from two or more queries and needs one phase
 * @neverWhen the frame has one query (pass it as it is) or each query has its own frame
 * @instead QueryState
 * @example
 * const pace = useQuery(paceQuery)
 * const quota = useQuery(quotaQuery)
 * <PageSummary phase={combineQueries(pace, quota)} sentence={sentence} />
 */
export function combineQueries(
  ...queries: readonly QueryStateLike[]
): QueryStateLike & { data?: unknown; fetchStatus?: 'fetching' | 'paused' | 'idle' } {
  const results = queries.map((query) => held(query as QueryResultLike))
  const [only] = results
  if (only !== undefined && results.length === 1) return only

  const tags = results.map((result) => resolveQuery(result).tag)
  const settled = { isPending: false, isError: false, error: null }
  const failed = results.filter((result) => result.isError)
  if (tags.includes('error')) {
    const refetch = refetchOf(failed)
    return {
      ...settled,
      isError: true,
      error: causeOf(results.filter((_, i) => tags[i] === 'error')),
      ...(refetch !== undefined && { refetch }),
    }
  }
  if (tags.includes('offline')) return { ...settled, isPending: true, fetchStatus: 'paused' }
  if (tags.includes('loading')) return { ...settled, isPending: true, fetchStatus: 'fetching' }

  const data = { each: results.map((result) => (result as { data?: unknown }).data) }
  const refetch = refetchOf(failed)
  if (failed.length > 0) {
    // The combined data is as old as its oldest failed part.
    const ages = failed.map((r) => r.dataUpdatedAt ?? 0).filter((at) => at > 0)
    return {
      ...settled,
      ...(ages.length > 0 && { dataUpdatedAt: Math.min(...ages) }),
      isError: true,
      isRefetchError: true,
      error: causeOf(failed),
      data,
      ...(refetch !== undefined && { refetch }),
    }
  }
  return { ...settled, isPlaceholderData: tags.includes('stale'), data }
}

/**
 * What a frame given this `phase` shows, for page code that words something of its own: the data is
 * on screen at `'ready'` and `'stale'`; `'loading'`, `'offline'` and `'error'` have none. Takes a
 * `Phase`, a query or the result of `combineQueries`. Never `'empty'`: that needs the frame's `empty`.
 *
 * @useWhen page code must know whether a query or a combined read shows data, to word a heading or a count
 * @neverWhen a part takes `phase` itself (pass it the query) or a region renders one result
 * @instead combineQueries, QueryState
 * @example
 * const read = combineQueries(pace, quota)
 * const tag = phaseTag(read)
 * const shows = tag === 'ready' || tag === 'stale'
 */
export function phaseTag(phase: Phase | QueryStateLike): Exclude<PhaseTag, 'empty'> {
  return resolveInput(phase).tag
}

function resolveInput(phase: Phase | QueryStateLike | undefined): Base {
  if (phase === undefined || phase === 'ready') return { tag: 'ready', body: true }
  if (phase === 'loading') return { tag: 'loading', body: false }
  if (phase === 'stale') return { tag: 'stale', body: true, refreshFailed: false }
  if (!isQueryState(phase)) {
    if (phase.tag === 'stale') {
      const kept = keptFields(phase.dataAt, phase.message)
      return { tag: 'stale', body: true, refreshFailed: kept.message !== undefined, ...kept }
    }
    return { tag: 'error', body: false, ...errorFields(phase) }
  }
  return resolveQuery(held(phase as QueryResultLike))
}

function resolveQuery(phase: QueryResultLike): Base {
  if (phase.isPending) {
    return phase.fetchStatus === 'paused'
      ? { tag: 'offline', body: false }
      : { tag: 'loading', body: false }
  }
  if (phase.isError && phase.isRefetchError === true) {
    // The data survives a failed refetch, so the card keeps drawing it and says it is old.
    const message = phase.error instanceof Error ? phase.error.message : undefined
    return {
      tag: 'stale',
      body: true,
      refreshFailed: true,
      ...keptFields(phase.dataUpdatedAt, message),
    }
  }
  if (phase.isError) {
    const { refetch } = phase
    const kind = kindOf(phase.error)
    return {
      tag: 'error',
      body: false,
      ...(kind !== undefined && { kind }),
      ...(phase.error instanceof Error && { message: phase.error.message, raw: true as const }),
      ...(refetch !== undefined && kind !== 'forbidden' && { retry: retryOf(refetch) }),
    }
  }
  if (phase.isPlaceholderData === true) return { tag: 'stale', body: true, refreshFailed: false }
  return { tag: 'ready', body: true }
}

function errorFields(
  phase: Extract<Phase, { tag: 'error' }>,
): Omit<Extract<ResolvedPhase, { tag: 'error' }>, 'tag' | 'body'> {
  return {
    ...(phase.kind !== undefined && { kind: phase.kind }),
    ...(phase.message !== undefined && { message: phase.message }),
    ...(phase.retry !== undefined && phase.kind !== 'forbidden' && { retry: phase.retry }),
  }
}

/** A query result's `data`, the field a TanStack result carries beyond `QueryStateLike`. */
const dataOf = (phase: QueryStateLike): unknown => (phase as { data?: unknown }).data

/**
 * The `empty` a frame given a query may act on, the one rule of every frame. It is `null` while the
 * query has no data; once it settled, `empty.when(data)` decides when given; else an `empty` with
 * `filtered` holds (the page measured what its filters left); else array data is empty at length 0,
 * so for array data a page passes `empty` unconditionally; else the data is an object with no measure
 * of its own, so the empty does not hold, the frame draws its body, and a development warning names
 * the frame. A `Phase` or no phase has no data: `empty` passes through unchanged, or, with a `when`, holds
 * only while `when(undefined)` is true, and only for `'ready'`, `'stale'` or no phase, since the other
 * phases draw no body for it to cover.
 */
export function settledEmpty(
  phase: Phase | QueryStateLike | undefined,
  empty: Empty | null | undefined,
  frame?: string,
): Empty | null | undefined {
  if (empty === undefined || empty === null) return empty
  if (phase === undefined || !isQueryState(phase))
    return phase !== 'loading' &&
      (typeof phase !== 'object' || phase.tag === 'stale') &&
      empty.when?.(undefined) === false
      ? null
      : empty
  const data = dataOf(phase)
  if (phase.isPending || data === undefined || data === null) return null
  if (empty.when !== undefined) return empty.when(data) ? empty : null
  if (empty.filtered !== undefined) return empty
  if (Array.isArray(data)) return data.length === 0 ? empty : null
  warnObjectEmpty(frame, empty)
  return null
}

/** Dev only: one warning per frame and cause, when object data cannot say when an `empty` holds. */
const warnedObjectEmpty = new Set<string>()

/** Dev only: says once per frame and cause that a query's object data cannot measure its `empty`. */
function warnObjectEmpty(frame: string | undefined, empty: Empty): void {
  if (process.env.NODE_ENV === 'production') return
  const key = `${frame ?? ''}:${empty.cause}`
  if (warnedObjectEmpty.has(key)) return
  warnedObjectEmpty.add(key)
  console.warn(
    `[basalt] ${frame ?? 'a frame'}: object data cannot measure empty ("${empty.cause}"); pass when.`,
  )
}

/**
 * The `empty` of a list frame (`RowList`, `BarList`, `EventList`, `MailList`), which measures itself by
 * the items it was given: the page's `empty` or the list's default cause, holding when `none` (no item)
 * unless the page wrote its own `when`. So a list draws its empty arm for items the page filtered or
 * derived to none, whatever its query returned.
 *
 * @example
 * itemsEmpty(props.empty, items.length === 0, defaultCause)
 */
export function itemsEmpty(
  empty: Empty | null | undefined,
  none: boolean,
  cause: string,
): Empty | null {
  const given = empty ?? (none ? { cause } : null)
  if (given === null) return null
  if (given.when !== undefined) return given
  return none ? { ...given, when: () => none } : null
}

/**
 * `resolvePhase` for a frame, the resolver every frame (`ChartCard`, `StatCard`, `StatCell`,
 * `DataPanel` and its pane, `CardPhase`) shares: the `empty` it was given counts only when
 * `settledEmpty` says so. `frame` names the frame in the development warning `settledEmpty` raises
 * when a query's object data cannot measure an `empty` that has no `when`.
 *
 * @example
 * resolveFrame({ phase: query, empty: { cause: 'No merges yet' } }, 'ChartCard').tag
 */
export function resolveFrame({ phase, empty }: FrameState, frame?: string): ResolvedPhase {
  // A forced empty takes the frame's `empty` as written: its `when` reads data that is still there.
  const forced = forcedPhase(phase) === 'empty'
  return resolvePhase({ phase, empty: forced ? empty : settledEmpty(phase, empty, frame) })
}

/**
 * The state `basalt-ui shot` forces on a frame fed this `phase`, or null. Only a query is forced, and
 * empty only once it has data: a pending one stays loading.
 *
 * @example
 * const rows = forcedPhase(query) === 'empty' ? [] : data
 */
export function forcedPhase(phase: Phase | QueryStateLike | undefined): ShotPhase | null {
  if (phase === undefined || !isQueryState(phase)) return null
  const asked = askedShot()
  if (asked !== 'empty') return asked
  const data = dataOf(phase)
  return data === undefined || data === null ? null : asked
}

/**
 * The one phase resolver every frame shares. Precedence: offline, loading, error, empty, stale, ready; a
 * pending query is loading (offline when its fetch is paused) even when `empty` is set, and `isPlaceholderData` is stale. `empty`
 * applies only once the query settled, to a ready or stale phase.
 *
 * @example
 * resolvePhase({ phase: query, empty: rows.length ? null : { cause: 'No merges yet' } }).tag
 */
export function resolvePhase({ phase, empty }: FrameState): ResolvedPhase {
  const forced = forcedPhase(phase)
  if (forced === 'loading') return { tag: 'loading', body: false }
  if (forced === 'empty')
    return { tag: 'empty', body: false, empty: empty ?? { cause: FORCED_EMPTY } }
  const base =
    forced === 'error'
      ? resolveQuery({
          ...(phase as QueryResultLike),
          isPending: false,
          isError: true,
          isRefetchError: false,
          error: new Error(FORCED_ERROR),
        })
      : resolveInput(phase)
  if (base.body && empty !== undefined && empty !== null)
    return { tag: 'empty', body: false, empty }
  return base
}
