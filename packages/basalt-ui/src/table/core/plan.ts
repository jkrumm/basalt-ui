/**
 * The card and tier plan (docs/v3/concepts/data-table.md sections 5 and 6): pure and total. Every
 * column lands in exactly one card place; priorities are resolved deterministically; the tier
 * thresholds come from kind widths, so the server HTML already carries them; loaded content widths
 * (`PlanOptions.contentCh`) refine them.
 *
 * Card rules: the first `entity` is `title`, else the first column is promoted. A column that names
 * its card slot (`card` option) is placed before the ones left to a default, so `card: 'value'` wins
 * over an earlier column of the same kind. At most one each
 * of `title`, `subtitle`, `badge`, `value`; at most 2 `edit`; at most 6 `meta`; overflow goes to
 * `detail`. A column hidden by the display state is `hidden`. `actions` sits in the kebab.
 *
 * Priority rules: the identity column is priority 1 and pinned start. More than two priority-1
 * columns demote by declaration order (identity first), one dev warning, never a throw.
 *
 * Give rules: the identity `entity` column sized to its content (`width: 'content'`, reading look, not
 * resized by a reader) narrows from its content width down to `GIVE_CH` before another column leaves:
 * demotion, `fullAt`, the scroll width and the pin offsets count that floor (`minPx`), the card
 * threshold still counts the content width. No other column gives: a link cut short cannot be read, and
 * a column a tier may hide is drawn at its full width.
 * The exception is a `short` column with no loaded value (loading, empty, error): it counts at its
 * header floor, and is drawn there where a tier may hide it or the room is tight, so those heads keep
 * the columns the ready table shows.
 *
 * Tier rules: `fullAt` is the smallest of `FULL_AT_STEPS` (40 px apart up to 800, with 700 between 680 and 720,
 * then 100 to 200 px apart) the visible widths fit and never below the card threshold; a sum above 1800 stays
 * reduced (`null`) with a dev warning. If priority 1+2 exceed 480 px the card or scroll threshold moves to 700
 * when they fit 700 px, else to 800; above 800 the trailing priority-2
 * columns demote to 3.
 */
import type { CardSlot, KindColumn, Priority } from '../contract'
import { specOf } from './kinds'
import { KIND_DEFAULTS } from './kinds-spec'
import type { CardPlace, KindName, KindSpec, Width } from './kinds-spec'

export const FULL_AT_STEPS = [
  480, 520, 560, 600, 640, 680, 700, 720, 760, 800, 900, 1000, 1100, 1200, 1300, 1440, 1600, 1800,
] as const
export type FullAt = (typeof FULL_AT_STEPS)[number]

/** Below this inline size the card (or scroll) tier applies: the smallest step priority 1+2 fit. */
export type ReducedFrom = 480 | 700 | 800

/** px per `ch` at the table's body size, the cell's inline padding, the icon column. S3 checks them. */
export const CH_PX = 8
export const CELL_PAD_PX = 24
export const ICON_COL_PX = 44
/** The tick column's width: the `<col>` a selectable table draws and the offset of the first pinned column. */
export const TICK_COL_PX = 40
/** The row-number column's width (`rowNumbers`): four tabular digits and the cell padding. */
export const ROW_NUMBER_COL_PX = 44
/**
 * The row-number column for its largest number as the cell prints it (`format.number`, so `1,000`
 * counts its separator): those characters at the body's `ch` and 8 px each side.
 */
export function rowNumberPx(largest: string): number {
  return Math.max(ROW_NUMBER_COL_PX, largest.length * CH_PX + 16)
}
/** The widest a reader may drag a column. */
export const RESIZE_MAX_PX = 960

/** The caps per card place; `detail` and `hidden` are unbounded. */
export const SLOT_CAPS: Readonly<Partial<Record<CardPlace, number>>> = {
  title: 1,
  subtitle: 1,
  badge: 1,
  value: 1,
  edit: 2,
  meta: 6,
}

/** What the plan needs of a column; a pure input, so tests can generate sets without React. */
export type PlanInput = Pick<
  KindSpec<unknown>,
  'id' | 'kind' | 'card' | 'priority' | 'width' | 'pin' | 'sub' | 'plain'
> & {
  /** The caller named a card slot (`card` option): placed before the columns left to a default. */
  cardFirst?: boolean
  /** Sized to its widest loaded value; the ch comes from `PlanOptions.contentCh`. */
  content?: { short?: { minCh: number; maxCh: number }; gridOnly?: true }
}

export type PlannedColumn = {
  id: string
  kind: KindName
  place: CardPlace
  /** `null` for `actions`: never hidden by a tier. */
  priority: Priority | null
  pin: 'start' | 'end' | null
  identity: boolean
  visible: boolean
  widthPx: number
  /** The px the column narrows to in a narrow table: below `widthPx` for a content identity and for a short column with no loaded value. */
  minPx: number
  /**
   * A text-like column (title, text, link, person, tags) not resized by a reader and not sized to a short
   * value: it shares the free width of its table, from `widthPx` up to `capPx` (the reading look has none, except for a column sized to its content).
   */
  flex: boolean
  /**
   * The widest a flexible column grows in px (`null`: no cap, or not flexible). The reading look has none
   * except for a column sized to its content, whose cap reaches its longest loaded value, so it ends in an
   * ellipsis only when the table has no free width left.
   */
  capPx: number | null
  /** The column `PlanOptions.restColumn` names: it takes the width the other columns leave. */
  rest: boolean
  /**
   * Kept by `phone: 'columns'`: the identity, the card's `value`, its first `meta` and the actions.
   * Every other column leaves the phone row and stays in the row's details.
   */
  phoneKeep: boolean
  /**
   * The answering column of `phone: 'cards'` (the list row), drawn at its right edge: the column that
   * names the card's `value` slot, else the first that draws a meter, a delta or a status and named
   * no other slot, else the first priority 1 or 2 column placed in `value`, else the first mark,
   * else the column placed in `value`.
   */
  phoneValue: boolean
  /**
   * Which muted value `phone: 'cards'` draws under the title: two visible columns placed in
   * `subtitle`, `badge`, `meta` or `value` that are not the answering one, those that named their slot
   * first, drawn in declaration order (`1`, `2`). The first column left out that named `card: 'meta'`
   * takes a second line (`3`). Two that do not fit one line (a status beside a delta or money, two
   * deltas) stack as `1` and `3`. Every other column leaves the row and is reached through the tap.
   */
  phoneMeta: 1 | 2 | 3 | null
  /** The caller asked for `card: 'detail'`: any other column in `detail` was left there by its kind or by a full slot. */
  cardDetail: boolean
}

export type TablePlan = {
  /** In declaration order. */
  columns: readonly PlannedColumn[]
  fullAt: FullAt | null
  reducedFrom: ReducedFrom
  /** Ids whose priority the plan lowered, in the order it lowered them. */
  demoted: readonly string[]
}

export type PlanOptions = {
  /** `display.visibility`: `false` hides a column. The identity column cannot be hidden. */
  visibility?: Readonly<Record<string, boolean>>
  /** The widest loaded value in `ch` of each `width: 'content'` column, by id. */
  contentCh?: Readonly<Record<string, number>>
  /** The column that takes the width the others leave (reading look); a reader's dragged width wins over it. */
  restColumn?: string
  /** `display.widths`: the px a reader dragged a column to; it wins over the kind and the content width. */
  widths?: Readonly<Record<string, number>>
  /**
   * The grid look draws each column at its kind's roomier `gridCh`, never below its floor or its
   * content, and scrolls sideways instead of shrinking it.
   */
  variant?: 'reading' | 'grid'
  /** Dev warnings; default `console.warn` outside production. */
  warn?: (message: string) => void
}

/** The `ch` a `width: 'content'` identity column narrows to before a column leaves its table. */
export const GIVE_CH = 24

/** The bounds of a `width: 'content'` column in `ch`. */
export const CONTENT_MIN_CH = 18
export const CONTENT_MAX_CH = 40

export function widthPx(width: Width): number {
  return width === 'icon' ? ICON_COL_PX : width.ch * CH_PX + CELL_PAD_PX
}

/**
 * The px of a column sized to its loaded content, or `null` when it takes its kind width: no
 * `content`, or a `short` one (text) whose values are unloaded or too long to size a column to.
 */
function contentWidth(input: PlanInput, loaded: number | undefined): number | null {
  const content = input.content
  if (content === undefined) return null
  const ch = Math.ceil(loaded ?? 0)
  if (content.short !== undefined) {
    if (loaded === undefined || ch > content.short.maxCh) return null
    return widthPx({ ch: Math.max(content.short.minCh, ch), flex: false })
  }
  return widthPx({ ch: Math.min(CONTENT_MAX_CH, Math.max(CONTENT_MIN_CH, ch)), flex: false })
}

/** The px of the longest loaded value of a column sized to its content; 0 for any other column. */
function longestPx(input: PlanInput, loaded: number | undefined): number {
  if (input.content === undefined || input.content.short !== undefined) return 0
  return widthPx({ ch: Math.max(CONTENT_MIN_CH, Math.ceil(loaded ?? 0)), flex: false })
}

/** The width the grid look draws a column at: its kind's `gridCh`, never below its own floor. */
function gridWidthPx(input: PlanInput): number {
  const gridCh = KIND_DEFAULTS[input.kind].gridCh
  if (input.width === 'icon' || gridCh === null) return widthPx(input.width)
  return Math.max(widthPx(input.width), widthPx({ ch: gridCh, flex: false }))
}

/**
 * The widest a flexible column grows: its kind's `capCh` (twice that for a title with a sub line, the
 * wider text set smaller), never below the width it already has; `null` for a kind with no cap.
 */
function capWidthPx(input: PlanInput, floorPx: number): number | null {
  const capCh = KIND_DEFAULTS[input.kind].capCh
  if (capCh === null) return null
  const ch = input.kind === 'entity' && input.sub === true ? 2 * capCh : capCh
  return Math.max(floorPx, widthPx({ ch, flex: false }))
}

/** The narrowest a reader may drag a column of `kind`, in px. */
export function minWidthPx(kind: KindName): number {
  return KIND_DEFAULTS[kind].minCh * CH_PX + CELL_PAD_PX
}

/** A dragged width held between the kind's minimum and `RESIZE_MAX_PX`, in whole px. */
export function clampWidth(kind: KindName, px: number): number {
  return Math.round(Math.min(RESIZE_MAX_PX, Math.max(minWidthPx(kind), px)))
}

/** Whether a reader may drag the column's edge: every column but the icon column of `actions`. */
export function isResizable(input: Pick<PlanInput, 'width'>): boolean {
  return input.width !== 'icon'
}

/** The px a reader set for the column, held to its bounds, or `null` when none (or it cannot resize). */
function resizedWidth(input: PlanInput, set: number | undefined): number | null {
  if (set === undefined || !Number.isFinite(set) || !isResizable(input)) return null
  return clampWidth(input.kind, set)
}

function defaultWarn(message: string): void {
  if (process.env.NODE_ENV === 'production') return
  // eslint-disable-next-line no-console -- dev-only diagnostic
  console.warn(message)
}

/** The identity column: the first `entity`, else the first column that is not `actions`. */
function identityIndex(inputs: readonly PlanInput[]): number {
  const entity = inputs.findIndex((c) => c.kind === 'entity')
  if (entity !== -1) return entity
  return inputs.findIndex((c) => c.kind !== 'actions')
}

/** The kinds that answer with a drawn mark, not a plain value: they keep a card slot first. */
const MARKED_KINDS: ReadonlySet<KindName> = new Set(['meter', 'progress', 'delta', 'status'])
const marked = (input: PlanInput): boolean => MARKED_KINDS.has(input.kind) && input.plain !== true

const WIDE_FIGURES: ReadonlySet<KindName> = new Set(['delta', 'money'])
const tooWide = (a: KindName, b: KindName): boolean =>
  (a === 'delta' && b === 'delta') ||
  (a === 'status' && WIDE_FIGURES.has(b)) ||
  (b === 'status' && WIDE_FIGURES.has(a))

function placeCards(
  inputs: readonly PlanInput[],
  identity: number,
  visible: readonly boolean[],
): CardPlace[] {
  const used = new Map<CardPlace, number>()
  const take = (place: CardPlace): boolean => {
    const cap = SLOT_CAPS[place]
    const count = used.get(place) ?? 0
    if (cap !== undefined && count >= cap) return false
    used.set(place, count + 1)
    return true
  }
  const places: CardPlace[] = inputs.map(() => 'detail')
  if (identity !== -1) {
    take('title')
    places[identity] = 'title'
  }
  const place = (input: PlanInput, index: number): void => {
    if (index === identity) return
    if (!visible[index]) {
      places[index] = 'hidden'
      return
    }
    if (input.kind === 'actions') {
      places[index] = 'kebab'
      return
    }
    const wanted = input.card.filter((p): p is CardSlot => p !== 'title' && p !== 'kebab')
    places[index] = wanted.find(take) ?? 'detail'
  }
  // A slot the caller named is theirs before any default is read; of the rest, a column that draws a
  // meter, a delta or a status is placed ahead of plain text and numbers, so a full slot costs the
  // plain column its place. Declaration order only breaks ties among columns of the same standing.
  inputs.forEach((input, index) => input.cardFirst === true && place(input, index))
  inputs.forEach((input, index) => input.cardFirst !== true && marked(input) && place(input, index))
  inputs.forEach(
    (input, index) => input.cardFirst !== true && !marked(input) && place(input, index),
  )
  return places
}

function resolvePriorities(
  inputs: readonly PlanInput[],
  identity: number,
): { priorities: (Priority | null)[]; demoted: string[] } {
  const priorities = inputs.map((c, index): Priority | null =>
    c.kind === 'actions' ? null : index === identity ? 1 : (c.priority ?? 2),
  )
  const order =
    identity === -1
      ? [...inputs.keys()]
      : [identity, ...[...inputs.keys()].filter((i) => i !== identity)]
  const demoted: string[] = []
  let kept = 0
  for (const index of order) {
    if (priorities[index] !== 1) continue
    if (kept < 2) {
      kept += 1
      continue
    }
    priorities[index] = 2
    demoted.push(inputs[index]!.id)
  }
  return { priorities, demoted }
}

/** The card threshold for a priority 1+2 width: the smallest step it fits, 800 above 700. */
function reducedFromOf(core: number): ReducedFrom {
  if (core <= 480) return 480
  return core <= 700 ? 700 : 800
}

function fullAtFor(total: number): FullAt | null {
  return FULL_AT_STEPS.find((step) => total <= step) ?? null
}

/** The plan over pure inputs, in declaration order. Deterministic: same input, same plan. */
export function planInputs(declared: readonly PlanInput[], options: PlanOptions = {}): TablePlan {
  const warn = options.warn ?? defaultWarn
  const identity = identityIndex(declared)
  const grid = options.variant === 'grid'
  // A `gridOnly` measure sizes the grid's identity column and nothing else.
  const inputs = declared.map((input, index): PlanInput => {
    if (input.content?.gridOnly !== true || (grid && index === identity)) return input
    const { content: _unused, ...rest } = input
    return rest
  })
  const visible = inputs.map(
    (c, index) => index === identity || options.visibility?.[c.id] !== false,
  )
  const places = placeCards(inputs, identity, visible)
  const { priorities, demoted } = resolvePriorities(inputs, identity)
  // A tier that hid the named rest column would leave its width to nobody.
  const restIndex = grid ? -1 : inputs.findIndex((c) => c.id === options.restColumn)
  if (priorities[restIndex] === 3) priorities[restIndex] = 2
  if (demoted.length > 0) {
    warn(
      `basalt-ui/table: more than two priority-1 columns; ${demoted.join(', ')} demoted to 2 by declaration order`,
    )
  }
  // A width the reader set wins; a resized flexible column is fixed at it, the filler takes the rest.
  const resized = inputs.map((c) => resizedWidth(c, options.widths?.[c.id]))
  const content = inputs.map((c) => contentWidth(c, options.contentCh?.[c.id]))
  // The pinned identity keeps its floor: the room it holds over the sideways scroll is room every other
  // column loses (at 390 a 30 ch title left a scrolled column 46 px).
  const widths = inputs.map(
    (c, index) =>
      resized[index] ??
      Math.max(content[index] ?? widthPx(c.width), grid && index !== identity ? gridWidthPx(c) : 0),
  )
  // The column named to take the rest grows like a text column, whatever its kind.
  const rest = inputs.map(
    (c, index) =>
      !grid && c.id === options.restColumn && resized[index] === null && c.width !== 'icon',
  )
  // A short text column sized to its values is a category: it keeps that width like a figure.
  const flexible = inputs.map(
    (c, index) =>
      rest[index] === true ||
      (resized[index] === null &&
        c.width !== 'icon' &&
        c.width.flex &&
        !(content[index] !== null && c.content?.short !== undefined)),
  )

  // A content identity gives way before a column leaves; the grid scrolls sideways instead.
  // A short column with no value to measure is drawn at its kind width but counts at its header floor,
  // or the loading, empty and error heads would hold back a column the ready table shows.
  const unmeasured = inputs.map((c, index) =>
    !grid && resized[index] === null && options.contentCh?.[c.id] === undefined && c.content?.short
      ? Math.min(widths[index]!, widthPx({ ch: c.content.short.minCh, flex: false }))
      : null,
  )
  const mins = inputs.map((c, index) => {
    const floor = unmeasured[index]!
    if (floor !== null) return floor
    const gives =
      !grid &&
      index === identity &&
      c.kind === 'entity' &&
      flexible[index] &&
      c.content !== undefined
    if (gives) return Math.min(widths[index]!, widthPx({ ch: GIVE_CH, flex: false }))
    // A grid name column sized to the names is pinned: a phone draws it at its kind width, or it
    // would cover every scrolled column.
    if (c.content?.gridOnly === true && resized[index] === null)
      return Math.min(widths[index]!, widthPx(c.width))
    return widths[index]!
  })
  const sum = (px: readonly number[], pick: (index: number) => boolean) =>
    px.reduce((total, width, index) => (visible[index] && pick(index) ? total + width : total), 0)
  const total = sum(mins, () => true)
  const narrow = (index: number) => {
    const p = priorities[index]
    return p === null || p === 1 || p === 2
  }
  const reducedFrom = reducedFromOf(
    sum(
      widths.map((width, index) => unmeasured[index] ?? width),
      narrow,
    ),
  )
  let core = sum(mins, narrow)
  // Priority 3 shows from the smallest step every visible column fits, and never while the table is
  // still cards or a scroll: the card threshold is the floor.
  const fullAt = fullAtFor(Math.max(total, reducedFrom))
  if (fullAt === null && !grid) {
    warn(
      `basalt-ui/table: visible columns need ${total}px, above 1800; the table stays in the reduced tier`,
    )
  }

  for (let index = inputs.length - 1; core > 800 && index >= 0; index -= 1) {
    if (priorities[index] !== 2 || !visible[index] || index === restIndex) continue
    priorities[index] = 3
    demoted.push(inputs[index]!.id)
    core -= mins[index]!
  }

  const firstValue = places.findIndex((p, index) => p === 'value' && visible[index])
  // `phone: 'columns'` keeps one meta column: the first that draws a mark, else the first.
  const metas = places.flatMap((p, index) => (p === 'meta' && visible[index] ? [index] : []))
  const firstMeta = metas.find((index) => marked(inputs[index]!)) ?? metas[0] ?? -1
  // `phone: 'cards'` answers with one column at the row's end and draws muted values under the title.
  const drawn = (index: number): boolean =>
    visible[index]! && ['value', 'badge', 'meta', 'subtitle'].includes(places[index]!)
  const named = inputs.findIndex(
    (c, index) => c.cardFirst === true && drawn(index) && places[index] === 'value',
  )
  const marks = inputs.flatMap((c, index) => (drawn(index) && marked(c) ? [index] : []))
  // A mark that named another slot (`card: 'meta'` keeps a meter a line) yields the answer to a value
  // column that can carry it; a priority 3 column cannot, so there the mark still answers.
  const free = marks.find((i) => inputs[i]!.cardFirst !== true || places[i] === 'value')
  const standIn = places.findIndex((p, i) => p === 'value' && drawn(i) && priorities[i] !== 3)
  const answer =
    named !== -1 ? named : (free ?? (standIn !== -1 ? standIn : (marks[0] ?? firstValue)))
  // The two muted values under the title: the columns that named their slot first, then declaration
  // order. A column that named `card: 'meta'` and did not fit takes a second line of its own, so the
  // line never loses a value to it.
  const candidates = inputs.flatMap((_c, index) =>
    drawn(index) && index !== answer ? [index] : [],
  )
  const slotNamed = (index: number): number => (inputs[index]!.cardFirst === true ? 0 : 1)
  const first = candidates
    .toSorted((a, b) => slotNamed(a) - slotNamed(b))
    .slice(0, 2)
    .toSorted((a, b) => a - b)
  const third = candidates.find(
    (i) => !first.includes(i) && inputs[i]!.cardFirst === true && places[i] === 'meta',
  )
  // A pill beside a figure does not fit on one line at 390 and neither can end in an ellipsis: the
  // second takes the line below, and a named third waits in the details.
  const stacked = first.length === 2 && tooWide(inputs[first[0]!]!.kind, inputs[first[1]!]!.kind)
  const lines = third === undefined || stacked ? first : [...first, third]
  const capOf = (c: PlanInput, index: number): number | null => {
    const sized = c.content !== undefined && c.content.short === undefined
    if (!flexible[index] || rest[index] || !(grid || sized)) return null
    const cap = capWidthPx(c, widths[index]!)
    if (grid || cap === null) return cap
    return Math.max(cap, longestPx(c, options.contentCh?.[c.id]))
  }
  const columns = inputs.map((c, index): PlannedColumn => ({
    id: c.id,
    kind: c.kind,
    place: places[index]!,
    priority: priorities[index]!,
    pin: index === identity ? 'start' : c.pin,
    identity: index === identity,
    visible: visible[index]!,
    widthPx: widths[index]!,
    minPx: mins[index]!,
    flex: flexible[index]!,
    capPx: capOf(c, index),
    rest: rest[index]!,
    cardDetail: c.cardFirst === true && c.card[0] === 'detail',
    phoneKeep:
      index === identity ||
      places[index] === 'kebab' ||
      index === firstValue ||
      index === firstMeta,
    phoneValue: answer === index,
    phoneMeta:
      lines[0] === index
        ? 1
        : lines[1] === index
          ? stacked
            ? 3
            : 2
          : lines[2] === index
            ? 3
            : null,
  }))
  return { columns, fullAt, reducedFrom, demoted }
}

/** The plan of a table's kind columns. */
export function planTable<T>(
  columns: readonly KindColumn<T>[],
  options: PlanOptions = {},
): TablePlan {
  return planInputs(
    columns.map((column) => specOf(column) as PlanInput),
    options,
  )
}
