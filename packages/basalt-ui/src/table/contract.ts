/**
 * Table contract: the public types of `DataTable`, `useDataTable` and the table state. Types
 * only, no value symbols. Sketched in docs/v3/concepts/data-table.md section 4.
 *
 * Edge: `table -> controls` only. No composite `.d.ts` names `ui/*`, so the virtual list arrives
 * as `TableVirtualLike` from `core/ports`.
 */
import type { ReactNode } from 'react'
import type { Action } from '../core/action'
import type {
  Box,
  ControlHandle,
  DetailHost,
  DragLike,
  IconComponent,
  ListFocus,
  Phase,
  QueryStateLike,
  TableVirtualLike,
  Tone,
} from '../core/ports'
import type { CalendarDate } from '../core/format'
import type { EnterDelay } from '../core/enter'
import type { Empty } from '../core/phase'
import type { FocusLink } from '../core/list-link'

// ---- State (what the URL and saved views carry) -------------------------------------------

export type Priority = 1 | 2 | 3
export type CardSlot =
  | 'title'
  | 'subtitle'
  | 'badge'
  | 'value'
  | 'meta'
  | 'edit'
  | 'detail'
  | 'hidden'

/**
 * A table's column ids and, per id, the values its filter holds: a status column's options, a
 * string for any other column. `ColumnKeysOf<typeof columns>` reads it off a column list, so the
 * request, the state and the codec of that table name only its columns; the default is loose.
 */
export type ColumnKeys = { readonly [id: string]: string }

/** The id of a column of `K`. */
export type ColumnId<K extends ColumnKeys = ColumnKeys> = keyof K & string

/**
 * One column's filter. `contains` and `anyOf` hold the values the cell may contain or equal;
 * `range` holds `[from, to]`, both inclusive, `''` for an open end: decimal text on a numeric
 * column, `YYYY-MM-DD` days on a date column. A server table maps each model to its query. Over
 * typed columns `id` is one of them and a status column's `values` are its options.
 */
export type FilterModel<K extends ColumnKeys = ColumnKeys> = {
  [Id in ColumnId<K>]: {
    id: Id
    op: 'contains' | 'anyOf' | 'range'
    values: readonly K[Id][]
  }
}[ColumnId<K>]

/** Everything that changes the rows a server returns; display toggles never touch it. */
export type TableRequest<K extends ColumnKeys = ColumnKeys> = {
  q: string
  filters: FilterModel<K>[]
  sort: { id: ColumnId<K>; desc: boolean }[]
  page: number
  pageSize: number
  /**
   * The order the user gave a status column's categories, by column id: the column sorts by it and
   * its filter lists the options in it. Absent, the declared `options` order holds.
   */
  ranks?: { readonly [Id in ColumnId<K>]?: readonly K[Id][] }
}

/**
 * What a reader changed about how the table shows, on the device and in a saved view, never in the
 * URL. `order` lists column ids in the order the reader gave them (the identity column stays first
 * and `actions` last); `pinned` lists the ids a reader pinned to the start of a grid. Absent or
 * empty, the declared order holds and nothing is pinned.
 */
export type TableDisplay<K extends ColumnKeys = ColumnKeys> = {
  visibility: Record<string, boolean>
  collapsed?: readonly string[]
  order?: readonly string[]
  pinned?: readonly string[]
  /** Column widths in px a reader set by dragging a header edge, by column id; absent, the kind's width. */
  widths?: Readonly<Record<string, number>>
  /** The body's row height; absent, the table's declared `rowHeight`, else the app's density. */
  rowHeight?: RowHeight
  /**
   * The column a reader grouped the rows by (client mode), `null` for none; absent, the declared
   * `group.by` holds.
   */
  groupBy?: ColumnId<K> | null
  /** The footer reduce a reader picked per column id, `'none'` for none; absent, the declared `footer`. */
  aggregates?: Readonly<Record<string, Aggregate | 'none'>>
  /**
   * The id of the layout the rows are drawn in; absent is `table`. An id the table does not offer
   * (a saved view from an app that since dropped a layout) draws the table, with a dev warning.
   */
  layout?: string
}

/**
 * The layouts the kit draws itself, all from the one model: `table`; `list`, one line per record
 * from the columns' card slots; `board`, columns by a `select` column whose `commit` a drop calls,
 * or read-only by a `status` column with `board: true`;
 * `gallery`, a grid of cards from the same slots. Each is a layout spec the table resolves with its
 * own label, hint and glyph; an app adds its own as a `TableLayoutSpec`.
 */
export type BuiltinLayout = 'table' | 'list' | 'board' | 'gallery'

/**
 * What an app's layout draws from: the rows the view shows (searched, filtered, sorted, the current
 * page), in the order the table would draw them, and the table's own ways to open a row.
 */
export type TableLayoutView<T> = {
  readonly rows: readonly T[]
  /** The id `getRowId` gives the row. */
  rowId(row: T): string
  /** Opens the row as a click or Enter on a table row does: its `onRowActivate`, `detail` or derived sheet. */
  open(row: T): void
  /** The row whose detail is open, or that the page named (`activeRowId`). */
  readonly activeId: string | undefined
  /** The table, for the parts a layout may draw itself (`DataTableBody`, `BulkBar`, `TablePager`). */
  readonly table: DataTableInstance<T>
}

/**
 * A layout an app adds to the view row: the toggle, `+ View`'s menu and a saved view name it by
 * `id`. `render` draws the ready rows; the table keeps the bulk bar, the pager, the detail host and
 * the loading, empty and error frames around it, so a layout draws records and nothing else.
 *
 * @example
 * const timeline: TableLayoutSpec<Deal> = {
 *   id: 'timeline',
 *   label: 'Timeline',
 *   hint: 'Deals on their close date',
 *   icon: CalendarRange,
 *   render: (view) => <DealTimeline deals={view.rows} onOpen={view.open} />,
 * }
 */
export type TableLayoutSpec<T> = {
  /** Unique in the table, never a built-in's id: the value a saved view stores. */
  id: string
  label: string
  /** The one line `+ View`'s menu prints under the label. */
  hint?: string
  icon: IconComponent
  render(view: TableLayoutView<T>): ReactNode
}

/** A body row height, in the density words: the row of `dense`, `normal` or `comfortable` (`--basalt-row-h`). */
export type RowHeight = 'dense' | 'normal' | 'comfortable'

/** A footer or group reduce: `count` counts the rows with a value, the rest read a numeric column. */
export type Aggregate = 'sum' | 'mean' | 'min' | 'max' | 'count'

export type TableState<K extends ColumnKeys = ColumnKeys> = {
  v: 1
  request: TableRequest<K>
  display: TableDisplay<K>
}

// ---- Pieces the sketch names but does not spell out ---------------------------------------

/**
 * A from-to day picker a date column's range filter draws, passed by value so `./table` adds no
 * peer: `DateRangePicker` from `basalt-ui/ui/date-picker` fits. Days are `YYYY-MM-DD`.
 */
export type DateRangeLike = (props: {
  'aria-label': string
  value: { from?: CalendarDate | null; to?: CalendarDate | null } | null
  onChange: (value: { from: CalendarDate; to: CalendarDate }) => void
  className?: string
}) => ReactNode

/** Facet counts a server returns for the current request, by column id then value. */
export type Facets = Record<string, readonly { value: string; count: number }[]>

/** Server-computed footer values by column id. */
export type Totals = Record<string, number | string | null>

/**
 * A column built by a kind constructor of `col<T>()`; a raw column or free `cell` is not one. `Id`
 * is its id as the constructor wrote it (the key, or the `id` option); `V` the values its filter
 * holds (a status column's options). The row-actions column has no id a state may name (`never`).
 */
export type KindColumn<T, Id extends string = string, V extends string = string> = {
  readonly __brand: 'KindColumn'
  readonly id: Id
  readonly __row?: (row: T) => void
  /** Type only: the values the column's filter holds. */
  readonly __values?: V
}

/**
 * Refuses a state handle whose codec holds a column, or a status option, the list does not have. A
 * list with data-named ids (`string`) cannot be checked and takes any handle.
 */
export type CodecWithin<
  K extends ColumnKeys,
  C extends readonly KindColumn<never, string, string>[],
> =
  string extends ColumnIdOf<C>
    ? unknown
    : [keyof K] extends [ColumnIdOf<C>]
      ? K extends Pick<ColumnKeysOf<C>, keyof K & ColumnIdOf<C>>
        ? unknown
        : { codecError: 'the codec holds an option its column does not have' }
      : { codecError: 'the codec holds a column this table does not have' }

/** The id union of a column list. */
export type ColumnIdOf<C extends readonly KindColumn<never, string, string>[]> = C[number]['id']

/** The `ColumnKeys` of a column list: each id with the values its filter holds. */
export type ColumnKeysOf<C extends readonly KindColumn<never, string, string>[]> = {
  [Col in C[number] as Col['id']]: Exclude<Col['__values'], undefined>
}

/**
 * How a row draws apart from the rest, which the table CSS reads: `muted` draws its ink as secondary
 * (a paused, closed or empty record), `error` grounds its cells in the bad tint. With `text` each
 * value cell shows that one text in place of its value (`No sales`); the name and actions stay. In the
 * narrow tiers (below the table's card threshold) the first value cell the tier keeps speaks it, wrapped
 * onto as many lines as it needs, and the other value cells stay empty. The common row has none.
 */
export type RowState = 'muted' | 'error' | { state: 'muted' | 'error'; text: string }

/**
 * The tone a row carries as a bar at its start edge, the full height of the row however many lines its
 * cells wrap onto. A bare tone is a mark for the eye; `{ tone, label }` also speaks `label` once, to a
 * screen reader, in the row's name cell. The bar has no copy of its own: name its tones in a legend
 * (`LegendEntry` takes a `tone`).
 */
export type RowTone = Tone | { tone: Tone; label: string }
/** Structural state handle (a `ControlHandle` of `table: field.composite(...)` satisfies it). */
export type StateHandle<S> = { useValue(): [S, (next: S) => void] }

/** What a bulk action runs on: the ticked rows and the selection they came from. */
export type BulkTarget<T> = { rows: readonly T[]; selection: Selection }

/**
 * The `t.table` escape (concept section 4, rung 4): a read view of what the table shows, for an
 * own composite, a board over the same rows or an export. Structural on purpose: no engine type
 * crosses the public `.d.ts`, so the library under the table can change without a break here.
 */
export type TableEscape<T> = {
  /** The page in body order (client: after sort, filter and paging; server: the rows it sent). */
  readonly rows: readonly { readonly id: string; readonly original: T }[]
  /** Every row matching the request: all pages on a client table, the loaded page on a server one. */
  readonly matched: readonly T[]
  /**
   * The visible columns in order, without the actions column; `value` is the kind's raw value, `text`
   * what its cell shows in words (an own cell's `text`), the one an export writes.
   */
  readonly columns: readonly {
    readonly id: string
    readonly header: string
    value(row: T): unknown
    text(row: T): string
  }[]
}

/** What `useDataTable` returns and `DataTable` and the parts consume; read it through `table`. */
export type DataTableInstance<T> = {
  readonly __brand: 'DataTableInstance'
  readonly __row?: (row: T) => void
  readonly table: TableEscape<T>
}

// ---- Mode, selection, views, actions ------------------------------------------------------

/**
 * `client` has no `rowCount`; a server table has either a `rowCount` or a `cursor`, never both.
 * The `never` keys make the exclusion a type error rather than an accepted excess property.
 */
export type Mode =
  | { kind: 'client' }
  | {
      kind: 'server'
      rowCount: number | undefined
      cursor?: never
      facets?: Facets
      totals?: Totals
    }
  | {
      kind: 'server'
      cursor: { hasNext: boolean; fetchNext(): void }
      rowCount?: never
      facets?: Facets
    }

export type Selection =
  | { kind: 'ids'; ids: readonly string[] }
  | { kind: 'all-matching'; request: TableRequest; excluded: readonly string[]; count: number }

/** A saved view: a name over the table state it restores, a tab in the view row. */
export type View = {
  id: string
  name: string
  state: TableState
  /** The view a bare address opens; at most one per table. */
  default?: boolean
  /** Who sees it. Written only through a store with `share`; absent reads as private. */
  sharing?: 'private' | 'shared'
}

/**
 * Where a table's views live when not on the device. `list` returns them in the reader's order (the
 * tabs' order). The optional members are capabilities: without `reorder` the tabs do not move,
 * without `share` the panel has no sharing row, without `count` a tab shows no count.
 */
export type ViewStore = {
  list(table: string): Promise<View[]>
  save(table: string, v: View): Promise<void>
  remove(table: string, id: string): Promise<void>
  /** Writes the order of every view, by id. */
  reorder?(table: string, ids: readonly string[]): Promise<void>
  /** The store can show a view to others: the panel offers private and shared. */
  share?: boolean
  /** How many rows the view matches, for its tab; `undefined` when unknown. */
  count?(table: string, view: View): Promise<number | undefined>
}

// ---- Props --------------------------------------------------------------------------------

export type Scrollport = 'fill' | { maxRows: number }

export type DataTableProps<T, I = unknown> = {
  table: DataTableInstance<T>
  detail?: DetailHost
  /**
   * A chart's focus (`useFocusScope(rows, …)` or `useChartFocus`), one of four forms. A hover paints
   * the rows it changes: the table never renders for it.
   *
   * - The scope or handle over the same rows: a row maps to its item by `getRowId`, so sort and
   *   filter keep the link. Pointing at a row or moving the table's own row focus onto it focuses its
   *   item; an item focused elsewhere marks its row, and a chart's keyboard step onto it scrolls the
   *   row into view while it is mounted. A row whose id names no item dims with the rest.
   * - `{ focus, id }`: the same records in another array, `id(item)` the row's id.
   * - `{ focus, holds }`: items of another grain; `holds(row, item)` is true for every item the row
   *   stands for (the hours of a window, the probe a finding sits under). Pointing at a row focuses
   *   every item it holds (`focus.hold`; a cartesian chart draws a run as one x band); a focused item
   *   marks every row that holds it, and the rest dim. A row that holds nothing clears the focus.
   * - `{ focus, series }`: one row per series of the chart; `series(row)` is its key. Pointing at a row
   *   emphasises that series across every x; a series emphasised elsewhere (the legend) marks its row.
   *
   * @example
   * <DataTable table={windows} focus={{ focus, holds: (w, h) => h.at >= w.from && h.at <= w.to }} />
   */
  focus?: ListFocus<T> | FocusLink<T, I> | undefined
} & (
  | { height?: 'auto' | Scrollport; virtual?: never }
  | { height: Scrollport; virtual: TableVirtualLike }
) & {
    /**
     * The drag engine of the board layout: `drag` from `basalt-ui/ui/sortable-list`. Without it a
     * board card moves by its menu alone.
     */
    drag?: DragLike
  }

/** The options of the detail door, shared by the two forms that open one (`detail`, or `detailById` alone). */
type DetailDoor<T> = {
  /** The title of a row's detail entry (the aside or sheet header); the table label when absent. */
  detailTitle?: (row: T) => string
  /**
   * The title of a record opened by id (see `detailById`): a page that titles a record by its id
   * passes the same function as `detailTitle` reads, so one record has one title however it opened.
   * The table label when absent.
   */
  detailTitleById?: (id: string) => string
  /**
   * A string field of row ids that holds the open row: activating a row writes its id, closing
   * the sheet calls `clear()` (on a `history: 'push'` field the close is an entry of its own, so Back
   * after it returns to the open record; a name that matches no row is cleared as a replace), and a value that names a loaded row opens its detail on load, on
   * a share link and on Back. Without it the open row lives in component state. A host
   * that closes on its own (the page's aside, a caller's panel) clears it too, once a row has
   * shown there, as long as it reports `isOpen`. Pass a stable handle across renders.
   */
  detailState?: ControlHandle<string>
  /**
   * The body of a record the page fetches by id: without `detail` it is every row's body (an
   * activation opens `detailById(getRowId(row), box)`, so the body is written once), with `detail` it
   * is the body of a record no loaded row has, for a `detailState` field that names an unloaded id (a
   * share link after the record left the filters, a row on another page of a server table). Once the
   * query settles the door opens with it, titled by `detailTitleById` (the table label when absent).
   * Closing clears the field. Without it a field naming an unloaded id is cleared and a dev warning
   * names the table and the id.
   */
  detailById?: (id: string, box: Box) => ReactNode
  /**
   * How the record opens until the reader picks another from the panel's `Open as` menu, as
   * `Peek`'s `defaultPresent`: `peek` is the side panel, `window` a floating window, `page` the main
   * area, `drawer` a short panel at the foot of the main area, a third of it tall, that drags up to
   * the whole area while the rows above stay live, `corner` a small panel at the bottom end corner of
   * the main area, as tall as the record up to 60% of it. Without a shell, or on a phone, `drawer`
   * and `corner` are a bottom sheet that rests at a third of the screen and drags to full; the other
   * values are the sheet. Default `peek`. A basalt form in the record asks before a close or another
   * row drops its unsaved edits.
   */
  detailDefaultPresent?: 'peek' | 'window' | 'page' | 'drawer' | 'corner'
  onRowActivate?: never
  activeRowId?: never
}

/** One page field the table filters by: a row stays while `match(row, value)` holds. */
export type PageFilter<T, V = unknown> = {
  state: ControlHandle<V>
  match: (row: T, value: V) => boolean
}

/** The filters of `UseDataTable`, one per field, each predicate typed by its own field's value. */
export type PageFilters<T, F extends readonly unknown[]> = { [K in keyof F]: PageFilter<T, F[K]> }

/** A group the page declares before it holds the rows (`group.heads`). */
export type TableGroupHead = {
  /** The value its rows group under: a date column's day as `2026-09-02`, else the column's words. */
  value: string
  /** How many rows the group has, loaded or not. */
  count: number
  /** The heading in words; default: the column's own heading once a row is loaded, else the value (a day as a date). */
  label?: string
}

export type UseDataTable<
  T,
  F extends readonly unknown[] = readonly [],
  C extends readonly KindColumn<T, string, string>[] = readonly KindColumn<T>[],
  K extends ColumnKeys = ColumnKeysOf<C>,
> = {
  id: string
  label: string
  /**
   * The error arm's line, printed as written. Without it the line names the enclosing card's title,
   * else `label`, in its own casing ("Could not load “Issues”."). Pass it for another sentence.
   */
  errorTitle?: string | undefined
  /**
   * The quick search box's placeholder, printed as written. Without it the box says "Search
   * {label}". Its accessible name stays "Search" either way.
   */
  searchPlaceholder?: string | undefined
  /**
   * The kind columns, in declared order. Their ids type the rest: `group.by`, the state handle's
   * sort, filter and rank ids, and a status column's filter values, so a stale id does not compile.
   */
  columns: C
  /** Optional while `phase` is a pending query: the table shows its loading phase until rows arrive. */
  data?: readonly T[] | undefined
  getRowId: (row: T) => string
  /**
   * The id of the change a row stands for, or `undefined` for none. The row, and every `ChangeMark`
   * and other part of that id on the page, light together under the pointer or the keyboard. Such a
   * table's rows take the keyboard even with nothing to activate.
   *
   * @example
   * getChangeId: (ticket) => ticket.id
   */
  getChangeId?: ((row: T) => string | undefined) | undefined
  mode: Mode
  /**
   * The table state's handle: `field.composite(tableCodec(c.codec(columns)))` over the columns, or
   * over some of them (columns built from data beside fixed ones): a column the codec does not hold
   * has no sort and no column filter.
   */
  state?: StateHandle<TableState<K>> & CodecWithin<NoInfer<K>, NoInfer<C>>
  phase?: Phase | QueryStateLike
  /**
   * The rows the page expects: a table that mounts loading draws this many skeleton rows, so the
   * frame does not jump when they arrive. A paged table caps it at the page size; once rows have
   * shown, loading keeps their last height instead, and a server table with a `rowCount` plans its
   * own page. A whole number of at least one.
   *
   * @default 6
   */
  bodyRows?: number
  /**
   * A fixed clock in epoch ms for the relative-time cells (a fixture, a test). Without it they read
   * the clock and tick once a minute.
   */
  now?: number
  /**
   * Why the table has no rows, and what to do about it: its `cause` replaces the default sentence
   * and its `action` renders beside it. A table with no rows left by the page's `filters` shows the
   * `cause` with Clear filters; one filtered by its own search or column filters keeps the
   * no-matches sentence (naming the search only when a phrase is set) and Clear filters;
   * `null` and `undefined` both keep the default.
   * A page that filters the rows itself passes `filtered: { reset }`: the empty arm then offers
   * Clear filters (calling `reset`) in place of `action`, and the table's own filters clear with it.
   */
  empty?: Empty | null
  /**
   * Page fields that narrow a client table's rows (a Section's filters over it): each is a field
   * handle (`state`) with a row predicate, `match(row, value)` typed by that field's value. A field off its
   * default keeps only the rows its predicate accepts; with none left the empty arm offers Clear
   * filters, which clears exactly these fields (and the table's own search and filters). Ignored on
   * a server table, whose rows are the server's to filter.
   *
   * @example
   * filters: [{ state: store.field.project, match: (row, project) => row.project === project }]
   */
  filters?: PageFilters<T, F>
  resetOn?: readonly unknown[]
  /**
   * What a narrow table becomes: `cards` (the default), a list row: the title, up to two muted meta
   * values under it (a column that names `card: 'meta'` and does not fit takes a second line),
   * the answering value (the card's `value`) at the right edge, and every other column behind the tap; `fields`, the label-and-value grid, each value on a line of its own named
   * by its column header, for a table that is a form of facts; `scroll`, the table scrolling sideways
   * with its first column pinned; or `columns`, the table keeping its header and three columns (the
   * name, the column placed in the card's `value` and the first placed in its `meta` that draws a
   * meter, a delta or a status, else the first placed in it) while the rest move to the row's details:
   * a long numeric table that must keep its answer in view at 390.
   *
   * @default 'cards'
   */
  phone?: 'cards' | 'fields' | 'scroll' | 'columns'
  /**
   * With `phone: 'fields'`, a column with no value for a row leaves that row's card, its label
   * included, where the table would draw the dash. The wide table keeps the dash. A value is absent as
   * the dash reads it (`null`, `undefined`, `NaN`, an empty list, or a column's own `absent`); a
   * `spark`, the actions and an editable `select` always stay.
   *
   * @example
   * useDataTable({ columns, data, mode: { kind: 'client' }, phone: 'fields', phoneBlank: true })
   */
  phoneBlank?: boolean
  /**
   * How the table draws its rules. `reading` draws a hairline under each row and drops columns by
   * `priority` as the table narrows: a list a reader scans down and summarises. `grid` draws a rule
   * between every two cells, compact rows and tabular figures, keeps every visible column and
   * scrolls sideways inside its scroller with the identity column pinned: working data a reader
   * compares across and down.
   *
   * @default 'reading'
   */
  variant?: 'reading' | 'grid'
  /**
   * Whether a header draws its column icon (each kind's default or the `headerIcon` a column names). The
   * reading look keeps a header to its label, so a right-aligned label ends where its figures end; the
   * grid look names each column by kind.
   *
   * @default false in the reading look, true in the grid look
   */
  headerIcons?: boolean
  /**
   * Whether a reader may change column widths. `false` draws no resize handle, offers no width preset or
   * width reset in the menus, and ignores widths a view or URL stored.
   *
   * @default true
   */
  resizable?: boolean
  /**
   * The width below which the table becomes cards (`regular` is 480 px, `wide` 800 px, `always` never a table).
   *
   * @default 'regular'
   */
  cardsBelow?: 'regular' | 'wide' | 'always'
  /**
   * The pager: `pages` steps through numbered pages, `more` is a Load more button, `none` shows every row.
   *
   * @default 'none' on a client table, 'more' on a cursor table, 'pages' on any other server table
   */
  pager?: 'pages' | 'more' | 'none'
  /**
   * The page sizes the `pages` pager offers, as whole numbers; the current size is always offered too, in
   * ascending order.
   *
   * @default [10, 25, 50, 100]
   */
  pageSizes?: readonly number[]
  /**
   * The page size of a table nobody has touched, read once at mount: a whole number from 1 to the largest
   * page size. A state handle (`state`) or a URL codec carries its own and wins.
   *
   * @default 25
   */
  pageSize?: number
  /**
   * The body's row height until a reader picks one in a view: the density row of `dense` (2rem),
   * `normal` (2.5rem) or `comfortable` (3rem); the head keeps its height. Absent, the app's density.
   */
  rowHeight?: RowHeight
  /**
   * Whether a right click, a long press or Shift+F10 on a row, gallery card or board card opens its
   * menu where the pointer is. A row or gallery card lists the entries of its "..." button (the
   * `c.actions` column), then Open, Open in new tab and Copy link where its name is a link, and Copy
   * value for the cell hit; with neither actions nor a declared activation it keeps the browser's
   * menu. A board card lists its moves, the row actions, Open and Select, then Open in new tab and
   * Copy link where the record has an address, with or without actions or an activation (a card of a
   * read-only board has no moves, and its Open follows its link). Shift+right
   * click, a field, prose and code keep the browser's menu.
   *
   * @default true
   */
  contextMenu?: boolean
  /**
   * Whether a column header opens its menu (sort, filter, move, pin, group, hide). `false`: a header is
   * plain text with no button and no context menu; a sorted or filtered column keeps its mark, and
   * column resizing is `resizable`'s.
   *
   * @default true
   */
  columnMenu?: boolean
  /**
   * A row-number column after the tick: the row's place in the request (it runs on across groups and
   * pages). In the grid look it stays pinned with the tick and the identity column; a card hides it.
   */
  rowNumbers?: boolean
  /**
   * The column that takes the width the others leave, in the reading look. Without it the columns with
   * no cap share that width, and with none of those the name column takes it. A column sized to its
   * content first grows to its longest loaded value. A width the reader dragged wins over it, and a
   * column the reader hid leaves the default in charge. The named column counts as priority 2 at
   * least, so no tier drops it first; its width then counts in the card
   * threshold, as with `priority: 2` on the column.
   *
   * @example
   * useDataTable({ columns, data, mode: { kind: 'client' }, restColumn: 'note' })
   */
  restColumn?: ColumnIdOf<C>
  /**
   * The rows grouped by a column, until a reader picks another column or none in a view. A type
   * error unless `mode.kind` is `'client'` (enforced in `useDataTable` at the call site).
   */
  group?: {
    by: ColumnIdOf<C>
    summary?: (rows: readonly T[], box: Box) => ReactNode
    /**
     * While the rows are grouped by `by`, its column folds into the group rows: drawn there, not in
     * each row (a space or a team the rows share is no fact of their own). Flat, the column shows; a
     * reader who shows or hides it from the columns menu decides.
     */
    fold?: boolean
    /**
     * Every group starts closed, whichever column the rows are grouped by. The groups a reader
     * opens are kept in the display state, so a saved state still wins. A search or filter opens
     * every group while it narrows the rows, and a header click then does nothing.
     */
    startClosed?: boolean
    /**
     * The groups the page knows before it holds their rows, drawn in this order with their counts,
     * with no rows too. A head's reduces, `summary` and tick wait until all its rows are loaded.
     * The grouping is then fixed to `by` (no reader regroups rows that are not there), the table
     * never pages, and it draws no column footer while rows are missing. A search or column filter
     * reads loaded rows only, so while one narrows the table the heads are set aside.
     *
     * @example
     * group: { by: 'day', startClosed: true, heads: days, onOpen: (day) => load(day) }
     */
    heads?: readonly TableGroupHead[]
    /**
     * A declared head is open: by a click, by `startClosed: false` or by the saved view. Called once
     * per opening, after the table has rendered; load that group's rows and add them to `data`.
     */
    onOpen?: (value: string) => void
  }
  /**
   * Nested rows (client mode only, never with `group`): each row is drawn under the row
   * `parentOf` names, one level deeper, with the indent and the expander the table draws in its
   * first column; a row whose parent is absent, itself or below it is a root. Sort orders the rows
   * within each level, a search or filter keeps every match with the rows above it, and the table
   * becomes a tree grid (Right opens a row or steps into it, Left closes it or steps to its parent).
   * A closed row's id is kept in the display state, so it survives a reload and a saved view. With
   * `startClosed` every row starts closed and the ids kept are the opened ones. A
   * nested table shows every row: it never pages.
   *
   * @example
   * nested: { parentOf: (issue) => issue.waitsOn[0] }
   *
   * With `blank`, a row below the root draws nothing in a cell with no value, where the root rows draw the
   * dash: the continuation rows of a list (the names behind a count) carry a value in one column only.
   *
   * @example
   * nested: { parentOf: (vote) => vote.parent, blank: true }
   */
  nested?: {
    parentOf: (row: T) => string | null | undefined
    blank?: boolean
    startClosed?: boolean
  }
  /**
   * A row that draws apart from the rest, closed to the tone set: `muted` or `error`, with an
   * optional `text` that replaces its value cells (spoken once, wrapped, in a narrow tier). Return
   * `undefined` for the common row, which stays plain.
   *
   * @example
   * rowState: (p) => (p.sales === 0 ? { state: 'muted', text: 'No sales' } : undefined)
   */
  rowState?: (row: T) => RowState | undefined
  /**
   * A tone each row carries as a bar at its start edge, the full height of the row (a row whose names
   * wrap onto three lines has a bar of three), drawn in every tier. Return `undefined` for a row with
   * no bar. `{ tone, label }` speaks `label` once per row; pair the tones with a legend entry by
   * `tone` so a reader can name them. It combines with `rowState` and `enterDelay`: the bar arrives
   * with its row.
   *
   * @example
   * rowTone: (v) => (v.outlier ? { tone: 'warn', label: 'Outlier' } : v.suggested ? 'accent' : 'neutral')
   */
  rowTone?: (row: T) => RowTone | undefined
  /**
   * When each row arrives, in ms after it mounts: a row fades in and rises 4 px at the delay you
   * return, so a table can build in step with something else on the page. `undefined` leaves that
   * row there at once. Reduced motion shows every row at once. A windowed table (`virtual`) ignores
   * it, since its rows mount again on every scroll.
   *
   * @example
   * enterDelay: (vote) => wave.delayOf(vote.id)
   */
  enterDelay?: EnterDelay<T>
  selection?: { bulk: Action<BulkTarget<T>>[]; selectAll?: boolean }
  views?: { store?: ViewStore }
  /**
   * The layouts a reader may pick in the view row, in toggle order; the view saves the pick's id. A
   * built-in is named by its id, an app's own layout is a `TableLayoutSpec`. One layout draws no
   * toggle. `board` needs a client table with a `c.select` column (its `commit` is the drop) or a
   * `c.status` column with `board: true` (read-only: no drag, no move; a card with an address is its
   * link) and is left out with a dev warning otherwise.
   *
   * @default ['table']
   * @example
   * layouts: ['table', 'board', timeline]
   */
  layouts?: readonly (BuiltinLayout | TableLayoutSpec<T>)[]
} & (
  | (DetailDoor<T> & { detail: (row: T, box: Box) => ReactNode })
  | (DetailDoor<T> & { detail?: never; detailById: NonNullable<DetailDoor<T>['detailById']> })
  | {
      /**
       * What a tap, a click or Enter on a row does. Absent (and without `detail`), a row opens the sheet
       * derived from its columns. `false`: rows open nothing, so there is no derived sheet and no row
       * tab stop (ticks, nested rows and the grid look keep theirs); a column a tier or the phone card
       * leaves off is then reachable nowhere else.
       */
      onRowActivate?: ((row: T) => void) | false
      /**
       * The id of the row the page has open (a detail the page draws itself): that row is drawn as
       * the selected row and carries `aria-current`. With `detail` the table knows the open row itself.
       */
      activeRowId?: string
      detail?: never
      detailTitle?: never
      detailTitleById?: never
      detailState?: never
      detailById?: never
      detailDefaultPresent?: never
    }
)
