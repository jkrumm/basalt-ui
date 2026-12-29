/**
 * The kind table of docs/v3/concepts/data-table.md section 5 as data: what each kind derives
 * (alignment, numerals, width, sort, card slot, default priority) and the shape every kind
 * column resolves to. `kinds.tsx` builds columns from it, `plan.ts` places them, the parts read
 * it. Types only plus one frozen table, no React.
 */
import type { ReactNode } from 'react'
import type { Format } from '../../core/format'
import type { Box, IconComponent, LinkHref, Tone } from '../../core/ports'
import type { Aggregate, CardSlot, DateRangeLike, KindColumn, Priority } from '../contract'
import type { Action } from '../../core/action'
import type { SortFnName } from './features'

export type KindName =
  | 'entity'
  | 'person'
  | 'tags'
  | 'countdown'
  | 'link'
  | 'text'
  | 'number'
  | 'money'
  | 'date'
  | 'relativeTime'
  | 'status'
  | 'delta'
  | 'meter'
  | 'progress'
  | 'boolean'
  | 'spark'
  | 'select'
  | 'actions'
  | 'cell'

/** The kinds whose value is a date: a range filter compares calendar days and a group is one day. */
export const isDayKind = (kind: string): boolean =>
  kind === 'date' || kind === 'relativeTime' || kind === 'countdown'

/** A column whose value is a day: a date kind, or a `cell` over a `Date` with a range filter. */
export const isDaySpec = (spec: { kind: string; day?: boolean }): boolean =>
  isDayKind(spec.kind) || spec.day === true

/** Logical alignment of a column's header and cells (`start`/`end` follow the writing direction). */
export type Align = 'start' | 'end' | 'center'

/** `tabular` figures line up digit under digit; `proportional` is plain text. */
export type Numerals = 'tabular' | 'proportional'

/**
 * A kind's width: a fixed `ch` estimate, a flexible column with a `ch` floor that shares the rest,
 * or the icon column of `actions`. `plan.ts` turns it into pixels for the tier thresholds.
 */
export type Width = { ch: number; flex: boolean } | 'icon'

/** Where a column sits in the card projection: a `CardSlot`, or the card's kebab for `actions`. */
export type CardPlace = CardSlot | 'kebab'

/** What a cell renderer receives besides the row: the formatter, the clock, the box of a box slot. */
export type CellEnv = {
  format: Format
  /** Epoch ms for `relativeTime` and `countdown`; the parts pass one value per render so SSR and client agree. */
  now: number
  /** The IANA zone a `countdown` counts calendar days in, `'host'` for the runtime's; absent reads UTC. */
  zone?: string | undefined
  /** The box a `spark` draws in; the table owns its geometry. */
  box: Box
  /** `false` outside the roving tab stop (every grid cell): a walked strip then leaves the Tab order. */
  tabbable?: boolean | undefined
}

/** How a column sorts: a registered engine function, a comparator of two values, or not at all. */
export type SortRule =
  | { fn: SortFnName }
  /** `format` is the provider's: text compares through `format.compare`. */
  | { compare: (a: unknown, b: unknown, format: Format) => number }
  | null

/** The edit of `c.select`: the cell editor itself lands with the parts (concept section 3). */
export type SelectEdit<T> = {
  label: (row: T) => string
  options: readonly string[]
  commit: (row: T, value: string) => unknown
  /** The text of each option; the stored value without an entry. */
  labels?: Readonly<Record<string, string>>
}

/** The reduce a column's footer and group rows print (concept section 3, Footer). */
export type { Aggregate }

/** A numeric column's footer: the reduce and how its result reads in this kind. */
export type FooterSpec = {
  fn: Aggregate
  draw: (value: number, env: CellEnv) => ReactNode
}

/** The built-in words a column prints when its caller names none, in the provider's language. */
export type KindWords = {
  /** A boolean cell's two values. */
  yes: string
  no: string
}

const relabelled = new WeakMap<object, Map<string, unknown>>()

/**
 * A spec with its lazy words read at `locale` and its default words taken from `words` (`relabel`);
 * the spec itself when it has neither. The copy is kept per spec, locale and words, so a render in the
 * same language sees the same object.
 */
export function specAt<T>(spec: KindSpec<T>, locale: string, words: KindWords): KindSpec<T> {
  const relabel = spec.relabel
  if (relabel === undefined) return spec
  let byLocale = relabelled.get(spec)
  if (byLocale === undefined) {
    byLocale = new Map()
    relabelled.set(spec, byLocale)
  }
  const key = [locale, words.yes, words.no].join('\n')
  const hit = byLocale.get(key) as KindSpec<T> | undefined
  if (hit !== undefined) return hit
  const read: KindSpec<T> = { ...spec, ...relabel(locale, words) }
  byLocale.set(key, read)
  return read
}

/** Everything a kind decides for one column, resolved once when the column is built. */
export type KindSpec<T> = {
  id: string
  kind: KindName
  /** Header text; `money` and `number` with `unit` carry the unit here, never in the cell. */
  header: string
  /** A header's second line, under its label (the weekday under a date). */
  headerSub?: string
  /** A header's ground in a tone's tint. */
  headerTone?: Tone
  /** The group header drawn over this column and its neighbours that share it (`c.run`). */
  group?: string
  /** The column the reader stands in (today in a run of days): its header carries an ink rule and its cells a quiet ground. */
  current?: boolean
  /** `cell`: its declared width before its header's floor, which `c.run` floors again under the header it sets. */
  bareWidth?: Width
  /** The tone of a cell's ground, from its row's value; `undefined` keeps it plain. */
  tint?: (row: T) => Tone | undefined
  /** An icon drawn before the header text. */
  headerIcon?: IconComponent
  /** What the column answers: one mark after the header label opens it as a hint. */
  info?: string
  /** `status`: a definition per option value, drawn in the header hint under `info`. */
  definitions?: Readonly<Record<string, string>>
  /** `show: false`: the column is declared hidden, so a table nobody has touched draws without it. */
  hidden?: true
  /**
   * The words read in the provider's language, for a column whose header, sub, info or labels are a
   * function of the locale, or which prints built-in words: `useDataTable` applies it with the
   * provider's locale and messages, so the strings above are the default locale's until then.
   */
  relabel?: (
    locale: string,
    words: KindWords,
  ) => Partial<Pick<KindSpec<T>, 'header' | 'headerSub' | 'info' | 'labels' | 'search'>>
  /**
   * `number` with a trend arrow, an age or both after the figure: the header ends where the figures
   * end, over the figure and not over the slots after it.
   */
  trail?: 'trend' | 'age' | 'both'
  /** The cell's raw value; `null` or `undefined` is absent and renders a muted dash. */
  value: (row: T) => unknown
  /** Which value is absent for this column (`cell` with its own `absent`); default `isAbsent`. */
  absent?: (value: unknown) => boolean
  /**
   * The cell drawn as a group row's heading, without the facts of one row (a status's `sub` and age,
   * an entity's tag, a countdown's own words); default `render`.
   */
  heading?: (row: T, env: CellEnv) => ReactNode
  /** The same heading in words (a gallery's section title); default: the shown text. */
  headingText?: (row: T, format: Format) => string
  /** Where the record lives, for a kind that links its value (`entity`, `person`, `link`). */
  address?: (row: T) => LinkHref | undefined
  align: Align
  numerals: Numerals
  /** Only `text` wraps; every other cell holds one line, so widths are a plan, not a measurement. */
  wrap: boolean
  width: Width
  sort: SortRule
  filter: 'contains' | 'anyOf' | 'range' | null
  /** Card slots in order of preference; `plan.ts` takes the first with room, then `detail`. */
  card: readonly CardPlace[]
  /** The caller named a card slot: the plan places this column before the ones left to a default. */
  cardFirst?: boolean
  /**
   * `entity` with `width: 'content'`: sized to its widest loaded value (`measure`, in `ch`). A `text`
   * column carries `short` too: it takes that width only while the widest value stays within
   * `maxCh`, never below `minCh` (its header), and otherwise stays a flexible column. With no loaded rows
   * (loading, empty, error) the column counts at `minCh` for the tiers and is drawn there where a tier may
   * hide it or the room is tight, else at its kind width; after a first load the last measurement stays.
   */
  content?: {
    measure: (row: T) => number
    short?: { minCh: number; maxCh: number }
    /** Only the grid look's identity column is sized by it (an `entity` with no `width`). */
    gridOnly?: true
  }
  /** `entity` with a sub line under its name: the title column may grow wider before the filler column takes the rest. */
  sub?: boolean
  /**
   * The text the table's search reads in client mode: what the cell shows (a status label, a
   * formatted number or date) and the stored value. Absent on `spark` and `actions`, which search
   * never reads.
   */
  search?: (row: T, format: Format, now: number, zone?: string) => string
  /**
   * `cell` with `filter: 'text'` or `'multi'`: the text the column filter matches (its `text`). The
   * accessor keeps `value`, the sort value, so an absent one sorts last; only the filter reads this.
   */
  filterText?: (row: T) => string
  /**
   * What the cell shows of a row, for export and the phone card: `cell` sets it from its `text`; the
   * other kinds read the first line of `search`.
   */
  text?: (row: T, format: Format, now: number, zone?: string) => string
  /**
   * What Copy value takes, for a kind whose shown text is not the cell's own figure or name (a
   * meter's readout, a spark's total, a person beside a role); '' offers none. Absent: the shown text.
   */
  copy?: (row: T, format: Format, now: number, zone?: string) => string
  /** `cell` with `group: true`: a reader may group by it, under its `text`. Absent: the kind's default. */
  groupable?: boolean
  /** `status`: the board layout may stand on this column, read-only. */
  board?: boolean
  /** `cell` over a `Date` with a range filter: the filter compares calendar days in the table's zone. */
  day?: boolean
  /** `cell`: the words of one stored value, which the checklist of a multi filter counts and lists. */
  valueText?: (value: unknown) => string
  /** `null` for `actions`: never hidden by a tier. */
  priority: Priority | null
  pin: 'start' | 'end' | null
  /** `null` for `actions`, whose menu the parts render from `actions`. */
  render: ((row: T, env: CellEnv) => ReactNode) | null
  /** `status`: the closed option list (sort order and filter values). */
  options?: readonly string[]
  /** `status`, `select`: the text drawn for an option value (cell, card, filter); absent, the value itself. */
  labels?: Readonly<Record<string, string>>
  /** `status`, `tags`: the tone of an option's dot or chip, drawn in its filter list and its order list too. */
  tone?: (value: string) => Tone
  /** `status` with `dot: false`: the word alone, so the column is no mark on the phone card. */
  plain?: boolean
  /** `actions`: the typed row actions. */
  actions?: readonly Action<T>[]
  /** `select`: the in-place edit. */
  edit?: SelectEdit<T>
  /** The unit the header names, which the card tier prints after the value (the header is hidden there). */
  unit?: string
  /** `money`: the currency code its amounts format in. */
  currency?: string
  /** `number`, `money`: the footer reduce. */
  footer?: FooterSpec
  /**
   * `number`, `money`: how a reduced number reads in this kind, for a footer or group reduce a
   * reader picked on a column that declares none.
   */
  drawTotal?: (value: number, env: CellEnv) => ReactNode
  /** A numeric range filter's scale: the editor adds a two-thumb slider over it. */
  bounds?: readonly [number, number]
  /** `date`, `relativeTime` with a range filter: the from-to day picker its editor draws. */
  picker?: DateRangeLike
}

/** Per-kind defaults, the section 5 table. Options may override `priority` and the first `card`. */
export type KindDefaults = {
  align: Align
  numerals: Numerals
  wrap: boolean
  width: Width
  sort: SortFnName | 'options' | 'declared' | null
  card: readonly CardPlace[]
  priority: Priority | null
  /** Whether a reader may group the rows by this column: its values are a few repeated categories. */
  groupable: boolean
  /** The narrowest a reader may drag the column, in `ch` (the cell padding comes on top). */
  minCh: number
  /**
   * The width the grid look draws the column at, in `ch`, never below its floor: the grid scrolls
   * sideways instead of shrinking a column to its content. `null` keeps the floor (`cell`, `actions`).
   */
  gridCh: number | null
  /**
   * A text-like column (title, text, link, person, tags) of the grid look shares the free width of its table
   * up to this many `ch`; the reading look has no cap and fills its container (a column sized to its content is capped at its longest value). `null`: figures, dates and
   * marks keep their width.
   */
  capCh: number | null
}

export const KIND_DEFAULTS: Readonly<Record<KindName, KindDefaults>> = {
  person: {
    align: 'start',
    numerals: 'proportional',
    wrap: false,
    width: { ch: 18, flex: true },
    sort: 'alphanumeric',
    card: ['subtitle', 'meta'],
    priority: 2,
    groupable: true,
    minCh: 8,
    gridCh: 24,
    capCh: 28,
  },
  tags: {
    align: 'start',
    numerals: 'proportional',
    wrap: false,
    width: { ch: 20, flex: true },
    sort: 'alphanumeric',
    card: ['meta'],
    priority: 3,
    groupable: true,
    minCh: 8,
    gridCh: 26,
    capCh: 32,
  },
  countdown: {
    align: 'start',
    numerals: 'tabular',
    wrap: false,
    width: { ch: 14, flex: false },
    sort: 'datetime',
    card: ['meta'],
    priority: 2,
    groupable: true,
    minCh: 8,
    gridCh: 16,
    capCh: null,
  },
  link: {
    align: 'start',
    numerals: 'proportional',
    wrap: false,
    width: { ch: 20, flex: true },
    sort: 'alphanumeric',
    card: ['meta'],
    priority: 3,
    groupable: false,
    minCh: 8,
    gridCh: 26,
    capCh: 36,
  },
  entity: {
    align: 'start',
    numerals: 'proportional',
    wrap: false,
    width: { ch: 18, flex: true },
    sort: 'alphanumeric',
    card: ['title', 'subtitle', 'meta'],
    priority: 1,
    groupable: true,
    minCh: 8,
    gridCh: 30,
    capCh: 40,
  },
  text: {
    align: 'start',
    numerals: 'proportional',
    wrap: true,
    width: { ch: 16, flex: true },
    sort: 'alphanumeric',
    card: ['subtitle', 'meta'],
    priority: 2,
    groupable: true,
    minCh: 6,
    gridCh: 30,
    capCh: 48,
  },
  number: {
    align: 'end',
    numerals: 'tabular',
    wrap: false,
    width: { ch: 10, flex: false },
    sort: 'basic',
    card: ['value', 'meta'],
    priority: 2,
    groupable: false,
    minCh: 4,
    gridCh: 14,
    capCh: null,
  },
  money: {
    align: 'end',
    numerals: 'tabular',
    wrap: false,
    width: { ch: 12, flex: false },
    sort: 'basic',
    card: ['value', 'meta'],
    priority: 1,
    groupable: false,
    minCh: 6,
    gridCh: 16,
    capCh: null,
  },
  date: {
    align: 'start',
    numerals: 'tabular',
    wrap: false,
    width: { ch: 12, flex: false },
    sort: 'datetime',
    card: ['meta'],
    priority: 3,
    groupable: true,
    minCh: 8,
    gridCh: 16,
    capCh: null,
  },
  relativeTime: {
    align: 'start',
    numerals: 'tabular',
    wrap: false,
    // The longest English phrase, `30 minutes ago`, is 14 characters; a fixed column cuts it at less.
    width: { ch: 14, flex: false },
    sort: 'datetime',
    card: ['meta'],
    priority: 3,
    groupable: false,
    minCh: 8,
    gridCh: 16,
    capCh: null,
  },
  status: {
    align: 'start',
    numerals: 'proportional',
    wrap: false,
    width: { ch: 12, flex: false },
    sort: 'options',
    card: ['badge', 'meta'],
    priority: 2,
    groupable: true,
    minCh: 6,
    gridCh: 18,
    capCh: null,
  },
  delta: {
    align: 'end',
    numerals: 'tabular',
    wrap: false,
    width: { ch: 14, flex: false },
    sort: 'basic',
    card: ['meta'],
    priority: 3,
    groupable: false,
    minCh: 6,
    gridCh: 16,
    capCh: null,
  },
  meter: {
    align: 'start',
    numerals: 'proportional',
    wrap: false,
    width: { ch: 14, flex: false },
    sort: 'basic',
    card: ['meta'],
    priority: 3,
    groupable: false,
    minCh: 8,
    gridCh: 18,
    capCh: null,
  },
  progress: {
    align: 'start',
    numerals: 'proportional',
    wrap: false,
    width: { ch: 14, flex: false },
    sort: 'basic',
    card: ['meta'],
    priority: 3,
    groupable: false,
    minCh: 8,
    gridCh: 18,
    capCh: null,
  },
  boolean: {
    align: 'center',
    numerals: 'proportional',
    wrap: false,
    width: { ch: 8, flex: false },
    sort: 'basic',
    card: ['meta'],
    priority: 3,
    groupable: true,
    minCh: 3,
    gridCh: 10,
    capCh: null,
  },
  spark: {
    align: 'start',
    numerals: 'proportional',
    wrap: false,
    width: { ch: 22, flex: false },
    sort: null,
    card: ['detail'],
    priority: 2,
    groupable: false,
    minCh: 10,
    gridCh: 24,
    capCh: null,
  },
  select: {
    align: 'start',
    numerals: 'proportional',
    wrap: false,
    width: { ch: 16, flex: false },
    sort: null,
    card: ['edit'],
    priority: 2,
    groupable: true,
    minCh: 8,
    gridCh: 20,
    capCh: null,
  },
  actions: {
    align: 'end',
    numerals: 'proportional',
    wrap: false,
    width: 'icon',
    sort: null,
    card: ['kebab'],
    priority: null,
    groupable: false,
    minCh: 0,
    gridCh: null,
    capCh: null,
  },
  cell: {
    align: 'start',
    numerals: 'proportional',
    wrap: false,
    width: { ch: 12, flex: false },
    sort: 'declared',
    card: ['meta'],
    priority: 2,
    groupable: false,
    minCh: 4,
    gridCh: null,
    capCh: null,
  },
}

/**
 * What a cell shows of a row in words, for export and the phone card: an own cell's `text`, an
 * entity's name, a select's value, else the first line of the search text (shown, then stored).
 */
export function shownText<T>(
  spec: KindSpec<T>,
  row: T,
  format: Format,
  now: number,
  /** The table's zone, which a `countdown` counts its days in. */
  zone?: string,
): string {
  if (spec.text !== undefined) return spec.text(row, format, now, zone)
  const raw = spec.value(row)
  // An entity's search leads with its sub line, a select's with the control's name: both show the value.
  if (spec.kind === 'entity' || spec.kind === 'select')
    return raw === null || raw === undefined ? '' : (spec.labels?.[String(raw)] ?? String(raw))
  return (spec.search?.(row, format, now, zone) ?? '').split('\n')[0] ?? ''
}

/** What Copy value puts on the clipboard: the kind's `copy`, else the shown text. Never the cell's markup. */
export function copiedText<T>(
  spec: KindSpec<T>,
  row: T,
  format: Format,
  now: number,
  zone?: string,
): string {
  return (spec.copy ?? ((r, f, n, z) => shownText(spec, r, f, n, z)))(row, format, now, zone)
}

/** Whether the header draws an info mark: the column's `info` or a status column's `definitions`. */
export function hasInfo(spec: Pick<KindSpec<never>, 'info' | 'definitions'>): boolean {
  return spec.info !== undefined || spec.definitions !== undefined
}

/** The spec behind a built column; read through `specOf`, never off the object by a caller. */
export const KIND_SPEC: unique symbol = Symbol.for('basalt-ui.table.kind-spec')

/** The runtime shape of a kind column: the contract brand plus its spec under a symbol key. */
export type BuiltColumn<T> = KindColumn<T> & { readonly [KIND_SPEC]: KindSpec<T> }

/** Reads the spec behind a kind column; an object built by hand (no spec) throws. */
export function specOf<T>(column: KindColumn<T>): KindSpec<T> {
  const spec = (column as Partial<BuiltColumn<T>>)[KIND_SPEC]
  if (spec === undefined) {
    throw new Error(
      `basalt-ui/table: column "${String(column.id)}" was not built by col<T>(); use a kind constructor`,
    )
  }
  return spec
}
