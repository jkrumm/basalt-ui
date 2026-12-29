import { Fragment, useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { ActionRunScope } from '../core/action-run'
import type { ComponentType, CSSProperties, ReactElement, ReactNode, RefObject } from 'react'
import { flushSync } from 'react-dom'
import { BOARD_LANE_WIDTH, boardLanes } from '../core/board-lane'
import type { Action } from '../core/action'
import { CardEditing } from '../core/card-editing'
import { CardMenu } from '../core/card-menu'
import { CardSlides } from '../core/card-slides'
import { Chevron } from '../core/chevron'
import { cn } from '../core/cn'
import { commitsDraft, confirmsComposition } from '../core/commit-key'
import { useFormat } from '../core/format'
import { landing } from '../core/drag-landing'
import { common } from '../core/messages/common'
import { kanban } from '../core/messages/kanban'
import { useMessages } from '../core/messages/use-messages'
import type { DragData, DragEdge, DragLike, Tone, VirtualLike } from '../core/ports'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { ScrollArea } from '../ui/scroll-area'
import { Segmented } from '../ui/segmented'
import { statusVariants } from '../ui/status'
import { RichTooltip } from '../core/rich-tooltip'
import type { ColumnRef, KanbanCardProps, Move } from './contract'

type CardMove<C extends string> = Exclude<KanbanCardProps<C>['move'], 'static'>

/** One swimlane, as `rows` declares it. */
type BoardRow = NonNullable<BoardRows<string, { id: string }>['rows']>[number]

type BoardBase<C extends string, T extends { id: string; title: string }> = {
  /** The board's accessible name. */
  label: string
  /** In order. `tone` draws the dot before the name; `total` is a formatted sum (`$37,920`). */
  columns: readonly {
    id: C
    label: string
    tone?: Tone | undefined
    total?: string | undefined
    /** Takes no card, by drag or by menu. */
    disabled?: boolean | undefined
    /**
     * The column's own actions (a sort, a clear), behind a "..." button at the end of its head, also
     * on a right click or Shift+F10 there; a `disabled` column keeps them. None without an entry.
     */
    menu?: readonly Action[] | undefined
  }[]
  /**
   * Adds a card where the reader points: with it every enabled column head, every cell of a swimlane
   * row and every matrix cell draws a plus button that calls it with the place (`row` is set in a
   * swimlane cell). A column head's plus is always drawn; a swimlane or matrix cell's shows on hover
   * and on focus inside the cell, and always under a coarse pointer, and stays a tab stop while hidden.
   * A `disabled` column draws none, and what an add prefills is the app's.
   * With `onCreate` a plus opens the inline field and does not call it.
   */
  onAdd?: ((at: { column: C; row?: string }) => void) | undefined
  /** The accessible name of a plus button and of its inline field, default "Add to <column>" (`<row> · <column>` in a swimlane cell). */
  addLabel?: ((at: { column: C; row?: string }) => string) | undefined
  /**
   * Adds a card by its title: with it the plus buttons (where `onAdd` draws them) open a one-line
   * field at the end of that cell. Enter calls this with the trimmed title, clears the field and
   * keeps it open; an empty Enter does nothing. Escape clears a typed title and closes an empty
   * field, and so does leaving an empty one. The card appears once `items` carries it, and what
   * the title parses to is the app's. A rejected promise puts the title back into an empty field with
   * its message; over a new draft the message names the failed title.
   */
  onCreate?: ((at: { column: C; row?: string; title: string }) => void | Promise<void>) | undefined
  /** The inline field's placeholder, default its accessible name. */
  createPlaceholder?: string | undefined
  /** Every column's cards in order; a column's count is its length, less the cards of `counted: false` rows. */
  items: Readonly<Record<C, readonly T[]>>
  /**
   * The one column shown below the regular container tier, where a switch above the board picks
   * it. Pass it with `onActiveChange` to hold it in a URL field: a controlled `active` without it
   * holds the switch still. Without `active` the board keeps its own, the first column at first.
   */
  active?: C | undefined
  onActiveChange?: ((column: C) => void) | undefined
  /**
   * Window every column: `VirtualList` from `basalt-ui/ui/virtual-list` and the fixed px height
   * of one card. The dragged card and the one just moved stay mounted. Not combined with `rows`.
   */
  virtual?: { list: VirtualLike; cardHeight: number } | undefined
  /**
   * A card id to bring into view, what a search picked: each change scrolls its column, the board and
   * the page to it once, shows its column below the regular tier and opens its folded row. An id
   * `items` does not carry yet is revealed when it arrives. Focus stays where it is. To show the
   * same card again, pass `undefined` first.
   */
  reveal?: string | undefined
} & BoardLayout<C, T>

/** The arrangement: columns side by side (with or without rows), or four cells under two axes. */
type BoardLayout<C, T> =
  | ({
      /**
       * `'matrix'` draws exactly four columns as a two by two grid, row by row: the first two on
       * top. It takes `axes` and no `rows`.
       */
      layout?: 'columns' | undefined
      axes?: never
    } & BoardRows<C, T>)
  | {
      layout: 'matrix'
      /** A matrix takes exactly four, as a tuple (`as const`). */
      columns: { readonly length: 4 }
      /** What the grid's two tracks (`across`) and two rows (`down`) stand for, in cell order. */
      axes: { across: readonly [string, string]; down: readonly [string, string] }
      rows?: undefined
      rowOf?: undefined
      folded?: undefined
      defaultFolded?: undefined
      onFoldedChange?: undefined
      onRowMove?: undefined
    }

/** Swimlanes: `rows` and `rowOf` together, or neither. */
type BoardRows<C, T> =
  | {
      rows?: undefined
      rowOf?: undefined
      folded?: undefined
      defaultFolded?: undefined
      onFoldedChange?: undefined
      onRowMove?: undefined
    }
  | {
      /**
       * Swimlanes, in order, under one strip of column headers: each row has a header that folds
       * it and one cell per column. A card moves between columns inside its own row, and to another row only with `onRowMove`.
       */
      rows: readonly {
        id: string
        label: string
        /**
         * Its cards stay put: not dragged, no drop on a card, a cell or the row's header, and no move into
         * or out of it in any card's menu. A card's own `menu`, `href` and `primary` work as everywhere.
         */
        static?: boolean | undefined
        /** `false`: its cells draw no plus and no inline field, while other rows keep theirs. */
        addable?: boolean | undefined
        /** `false`: its cards stay out of the column head counts. The row's own header still counts them. */
        counted?: boolean | undefined
      }[]
      /** The id of the row a card sits in; a card whose row is not listed is not drawn. */
      rowOf: (item: T) => string
      virtual?: undefined
      /**
       * The ids of the folded rows, controlled: pass it with `onFoldedChange` to hold the choice in a
       * URL field or a store. Without `onFoldedChange` it holds the rows still.
       */
      folded?: readonly string[] | undefined
      /** The rows folded at first (an app folds its empty rows) when `folded` is not passed; a row header then folds and opens it. */
      defaultFolded?: readonly string[] | undefined
      /** Called with every folded row's id, in the order of `rows`, after a row header folds or opens one. */
      onFoldedChange?: ((folded: readonly string[]) => void) | undefined
      /**
       * A card moves to another row: by a drop in that row's cell, which passes the cell's `column`
       * too (maybe its own) and calls no `onMove`, or by a drop on a row header (folded or open) and by
       * Move to <row> in its menu (the non-drag path), which pass no `column`: the card keeps it.
       * Without it a card stays in its row, no other row takes a drop and the menu lists no row. The
       * app moves the card (it sets what `rowOf` reads, and its column where one is passed).
       */
      onRowMove?:
        | ((move: { id: string; fromRow: string; toRow: string; column?: C }) => void)
        | undefined
    }

export type BoardProps<C extends string, T extends { id: string; title: string }> = BoardBase<
  C,
  T
> &
  (
    | {
        move?: never
        /** One card: a `KanbanCard` given `move` as it is, so its menu is the keyboard path. */
        card(item: T, move: CardMove<C>): ReactElement
        /** Every finished move, by drop or by menu: `index` is the card's final index in `to`, the end of `to` when `sorted`. */
        onMove(move: Move<C>): void
        /** The drag engine: `drag` from `basalt-ui/ui/sortable-list`. Without it the menu moves cards. */
        drag?: DragLike | undefined
        /**
         * The app keeps every cell in its own order (a date, a priority): a card moves between
         * columns, and between rows given `onRowMove`. No Move up or Move down, no drop inside a card's own column, and a dropped
         * card takes the place the app's order gives it.
         */
        sorted?: boolean | undefined
        /**
         * Whether a card's menu lists "Move to <column>" and "Move to <row>" (`'list'`, the default) or leaves
         * them to the app (`'app'`): the cards' own `menu` then carries the non-drag move (WCAG 2.5.7) and must not
         * be empty. A card's own `moveInMenu` wins. Move up and Move down stay.
         */
        moveInMenu?: 'list' | 'app' | undefined
      }
    | {
        /** A read-only board: no drag, no move in a card's menu, no `onMove`. */
        move: 'static'
        /** One card: a `KanbanCard` given `move` (`'static'`) as it is. */
        card(item: T, move: 'static'): ReactElement
        onMove?: never
        drag?: never
        sorted?: never
        moveInMenu?: never
      }
  )

/** The gap between cards, px: the step a virtual row adds under its card. */
const GAP = 10

/** How long a dropped card holds its place for an answer: past it, `items` is what shows. */
const PENDING_MS = 2000

/** A drop the app has not answered: `items` still has the card where it was lifted. */
type Pending<C extends string> = {
  id: string
  /** Where `items` had it (`placeOf`): the answer is any change of it. */
  place: string
  /** Shown as applied until then; without it the app places the card, and it waits unseen. */
  move?: Move<C>
}

/** A card's cell and neighbours: what a move of it changes, and a change elsewhere does not. */
function placeOf<T extends { id: string }>(
  items: Readonly<Record<string, readonly T[]>>,
  id: string,
  rowOf: ((item: T) => string) | undefined,
): string {
  for (const [column, cards] of Object.entries(items)) {
    const at = cards.findIndex((card) => card.id === id)
    if (at < 0) continue
    return [column, rowOf?.(cards[at]!), cards[at - 1]?.id, cards[at + 1]?.id].join('\u0000')
  }
  return ''
}

/**
 * What every child of a column's body shares: room for a classic scrollbar on both edges (none for an
 * overlay bar), so the header, the cards and the empty state start and end on one edge whether or not
 * the list scrolls.
 */
const BODY = '[scrollbar-gutter:stable_both-edges]'

/** A save that failed: the title to put back and what to say. */
type Failed = { title: string; message: string }

/** What a column passes `VirtualList` beyond the port; a stub ignores it. */
type ListHost = ComponentType<
  Parameters<VirtualLike>[0] & {
    className?: string
    revealIndex?: number
    // A virtual column's scroller is a named keyboard stop in every column, by decision: a static board's
    // cards give the keyboard nothing to reach, and axe's scrollable-region-focusable wants a stop to scroll.
    role?: 'region'
    'aria-label'?: string
    tabIndex?: 0
  }
>

/** The creates a virtual column may still have to scroll to. */
type Created<C extends string> = {
  /** The ids already accounted for, so a card moved into a column is not taken for a new one. */
  known: ReadonlySet<string>
  /** One per create whose title no card has carried yet; `guess` while it may still claim another. */
  pending: readonly { column: C; title: string; guess: boolean }[]
  /** The cards to scroll to, in the `items` that brought them: a later `items` scrolls nothing. */
  shown?: { ids: ReadonlySet<string>; items: object }
}

/**
 * The creates left once `items` brought new cards, and the ids the creates claim among them. A
 * card with the typed title is that create's; any other claims one guess (an app may parse the title),
 * which keeps the create waiting for its title, so a card from a feed does not use it up.
 */
function claim<C extends string>(
  created: Created<C>,
  items: Readonly<Record<C, readonly { id: string; title: string }[]>>,
): { pending: Created<C>['pending']; ids: ReadonlySet<string> } {
  let { pending } = created
  const ids = new Set<string>()
  for (const column of new Set(pending.map((one) => one.column))) {
    for (const card of items[column]) {
      if (created.known.has(card.id)) continue
      const own = pending.find((one) => one.column === column && one.title === card.title)
      const hit = own ?? pending.find((one) => one.column === column && one.guess)
      if (hit === undefined) continue
      pending =
        own === undefined
          ? pending.map((one) => (one === hit ? { ...one, guess: false } : one))
          : pending.filter((one) => one !== own)
      ids.add(card.id)
    }
  }
  return { pending, ids }
}

const idsOf = (items: Readonly<Record<string, readonly { id: string }[]>>): string[] =>
  Object.values(items).flatMap((list) => list.map((card) => card.id))

/** The last move: its card stays mounted in a virtual column, and takes focus once it remounts. */
type Moved<C extends string> = {
  /** By pointer: the card is already where the reader looks. */
  byDrop?: boolean
  id: string
  to: C
  index: number
  /** A row move: the card has arrived once it sits in a cell of this row, wherever in it. */
  row?: string
}

/**
 * `Move` applied to a board's cards: the card leaves `from` and lands at `index` in `to`. Pure,
 * so it is the `apply` of an `optimistic` target (`basalt-ui/data`), whose restore is the rollback.
 * It is not row-aware: `index` counts the whole column, so a board with `rows` applies its moves
 * itself.
 *
 * @useWhen a board moves cards between states and the move must land on the server before the next read
 * @neverWhen the order is set by hand inside one list (use SortableList from basalt-ui/ui/sortable-list)
 * @instead SortableList
 *
 * @example
 * ...optimistic<Move<Stage>, Cards>({ key: ['deals'], targets: [{ queryKey: ['deals'], apply: applyMove }] })
 */
export function applyMove<C extends string, T extends { id: string }>(
  items: Readonly<Record<C, readonly T[]>>,
  move: Move<C>,
): Record<C, T[]> {
  const next = Object.fromEntries(
    Object.entries<readonly T[]>(items).map(([id, cards]) => [id, [...cards]]),
  ) as Record<C, T[]>
  const from = next[move.from]
  const at = from.findIndex((card) => card.id === move.id)
  const [card] = at < 0 ? [] : from.splice(at, 1)
  if (card === undefined) return next
  next[move.to].splice(move.index, 0, card)
  return next
}

/**
 * Columns of `KanbanCard`s by state. A card moves by its menu (Move up, Move down, Move to a
 * column: the keyboard and assistive path, always there) and, given `drag`, by pointer and touch
 * within and between columns; both call the one `onMove` with the card's final index. Where
 * something else moves the items (a server, a pipeline), `move="static"` draws a read-only board:
 * no drag, no move in a menu and no `onMove`. A card held near the edge of the board, of a column or of the window scrolls it. While a card is dragged it stays in place at 40 %, a tilted copy follows the pointer, the
 * column under it takes a brand border and a line marks the slot. A dropped card stays where it was let go while the
 * app answers (up to 2 seconds; in a `sorted` column or across rows it waits unseen), then `items` shows.
 * Every card a change of `items` puts elsewhere (a move by menu, an undo, a server) slides there on the
 * base motion step, the cards it shifts too, and jumps under reduced motion. Each move is said in a polite
 * live region and focus goes back to the moved card's menu (to its row's header when it moved into a folded row). From the regular container tier the
 * columns share the board's width, each at least 12 rem (11 from five columns on) and at most 32 rem up to
 * three columns, 24 at four and 18 from six on; where they still
 * do not fit they scroll sideways in one region whose clipped edge fades. Below the regular tier only `active` shows.
 * `reveal` scrolls to one card by its id, in a `virtual` column too, and a card with `onRename`
 * edits its title in place: the board keeps that card mounted and does not drag it.
 * With `rows` and `rowOf` it draws swimlanes: the column headers once, then per row a header that
 * folds it and a cell per column; `folded` or `defaultFolded` with `onFoldedChange` fold rows from outside.
 * A row's `static` holds its cards where they are (no drag, no drop, no move in a menu), `addable: false`
 * draws no plus in its cells and `counted: false` keeps its cards out of the column head counts.
 * A card's menu, its drag and `index` stay inside its own row and cell, unless `onRowMove` is passed:
 * a drop in another row's cell then changes its row and column at once (no `onMove`, no slot line),
 * and a drop on another row's header (folded or open) or Move to <row> in the menu changes its row and
 * keeps its column. `virtual` is not combined with `rows`. With `layout="matrix"` and `axes` the four columns
 * are a two by two grid: each cell scrolls inside its own height, the axis labels sit above and
 * left of the grid, and nothing scrolls sideways. `sorted` says the app orders every cell: a card's
 * menu lists no Move up or Move down (it still lists a row move given `onRowMove`), a drop inside its own column does nothing and no slot line is drawn.
 * `moveInMenu="app"` leaves "Move to <column>" and "Move to <row>" out of every card's menu: the app's own card `menu`
 * then carries the non-drag move (WCAG 2.5.7), and each card needs a non-empty one.
 * A column's `menu` lists its own actions behind a "..." button in its head (the strip's, over swimlanes).
 * `onAdd` draws a plus button on every enabled column head (a swimlane cell, a matrix cell) that calls it
 * with the `column` (and `row`); a cell's plus shows on hover and focus inside the cell, always under a coarse pointer;
 * `addLabel` names it, a disabled column has none. With `onCreate` that plus opens a one-line title
 * field at the end of the cell instead: Enter adds and keeps the field open, Escape or leaving it empty
 * closes it (`createPlaceholder` sets its placeholder). A `virtual` column and a matrix cell scroll to the new
 * card once `items` carries it.
 *
 * @useWhen work items sit in states read as columns: a pipeline or an issue flow, moved by the user or (move="static") by the system
 * @neverWhen the items are rows to compare (use DataTable) or the states are few and read as one list (a grouped list)
 * @instead DataTable, SortableList
 *
 * @example
 * <Board label="Issues" columns={stages} items={byStage} drag={drag} onMove={move.mutate}
 *   card={(issue, move) => <KanbanCard {...issue} move={move} />} />
 */
export function Board<C extends string, T extends { id: string; title: string }>(
  props: BoardProps<C, T>,
): ReactElement {
  const {
    label,
    columns,
    items,
    active,
    onActiveChange,
    virtual,
    rows,
    rowOf,
    onAdd,
    addLabel,
    onCreate,
    createPlaceholder,
    onRowMove,
    reveal,
  } = props
  const drag = props.move === 'static' ? undefined : props.drag
  const sorted = props.move !== 'static' && props.sorted === true
  const axes = props.layout === 'matrix' ? props.axes : undefined
  const matrix = axes !== undefined
  const t = useMessages(kanban)
  const scope = useId()
  const root = useRef<HTMLDivElement>(null)
  const [dragged, setDragged] = useState<{ id: string; row: string | undefined } | null>(null)
  const dragId = dragged?.id ?? null
  const [ownFolded, setOwnFolded] = useState<readonly string[]>(props.defaultFolded ?? [])
  const foldedIds = props.folded ?? ownFolded
  const [moved, setMoved] = useState<Moved<C> | null>(null)
  const [pending, setPending] = useState<Pending<C> | null>(null)
  // The card a drop carried to its place, until the order that shows it there is drawn.
  const carried = useRef<string | null>(null)
  // The answer is read in the render that brings it, so a later undo is not taken for no answer.
  const waiting =
    pending !== null && pending.place === placeOf(items, pending.id, rowOf) ? pending : null
  if (pending !== waiting) setPending(null)
  // What is drawn: `items`, with the unanswered drop applied.
  const view = waiting?.move === undefined ? items : applyMove(items, waiting.move)
  const order = columns
    .map((col) =>
      view[col.id].map((card) => (rowOf ? `${card.id} ${rowOf(card)}` : card.id)).join(),
    )
    .join(';')
  useEffect(() => {
    if (pending === null) return
    const timer = setTimeout(() => {
      // Back to where `items` has it, by sliding.
      carried.current = null
      setPending(null)
    }, PENDING_MS)
    return () => clearTimeout(timer)
  }, [pending])
  // The move whose card already took focus back; read and written in the effect alone.
  const focusedFor = useRef<Moved<C> | null>(null)
  const [said, setSaid] = useState('')
  const [own, setOwn] = useState<C | undefined>(undefined)
  // The card whose inline title field is open.
  const [editing, setEditing] = useState<string | null>(null)
  // The card `reveal` asked for, until it has been scrolled to.
  const [revealing, setRevealing] = useState<string | undefined>(reveal)
  // What this reveal already asked for (a row to open, a column to show): asked once, then waited for.
  const revealAsks = useRef<Set<string>>(new Set())
  const [asked, setAsked] = useState(reveal)
  if (reveal !== asked) {
    setAsked(reveal)
    setRevealing(reveal)
  }
  // The open inline fields by cell, each with its failed saves.
  const [fields, setFields] = useState<Readonly<Record<string, readonly Failed[]>>>({})
  const [created, setCreated] = useState<Created<C> | null>(null)
  if (created !== null) {
    const { pending, ids } = claim(created, items)
    // Every id is known from here, so the render this causes claims nothing.
    if (ids.size > 0) {
      setCreated({
        known: new Set([...created.known, ...idsOf(items)]),
        pending,
        shown: { ids, items },
      })
    }
  }
  const shown = active ?? own ?? columns[0]?.id
  const pick = (column: string): void => {
    setOwn(column as C)
    onActiveChange?.(column as C)
  }
  const scroller = useRef<HTMLDivElement>(null)
  const more = useClippedEdges(scroller, matrix)
  // A cell is one column of one row; without rows it is the whole column.
  const cardsOf = (column: C, row: string | undefined): readonly T[] =>
    row === undefined ? view[column] : view[column].filter((item) => rowOf?.(item) === row)
  const lanesOf = (row: string | undefined): ColumnRef<C>[] =>
    columns.map((col) => ({
      id: col.id,
      label: col.label,
      count: cardsOf(col.id, row).length,
      ...(col.disabled === true ? { disabled: true } : {}),
    }))
  const lanes = lanesOf(undefined)
  const staticRow = (id: string | undefined): boolean =>
    rows?.some((r) => r.id === id && r.static === true) === true
  const uncounted = new Set((rows ?? []).filter((r) => r.counted === false).map((r) => r.id))
  // What a column's head counts over swimlanes: its cards outside the uncounted rows.
  const headCount = (column: C): number =>
    uncounted.size === 0
      ? view[column].length
      : view[column].filter((item) => !uncounted.has(rowOf!(item))).length
  const fold = (row: string): void => {
    const open = !foldedIds.includes(row)
    // In the order of the rows, whatever order the app passed.
    const next = (rows ?? [])
      .map((r) => r.id)
      .filter((id) => (id === row ? open : foldedIds.includes(id)))
    setOwnFolded(next)
    props.onFoldedChange?.(next)
  }

  // A dropped card stays where it was let go until the app answers: drawn back, it would move twice.
  const hold = (id: string, move?: Move<C>): void => {
    carried.current = id
    setPending({ id, place: placeOf(items, id, rowOf), ...(move && { move }) })
  }

  const send = (move: Move<C>, byDrop = false): void => {
    const card = view[move.from].find((item) => item.id === move.id)
    if (card === undefined) return
    const target = lanesOf(rowOf?.(card)).find((col) => col.id === move.to)
    if (target === undefined || target.disabled === true) return
    if (props.move === 'static') return
    // A sorted column has no place to promise: the card waits unseen.
    if (byDrop) hold(move.id, sorted ? undefined : move)
    props.onMove(move)
    // Below the regular tier the target may be a hidden column: show it, so the card stays in view.
    const at = `[data-board="${CSS.escape(scope)}"] [data-column="${CSS.escape(move.to)}"]`
    const column = document.querySelector<HTMLElement>(at)
    if (column !== null && getComputedStyle(column).display === 'none') pick(move.to)
    const count = move.from === move.to ? target.count : target.count + 1
    // A sorted column places the card itself, so no position is said.
    setSaid(
      sorted
        ? t('kanban.movedTo', card.title, target.label)
        : t('kanban.moved', card.title, target.label, move.index + 1, count),
    )
    setMoved({ id: move.id, to: move.to, index: move.index, byDrop })
  }

  // A card changes row, and takes the column of the cell it was dropped in; the app moves it.
  const sendRow = (
    id: string,
    fromRow: string,
    toRow: string,
    column?: C,
    byDrop = false,
  ): void => {
    if (props.move === 'static' || onRowMove === undefined || fromRow === toRow) return
    if (staticRow(fromRow) || staticRow(toRow)) return
    const home = (Object.entries(view) as [C, readonly T[]][]).find(([, list]) =>
      list.some((item) => item.id === id),
    )
    const card = home?.[1].find((item) => item.id === id)
    const target = rows?.find((r) => r.id === toRow)
    if (home === undefined || card === undefined || target === undefined) return
    if (rowOf?.(card) !== fromRow) return
    const cell = column === undefined ? undefined : columns.find((col) => col.id === column)
    if (column !== undefined && (cell === undefined || cell.disabled === true)) return
    if (byDrop) hold(id)
    onRowMove({ id, fromRow, toRow, ...(column === undefined ? {} : { column }) })
    const place = cell === undefined ? target.label : `${target.label} · ${cell.label}`
    setSaid(t('kanban.movedTo', card.title, place))
    // The app places the card in its new row, so its menu takes focus back wherever it lands.
    setMoved({ id, to: column ?? home[0], index: 0, row: toRow, byDrop })
  }

  // A read-only board hands every card the word itself, so it draws no move.
  // `still`: a static row's card has no move, so the app's menu owes it none (`moveInMenu`).
  const draw = (item: T, move: CardMove<C>, still = false): ReactElement =>
    props.move === 'static'
      ? props.card(item, 'static')
      : props.card(
          item,
          still || props.moveInMenu === undefined
            ? move
            : { ...move, moveInMenu: props.moveInMenu },
        )

  const dropped = useEffectEvent(
    (source: DragData, target: DragData | null, edge: DragEdge | null): void => {
      const id = String(source['id'])
      const from = source['column'] as C
      const to = target?.['column'] as C | undefined
      const row = source['row'] as string | undefined
      const toRow = target?.['rowHead'] as string | undefined
      if (toRow !== undefined) {
        if (row !== undefined) sendRow(id, row, toRow, undefined, true)
        return
      }
      if (to === undefined) return
      const overRow = target?.['row'] as string | undefined
      if (overRow !== row) {
        if (row !== undefined && overRow !== undefined) sendRow(id, row, overRow, to, true)
        return
      }
      if (sorted && from === to) return
      const own = from === to ? Number(source['index']) : -1
      const index =
        target?.['id'] === undefined || edge === null
          ? cardsOf(to, row).length - (from === to ? 1 : 0)
          : landing(own, Number(target['index']), edge)
      if (from === to && index === own) return
      send({ id, from, to, index }, true)
    },
  )

  useEffect(() => {
    if (drag === undefined) return
    return drag.watch({
      onStart(source) {
        if (source['scope'] !== scope) return
        setDragged({ id: String(source['id']), row: source['row'] as string | undefined })
      },
      onDrop({ source, target, edge }) {
        if (source['scope'] !== scope) return
        setDragged(null)
        dropped(source, target, edge)
      },
    })
  }, [drag, scope])

  // The card remounts in its new column once `items` carries the move; give its menu focus once it
  // shows and the menu that sent the move has gone (its focus manager holds focus while it closes).
  useEffect(() => {
    if (moved === null || focusedFor.current === moved) return
    // An unseen card has not arrived.
    if (waiting?.id === moved.id && waiting.move === undefined) return
    const move = moved
    // A row move is looked up in any column: an app may move the row alone.
    const inColumn = move.row === undefined ? `[data-column="${CSS.escape(move.to)}"] ` : ''
    const at = `${inColumn}[data-card-id="${CSS.escape(move.id)}"] [data-slot="kanban-menu"]`
    let frame = 0
    let frames = 0
    const retry = (): void => {
      if (frames++ < 30) frame = requestAnimationFrame(focus)
    }
    function focus(): void {
      // A folded target row draws no card: its header takes the focus the menu had.
      if (move.row !== undefined && foldedIds.includes(move.row)) {
        const head = root.current?.querySelector<HTMLElement>(
          `[data-slot="board-row-head"][data-row="${CSS.escape(move.row)}"]`,
        )
        if (head === null || head === undefined || document.querySelector('[role="menu"]') !== null)
          return retry()
        head.focus()
        focusedFor.current = move
        return
      }
      const menu = root.current?.querySelector<HTMLElement>(at) ?? null
      const column = menu?.closest<HTMLElement>('[data-slot="board-column"]') ?? null
      // The move has landed once the card sits at its index: a parent may apply it after a round trip.
      // A sorted column has no promised index: being in the column is landing.
      const landed =
        move.row !== undefined
          ? column?.dataset['row'] === move.row
          : sorted ||
            menu?.closest<HTMLElement>('[data-slot="board-item"]')?.dataset['index'] ===
              String(move.index)
      const ready =
        menu !== null &&
        landed &&
        column !== null &&
        getComputedStyle(column).display !== 'none' &&
        document.querySelector('[role="menu"]') === null
      if (!ready) return retry()
      // A dropped card is where the reader let it go; nothing scrolls under them.
      menu.focus({ preventScroll: move.byDrop === true })
      focusedFor.current = move
    }
    focus()
    return () => cancelAnimationFrame(frame)
  }, [moved, items, sorted, foldedIds, waiting])

  const askOnce = (key: string, ask: () => void): void => {
    if (revealAsks.current.has(key)) return
    revealAsks.current.add(key)
    ask()
  }

  // Shows the asked card's column and row, then scrolls to the card once it is drawn.
  const revealCard = useEffectEvent((id: string): boolean => {
    const home = columns.find((col) => items[col.id].some((item) => item.id === id))
    const card = home === undefined ? undefined : items[home.id].find((item) => item.id === id)
    if (home === undefined || card === undefined) return true
    const row = rowOf?.(card)
    if (row !== undefined && foldedIds.includes(row)) {
      askOnce(`row:${row}`, () => fold(row))
      return false
    }
    // The column first: a hidden virtual column draws no card to find.
    const column = root.current?.querySelector<HTMLElement>(
      `[data-slot="board-column"][data-column="${CSS.escape(home.id)}"]`,
    )
    if (column !== null && column !== undefined && getComputedStyle(column).display === 'none') {
      askOnce(`column:${home.id}`, () => pick(home.id))
      return false
    }
    const element = root.current?.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(id)}"]`)
    if (element === null || element === undefined) return false
    element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    setRevealing(undefined)
    return true
  })

  useEffect(() => {
    revealAsks.current = new Set()
  }, [revealing])

  useEffect(() => {
    if (revealing === undefined) return
    let frame = 0
    let frames = 0
    const step = (): void => {
      // A row that will not open (controlled, held still) ends the wait.
      if (!revealCard(revealing) && frames++ < 30) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [revealing, items])

  // The one card a virtual column mounts wherever its scroll is.
  const keepOf = (col: C): number | undefined => {
    for (const id of [dragId, editing, revealing]) {
      const held = view[col].findIndex((item) => item.id === id)
      if (held >= 0) return held
    }
    if (moved?.to !== col) return undefined
    if (!sorted) return moved.index
    const at = view[col].findIndex((item) => item.id === moved.id)
    return at < 0 ? undefined : at
  }

  // One column's cards in one row, or the whole column: what a card's `index` counts.
  const renderCards = (
    col: (typeof columns)[number],
    row: string | undefined,
    refs: readonly ColumnRef<C>[],
  ): ReactNode => {
    const cards = cardsOf(col.id, row)
    const column = refs.find((ref) => ref.id === col.id)!
    const mine = dragged === null || dragged.row === row
    const still = staticRow(row)
    const movable = rows?.filter((r) => r.static !== true)
    const renderAt = (index: number): ReactNode => {
      const item = cards[index]!
      return (
        <BoardItem
          key={item.id}
          id={item.id}
          column={col.id}
          row={row}
          index={index}
          last={index === cards.length - 1}
          scope={scope}
          drag={still ? undefined : drag}
          held={item.id === editing}
          waiting={item.id === waiting?.id && waiting.move === undefined}
          droppable={!sorted && col.disabled !== true && mine}
        >
          {still
            ? // A move with nowhere to go: the card draws no move row, and the board's type stays one.
              draw(item, { column, index, columns: [column], sorted: true, onMove: () => {} }, true)
            : draw(item, {
                column,
                index,
                columns: refs,
                onMove: (move) => send(move),
                dragging: item.id === dragId,
                ...(sorted && { sorted }),
                ...(onRowMove !== undefined &&
                  movable !== undefined &&
                  row !== undefined && {
                    row: {
                      id: row,
                      rows: movable,
                      onMove: (to: string) => sendRow(item.id, row, to),
                    },
                  }),
              })}
        </BoardItem>
      )
    }
    if (cards.length === 0) return null
    if (virtual === undefined) {
      const list = (
        <ol
          className={cn(
            // The padding holds the drop line that sits 6 px outside a card; the margin cancels it.
            // In a matrix cell the scroller takes both the margin and the scrollbar room.
            'mx-0 flex list-none flex-col gap-2.5 px-0 py-1.5',
            !matrix && cn('-my-1.5 overflow-hidden', BODY),
          )}
        >
          {cards.map((item, index) => (
            <li key={item.id}>{renderAt(index)}</li>
          ))}
        </ol>
      )
      if (!matrix) return list
      return <ScrollArea className={cn('-my-1.5 @regular:max-h-112', BODY)}>{list}</ScrollArea>
    }
    const List = virtual.list as unknown as ListHost
    const keep = keepOf(col.id)
    // A list reveals one row: of two cards claimed here, the lower one.
    const shownIds = created?.shown?.items === items ? created.shown.ids : undefined
    const reveal =
      shownIds === undefined ? -1 : cards.findLastIndex((card) => shownIds.has(card.id))
    const rowHeight = {
      '--board-row': `${virtual.cardHeight + GAP}px`,
    } as CSSProperties
    return (
      <List
        className={cn('max-h-160', matrix && '@regular:max-h-112', BODY)}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- VirtualList renders a div; a section cannot take its scroller
        role="region"
        aria-label={col.label}
        tabIndex={0}
        count={cards.length}
        estimateSize={() => virtual.cardHeight + GAP}
        getItemKey={(i) => cards[i]!.id}
        {...(keep === undefined ? {} : { keepIndex: keep })}
        {...(reveal < 0 ? {} : { revealIndex: reveal })}
      >
        {([visible]) => (
          // The card's height is fixed here, so a long meta line does not wrap.
          <div
            className="h-(--board-row) pb-2.5 [&>*:not([popover])]:h-full **:data-[slot=kanban-meta]:line-clamp-1"
            style={rowHeight}
          >
            {renderAt(visible!.index)}
          </div>
        )}
      </List>
    )
  }

  // A matrix cell scrolls inside its own height: the cards the claim shows (see `claim`) are brought into view.
  useEffect(() => {
    const shown = created?.shown
    if (!matrix || virtual !== undefined || shown === undefined || shown.items !== items) return
    for (const id of shown.ids) {
      root.current
        ?.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(id)}"]`)
        ?.scrollIntoView({ block: 'nearest' })
    }
  }, [items, created, matrix, virtual])

  // A column takes no drop while it is disabled, sorted while one of its own cards is dragged, and
  // without `onRowMove` while a card of another row is.
  const targetOf = (
    col: (typeof columns)[number],
    row: string | undefined,
  ): DragLike | undefined => {
    if (col.disabled === true || staticRow(row)) return undefined
    if (dragged !== null && dragged.row !== row) return onRowMove === undefined ? undefined : drag
    return sorted && items[col.id].some((item) => item.id === dragId) ? undefined : drag
  }

  // What a plus and its field share: the place they add to, their name and the cell's key.
  const addTarget = (col: (typeof columns)[number], row?: { id: string; label: string }) => {
    const at = row === undefined ? { column: col.id } : { column: col.id, row: row.id }
    const place = row === undefined ? col.label : `${row.label} · ${col.label}`
    return {
      at,
      name: addLabel?.(at) ?? t('kanban.addTo', place),
      cell: JSON.stringify([col.id, row?.id ?? null]),
    }
  }

  // Compared as text: a cell's key is not selector-safe in every engine.
  const find = (attribute: string, cell: string): HTMLElement | undefined =>
    [...(root.current?.querySelectorAll<HTMLElement>(`[${attribute}]`) ?? [])].find(
      (element) => element.getAttribute(attribute) === cell,
    )

  // Committed before the focus call, so it runs inside the click and a touch keyboard opens.
  const openField = (cell: string): void => {
    flushSync(() => setFields((now) => (cell in now ? now : { ...now, [cell]: [] })))
    find('data-board-create', cell)?.focus()
  }

  const closeField = (cell: string, refocus: boolean): void => {
    flushSync(() =>
      setFields((now) => Object.fromEntries(Object.entries(now).filter(([key]) => key !== cell))),
    )
    if (refocus) find('data-board-add', cell)?.focus()
  }

  // A failure stays until its title is sent again, and reopens a field closed meanwhile: a typed
  // title is never lost unsaid.
  const create = (cell: string, at: { column: C; row?: string }, title: string): void => {
    const others = (now: typeof fields): Failed[] =>
      (now[cell] ?? []).filter((failed) => failed.title !== title)
    setFields((now) => ({ ...now, [cell]: others(now) }))
    // A virtual column may take the new card outside its window; a matrix cell scrolls to it.
    if (virtual !== undefined || matrix) {
      setCreated((now) => ({
        known: new Set([...(now?.known ?? []), ...idsOf(items)]),
        pending: [...(now?.pending ?? []), { column: at.column, title, guess: true }],
      }))
    }
    // The executor turns a synchronous throw into the same rejection.
    new Promise<void>((resolve) => resolve(onCreate?.({ ...at, title }))).catch(
      (cause: unknown) => {
        const message = cause instanceof Error ? cause.message : String(cause)
        setFields((now) => ({ ...now, [cell]: [...others(now), { title, message }] }))
        setCreated((now) => {
          if (now === null) return now
          const failed = now.pending.findIndex(
            (one) => one.column === at.column && one.title === title,
          )
          return { ...now, pending: now.pending.filter((_, i) => i !== failed) }
        })
      },
    )
  }

  // The plus of a column head or a swimlane cell: none without `onAdd` or `onCreate` and none in a
  // disabled column.
  const addAt = (col: (typeof columns)[number], row?: BoardRow): ReactNode => {
    if ((onAdd === undefined && onCreate === undefined) || col.disabled === true) return null
    if (row?.addable === false) return null
    const { at, name, cell } = addTarget(col, row)
    // In a swimlane cell the open field takes the plus's place.
    if (row !== undefined && onCreate !== undefined && cell in fields) return null
    const button = (
      <AddButton
        label={name}
        cell={cell}
        onAdd={() => (onCreate === undefined ? onAdd?.(at) : openField(cell))}
        // An open field keeps focus through the press: its blur would move this button before the click.
        holdFocus={onCreate !== undefined}
        // A cell shows it on hover and focus; a column head always has it.
        onDemand={row !== undefined || matrix}
      />
    )
    // A swimlane cell has no head: its plus ends the cell.
    return row === undefined ? button : <div className="flex justify-end">{button}</div>
  }

  const fieldAt = (col: (typeof columns)[number], row?: BoardRow): ReactNode => {
    const { at, name, cell } = addTarget(col, row)
    const failed = fields[cell]
    if (onCreate === undefined || col.disabled === true || row?.addable === false) return null
    if (failed === undefined) return null
    return (
      <CreateField
        cell={cell}
        label={name}
        placeholder={createPlaceholder ?? name}
        failed={failed}
        onCreate={(title) => create(cell, at, title)}
        onClose={(refocus) => closeField(cell, refocus)}
      />
    )
  }

  // A column of the board, or a cell of the matrix: its header, then its cards or the empty box.
  const renderColumn = (col: (typeof columns)[number], c: number): ReactElement => (
    <BoardColumn
      key={col.id}
      column={col.id}
      label={col.label}
      shown={col.id === shown}
      cell={matrix}
      scope={scope}
      drag={targetOf(col, undefined)}
    >
      <ColumnHead col={col} count={lanes[c]!.count} add={addAt(col)} />
      {lanes[c]!.count === 0 ? (
        <div className={cn('overflow-hidden', BODY)}>
          <p
            data-slot="board-empty"
            className="m-0 flex h-24 items-center justify-center rounded-inset border border-dashed border-line text-xs text-muted-foreground"
          >
            {t('kanban.empty')}
          </p>
        </div>
      ) : (
        renderCards(col, undefined, lanes)
      )}
      {fieldAt(col)}
    </BoardColumn>
  )

  return (
    <CardEditing value={setEditing}>
      <CardSlides order={order} root={root} carried={carried}>
        <div
          ref={root}
          data-slot="board"
          data-board={scope}
          className="@container flex min-w-0 flex-col gap-2.5"
          style={boardLanes(columns.length)}
        >
          {columns.length > 1 && shown !== undefined && (
            <div className="@regular:hidden">
              <Segmented
                aria-label={label}
                fill={columns.length <= 5}
                size="sm"
                value={shown}
                onValueChange={pick}
                options={columns.map((col) => ({ value: col.id, label: col.label }))}
              />
            </div>
          )}
          {axes !== undefined ? (
            // Below the regular tier the labels go and only the shown cell is left, as in the columns.
            <section
              aria-label={label}
              className="grid min-w-0 grid-cols-1 gap-2.5 @regular:grid-cols-[6rem_repeat(2,minmax(0,1fr))]"
            >
              <span className="hidden @regular:block" />
              {axes.across.map((name, i) => (
                <AxisLabel key={i} className="text-center">
                  {name}
                </AxisLabel>
              ))}
              {columns.map((col, c) => (
                <Fragment key={col.id}>
                  {c % 2 === 0 && <AxisLabel className="self-center">{axes.down[c / 2]}</AxisLabel>}
                  {renderColumn(col, c)}
                </Fragment>
              ))}
            </section>
          ) : (
            <ScrollArea
              ref={scroller}
              orientation="horizontal"
              aria-label={label}
              {...(more.left && { 'data-more-left': '' })}
              {...(more.right && { 'data-more-right': '' })}
              // A mask clips an outline too, so a focused region drops its fade.
              className="[--basalt-board-fade-left:0px] [--basalt-board-fade-right:0px] not-focus-visible:data-more-left:[--basalt-board-fade-left:2.5rem] not-focus-visible:data-more-right:[--basalt-board-fade-right:2.5rem] not-focus-visible:[mask-image:linear-gradient(to_right,transparent,black_var(--basalt-board-fade-left),black_calc(100%-var(--basalt-board-fade-right)),transparent)]"
            >
              <div
                className={
                  rows === undefined
                    ? 'flex items-start gap-2.5 pb-1'
                    : // Below the regular tier the grid is the box's width, whatever a long row name asks for.
                      // From the regular tier each track is as wide as its heads and cells (BOARD_LANE_WIDTH).
                      'grid w-0 min-w-full grid-cols-1 justify-start gap-2.5 pb-1 @regular:w-max @regular:grid-cols-[repeat(var(--basalt-board-lanes),max-content)]'
                }
              >
                {rows === undefined ? (
                  columns.map(renderColumn)
                ) : (
                  <>
                    {columns.map((col) => (
                      <ColumnHead
                        key={col.id}
                        col={col}
                        count={headCount(col.id)}
                        strip={{ shown: col.id === shown }}
                      />
                    ))}
                    {rows.map((row) => {
                      const refs = lanesOf(row.id)
                      const open = !foldedIds.includes(row.id)
                      return (
                        <Fragment key={row.id}>
                          <RowHead
                            label={row.label}
                            count={refs.reduce((sum, ref) => sum + ref.count, 0)}
                            open={open}
                            onToggle={() => fold(row.id)}
                            scope={scope}
                            drag={onRowMove === undefined || row.static === true ? undefined : drag}
                            row={row.id}
                            held={dragged?.row}
                          />
                          {open &&
                            columns.map((col) => (
                              <BoardColumn
                                key={col.id}
                                column={col.id}
                                row={row.id}
                                label={`${row.label} · ${col.label}`}
                                shown={col.id === shown}
                                scope={scope}
                                drag={targetOf(col, row.id)}
                              >
                                {renderCards(col, row.id, refs)}
                                {fieldAt(col, row)}
                                {addAt(col, row)}
                              </BoardColumn>
                            ))}
                        </Fragment>
                      )
                    })}
                  </>
                )}
              </div>
            </ScrollArea>
          )}
          <output className="sr-only">{said}</output>
        </div>
      </CardSlides>
    </CardEditing>
  )
}

/** One label of a matrix axis, drawn from the regular container tier. */
function AxisLabel({
  className,
  children,
}: {
  className: string
  children: ReactNode
}): ReactElement {
  return (
    <span
      data-slot="board-axis"
      className={cn(
        'hidden min-w-0 text-xs wrap-break-word text-muted-foreground @regular:block',
        className,
      )}
    >
      {children}
    </span>
  )
}

/** Which physical edges of a sideways scroller still hide content; physical, so RTL needs no case. */
function useClippedEdges(
  scroller: RefObject<HTMLDivElement | null>,
  /** No scroller is drawn: the effect runs again when one comes back. */
  off: boolean,
): {
  left: boolean
  right: boolean
} {
  const [edges, setEdges] = useState({ left: false, right: false })
  useEffect(() => {
    const element = off ? null : scroller.current
    const content = element?.firstElementChild
    if (element === null || content === null || content === undefined) return
    const measure = (): void => {
      const box = element.getBoundingClientRect()
      const inner = content.getBoundingClientRect()
      const left = inner.left < box.left - 1
      const right = inner.right > box.right + 1
      setEdges((now) => (now.left === left && now.right === right ? now : { left, right }))
    }
    measure()
    element.addEventListener('scroll', measure, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
    observer?.observe(element)
    observer?.observe(content)
    return () => {
      element.removeEventListener('scroll', measure)
      observer?.disconnect()
    }
  }, [scroller, off])
  return edges
}

type Column<C extends string> = BoardProps<C, { id: string; title: string }>['columns'][number]

/** A column's name and figures: its own header, or one cell of the strip above the rows. */
function ColumnHead<C extends string>({
  col,
  count,
  strip,
  add,
}: {
  col: Column<C>
  count: number
  strip?: { shown: boolean }
  /** The plus button; the strip over swimlane rows has none, for it names no row. */
  add?: ReactNode
}): ReactElement {
  const numbers = useFormat()
  const t = useMessages(common)
  const menu = col.menu !== undefined && col.menu.length > 0 ? col.menu : undefined
  return (
    <header
      data-menu-host={menu && ''}
      {...(strip !== undefined && {
        'data-slot': 'board-column-head',
        'data-column': col.id,
        'data-shown': strip.shown ? '' : undefined,
      })}
      className={cn(
        'h-9 min-w-0 items-center justify-between gap-2 overflow-hidden',
        // In the strip it takes the inset of the cells under it.
        strip === undefined
          ? 'flex'
          : cn(
              'hidden border border-transparent px-2.5 data-shown:flex @regular:flex',
              BOARD_LANE_WIDTH,
            ),
        BODY,
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <h3
          className={cn(
            'm-0 min-w-0 truncate text-sm font-medium',
            col.tone === undefined ? 'text-foreground' : statusVariants({ tone: col.tone }),
          )}
        >
          {col.label}
        </h3>
        <span data-slot="board-count" className="text-xs text-muted-foreground tabular-nums">
          {numbers.number(count)}
        </span>
      </span>
      {(col.total !== undefined || add || menu) && (
        <span className="flex shrink-0 items-center gap-1">
          {col.total !== undefined && (
            <span className="text-xs text-muted-foreground tabular-nums">{col.total}</span>
          )}
          {add}
          {menu && (
            <ActionRunScope>
              <CardMenu quiet menu={menu} label={t('common.actionsFor', col.label)} />
            </ActionRunScope>
          )}
        </span>
      )}
    </header>
  )
}

/** The one-line title field a plus opens at the end of its cell, as wide as a card. */
function CreateField({
  cell,
  label,
  placeholder,
  failed,
  onCreate,
  onClose,
}: {
  cell: string
  label: string
  placeholder: string
  failed: readonly Failed[]
  onCreate(title: string): void
  /** `refocus` hands focus back to the plus (Escape); a blur leaves it where it went. */
  onClose(refocus: boolean): void
}): ReactElement {
  const errorId = useId()
  const [title, setTitle] = useState(failed.at(-1)?.title ?? '')
  const [seen, setSeen] = useState(failed)
  // A new failure's title comes back into an empty field only: the next one may be half typed, and
  // the message names the failed one then.
  if (failed !== seen) {
    setSeen(failed)
    const last = failed.at(-1)
    if (last !== undefined && !seen.includes(last) && title === '') setTitle(last.title)
  }
  return (
    <div className={cn('overflow-hidden', BODY)}>
      <Input
        data-board-create={cell}
        aria-label={label}
        placeholder={placeholder}
        autoComplete="off"
        value={title}
        onValueChange={setTitle}
        {...(failed.length > 0 && { 'aria-invalid': true, 'aria-describedby': errorId })}
        // Inset, so the cell's clip keeps the whole ring.
        className="focus-visible:-outline-offset-2"
        onKeyDown={(event) => {
          if (confirmsComposition(event)) return
          if (commitsDraft(event)) {
            event.preventDefault()
            const next = title.trim()
            if (next === '') return
            setTitle('')
            onCreate(next)
          } else if (event.key === 'Escape') {
            // Kept from a surrounding sheet or dialog.
            event.preventDefault()
            event.stopPropagation()
            if (title === '') onClose(true)
            else setTitle('')
          }
        }}
        onBlur={() => {
          if (title.trim() === '') onClose(false)
        }}
      />
      {failed.length > 0 && (
        <div id={errorId} role="alert" className="mt-1 text-xs text-bad">
          {failed.map((one) => (
            <p key={one.title} className="m-0">
              {one.title === title ? one.message : `${one.title}: ${one.message}`}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

/** The plus of a column head or a swimlane cell: an icon button named for its place. */
function AddButton({
  label,
  cell,
  onAdd,
  holdFocus,
  onDemand,
}: {
  label: string
  cell: string
  onAdd(): void
  holdFocus: boolean
  /** Hidden until the cell is hovered or holds focus (opacity, so Tab still reaches it); always shown under a coarse pointer. */
  onDemand?: boolean
}): ReactElement {
  return (
    <RichTooltip title={label}>
      <Button
        variant="ghost"
        size="sm"
        shape="icon"
        data-board-add={cell}
        aria-label={label}
        onClick={onAdd}
        {...(holdFocus && { onMouseDown: (event) => event.preventDefault() })}
        className={cn(
          onDemand === true &&
            'opacity-0 group-focus-within/cell:opacity-100 group-hover/cell:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100',
        )}
      >
        <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
          <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </Button>
    </RichTooltip>
  )
}

/** The button that folds one row's cells. It spans the lanes. */
function RowHead({
  label,
  count,
  open,
  onToggle,
  scope,
  drag,
  row,
  held,
}: {
  label: string
  count: number
  open: boolean
  onToggle(): void
  scope: string
  /** Set where `onRowMove` is: the header then takes a card dropped from another row, folded or not. */
  drag: DragLike | undefined
  row: string
  /** The row of the card being dragged, `undefined` while none is or it has no row. */
  held: string | undefined
}): ReactElement {
  const numbers = useFormat()
  const nameId = useId()
  const countId = useId()
  const head = useRef<HTMLButtonElement>(null)
  const [over, setOver] = useState(false)
  useEffect(() => {
    const element = head.current
    if (drag === undefined || element === null) return
    const off = drag.target({
      element,
      data: { scope, rowHead: row },
      onHover: (edge) => setOver(edge !== null),
    })
    return () => {
      off()
      setOver(false)
    }
  }, [drag, scope, row])
  return (
    // No width of its own: a long name must not widen the lanes.
    <div className="col-span-full w-0 min-w-full">
      <button
        ref={head}
        type="button"
        data-slot="board-row-head"
        data-row={row}
        data-over={over && held !== undefined && held !== row ? '' : undefined}
        aria-expanded={open}
        aria-labelledby={nameId}
        aria-describedby={countId}
        onClick={onToggle}
        className="flex min-h-ctl max-w-full cursor-pointer items-center gap-2 rounded-ctrl border border-transparent bg-transparent px-2.5 py-0 text-start text-sm font-medium text-foreground transition-colors duration-fast focus-ring hover:bg-accent focus-visible:-outline-offset-2 data-over:border-brand data-over:bg-accent pointer-coarse:min-h-11"
      >
        <span
          className={cn(
            'inline-flex shrink-0 transition-transform motion-reduce:transition-none',
            !open && '-rotate-90 rtl:rotate-90',
          )}
        >
          <Chevron />
        </span>
        <span id={nameId} className="min-w-0 truncate">
          {label}
        </span>
        <span
          id={countId}
          data-slot="board-count"
          className="text-xs font-normal text-muted-foreground tabular-nums"
        >
          {numbers.number(count)}
        </span>
      </button>
    </div>
  )
}

/** One drop target: a column, a matrix cell, or with `row` one swimlane cell. */
function BoardColumn<C extends string>({
  column,
  row,
  label,
  shown,
  cell,
  scope,
  drag,
  children,
}: {
  column: C
  row?: string
  label: string
  shown: boolean
  /** A matrix cell: its width is the grid's track, not a lane's. */
  cell?: boolean
  scope: string
  drag: DragLike | undefined
  children: ReactNode
}): ReactElement {
  const ref = useRef<HTMLElement>(null)
  const [over, setOver] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (drag === undefined || element === null) return
    const off = drag.target({
      element,
      data: { scope, column, ...(row === undefined ? {} : { row }) },
      onHover: (edge) => setOver(edge !== null),
    })
    return () => {
      off()
      // A target withdrawn mid-drag (another row's) gets no leave.
      setOver(false)
    }
  }, [drag, scope, column, row])

  return (
    <section
      ref={ref}
      // A cell is a group: rows times columns would flood the landmark list.
      {...(row !== undefined && { role: 'group' })}
      aria-label={label}
      data-slot="board-column"
      data-column={column}
      data-row={row}
      data-over={over ? '' : undefined}
      data-shown={shown ? '' : undefined}
      className={cn(
        'hidden w-full min-w-0 shrink-0 flex-col gap-2.5 rounded-card border border-transparent bg-secondary p-2.5 transition-colors duration-fast data-over:border-brand data-over:bg-accent data-shown:flex @regular:flex',
        cell !== true && BOARD_LANE_WIDTH,
        // A cell stays a drop strip while empty.
        row !== undefined && 'min-h-10',
        // A cell's plus shows on its hover and focus.
        (row !== undefined || cell === true) && 'group/cell',
      )}
    >
      {children}
    </section>
  )
}

function BoardItem<C extends string>({
  id,
  column,
  row,
  index,
  last,
  scope,
  drag,
  waiting,
  droppable,
  held,
  children,
}: {
  id: string
  column: C
  row: string | undefined
  index: number
  last: boolean
  scope: string
  drag: DragLike | undefined
  /** Dropped, and its place is the app's to say. */
  waiting: boolean
  droppable: boolean
  /** Its title field is open: not draggable. */
  held: boolean
  children: ReactElement
}): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState<DragEdge | null>(null)

  useEffect(() => {
    const element = ref.current
    if (drag === undefined || element === null) return
    const data = { scope, id, column, index, ...(row === undefined ? {} : { row }) }
    const off = held ? [] : [drag.item({ element, data, tilt: true })]
    if (droppable) off.push(drag.target({ element, data, onHover: setEdge }))
    return () => {
      for (const cleanup of off) cleanup()
      setEdge(null)
    }
  }, [drag, scope, id, column, row, index, droppable, held])

  return (
    <div
      ref={ref}
      data-slot="board-item"
      data-item={id}
      data-index={index}
      data-edge={edge ?? undefined}
      className={cn(
        waiting && 'opacity-0',
        'relative data-edge:before:pointer-events-none data-edge:before:absolute data-edge:before:inset-x-0 data-edge:before:h-0.5 data-edge:before:rounded-full data-edge:before:bg-brand data-[edge=after]:before:-bottom-1.5 data-[edge=before]:before:-top-1.5',
        // The gap below a card (gap-2.5, GAP) is its hit area; the last card has none, as SortableList's last row has none.
        !last && 'after:absolute after:inset-x-0 after:top-full after:h-2.5',
      )}
    >
      {children}
    </div>
  )
}
