---
name: Board
use when: 'work items sit in states read as columns: a pipeline or an issue flow, moved by the user or (move="static") by the system'
never when: 'the items are rows to compare (use DataTable) or the states are few and read as one list (a grouped list)'
instead: [DataTable, SortableList]
subpath: basalt-ui/cards
peers: []
slots: [board, board-axis, board-column, board-column-head, board-count, board-empty, board-item, board-row-head]
---

# Board

Columns of `KanbanCard`s by state. A card moves by its menu (Move up, Move down, Move to a
column: the keyboard and assistive path, always there) and, given `drag`, by pointer and touch
within and between columns; both call the one `onMove` with the card's final index. Where
something else moves the items (a server, a pipeline), `move="static"` draws a read-only board:
no drag, no move in a menu and no `onMove`. A card held near the edge of the board, of a column or of the window scrolls it. While a card is dragged it stays in place at 40 %, a tilted copy follows the pointer, the
column under it takes a brand border and a line marks the slot. A dropped card stays where it was let go while the
app answers (up to 2 seconds; in a `sorted` column or across rows it waits unseen), then `items` shows.
Every card a change of `items` puts elsewhere (a move by menu, an undo, a server) slides there on the
base motion step, the cards it shifts too, and jumps under reduced motion. Each move is said in a polite
live region and focus goes back to the moved card's menu (to its row's header when it moved into a folded row). From the regular container tier the
columns share the board's width, each at least 12 rem (11 from five columns on) and at most 32 rem up to
three columns, 24 at four and 18 from six on; where they still
do not fit they scroll sideways in one region whose clipped edge fades. Below the regular tier only `active` shows.
`reveal` scrolls to one card by its id, in a `virtual` column too, and a card with `onRename`
edits its title in place: the board keeps that card mounted and does not drag it.
With `rows` and `rowOf` it draws swimlanes: the column headers once, then per row a header that
folds it and a cell per column; `folded` or `defaultFolded` with `onFoldedChange` fold rows from outside.
A row's `static` holds its cards where they are (no drag, no drop, no move in a menu), `addable: false`
draws no plus in its cells and `counted: false` keeps its cards out of the column head counts.
A card's menu, its drag and `index` stay inside its own row and cell, unless `onRowMove` is passed:
a drop in another row's cell then changes its row and column at once (no `onMove`, no slot line),
and a drop on another row's header (folded or open) or Move to <row> in the menu changes its row and
keeps its column. `virtual` is not combined with `rows`. With `layout="matrix"` and `axes` the four columns
are a two by two grid: each cell scrolls inside its own height, the axis labels sit above and
left of the grid, and nothing scrolls sideways. `sorted` says the app orders every cell: a card's
menu lists no Move up or Move down (it still lists a row move given `onRowMove`), a drop inside its own column does nothing and no slot line is drawn.
`moveInMenu="app"` leaves "Move to <column>" and "Move to <row>" out of every card's menu: the app's own card `menu`
then carries the non-drag move (WCAG 2.5.7), and each card needs a non-empty one.
A column's `menu` lists its own actions behind a "..." button in its head (the strip's, over swimlanes).
`onAdd` draws a plus button on every enabled column head (a swimlane cell, a matrix cell) that calls it
with the `column` (and `row`); a cell's plus shows on hover and focus inside the cell, always under a coarse pointer;
`addLabel` names it, a disabled column has none. With `onCreate` that plus opens a one-line title
field at the end of the cell instead: Enter adds and keeps the field open, Escape or leaving it empty
closes it (`createPlaceholder` sets its placeholder). A `virtual` column and a matrix cell scroll to the new
card once `items` carries it.

## Signature

```ts
Board<C extends string, T extends { id: string; title: string; }>(props: BoardProps<C, T>): ReactElement
  // either onMove, move, layout + axes + onMove, layout + axes + move, rows + rowOf + onMove or rows + rowOf + move
  label: string  // The board's accessible name
  columns: readonly { id: C; label: string; tone?: Tone | undefined; total?: string | undefined; disabled?: boolean | undefined; menu?: readonly Action[] | undefined; }[] | readonly { id: C; label: string; tone?: Tone | undefined; total?: string | undefined; disabled?: boolean | undefined; menu?: readonly Action[] | undefined; }[] & { readonly length: 4; }  // In order
  onAdd?: ((at: { column: C; row?: string; }) => void)  // Adds a card where the reader points: with it every enabled column head, every cell of a swimlane row and every matrix cell draws a plus button that calls it with the place (`row` is set in a swimlane cell)
  addLabel?: ((at: { column: C; row?: string; }) => string)  // The accessible name of a plus button and of its inline field, default "Add to <column>" (`<row> · <column>` in a swimlane cell)
  onCreate?: ((at: { column: C; row?: string; title: string; }) => void | Promise<void>)  // Adds a card by its title: with it the plus buttons (where `onAdd` draws them) open a one-line field at the end of that cell
  createPlaceholder?: string  // The inline field's placeholder, default its accessible name
  items: Readonly<Record<C, readonly T[]>>  // Every column's cards in order; a column's count is its length, less the cards of `counted: false` rows
  active?: C  // The one column shown below the regular container tier, where a switch above the board picks it
  onActiveChange?: ((column: C) => void)
  virtual?: { list: VirtualLike; cardHeight: number; }  // Window every column: `VirtualList` from `basalt-ui/ui/virtual-list` and the fixed px height of one card
  reveal?: string  // A card id to bring into view, what a search picked: each change scrolls its column, the board and the page to it once, shows its column below the regular tier and opens its folded row
  layout?: "columns" | "matrix"  // `'matrix'` draws exactly four columns as a two by two grid, row by row: the first two on top
  axes?: { across: readonly [string, string]; down: readonly [string, string]; }  // What the grid's two tracks (`across`) and two rows (`down`) stand for, in cell order
  rows?: readonly { id: string; label: string; static?: boolean | undefined; addable?: boolean | undefined; counted?: boolean | undefined; }[]  // Swimlanes, in order, under one strip of column headers: each row has a header that folds it and one cell per column
  rowOf?: (item: T) => string  // The id of the row a card sits in; a card whose row is not listed is not drawn
  folded?: readonly string[]  // The ids of the folded rows, controlled: pass it with `onFoldedChange` to hold the choice in a URL field or a store
  defaultFolded?: readonly string[]  // The rows folded at first (an app folds its empty rows) when `folded` is not passed; a row header then folds and opens it
  onFoldedChange?: ((folded: readonly string[]) => void)  // Called with every folded row's id, in the order of `rows`, after a row header folds or opens one
  onRowMove?: ((move: { id: string; fromRow: string; toRow: string; column?: C; }) => void)  // A card moves to another row: by a drop in that row's cell, which passes the cell's `column` too (maybe its own) and calls no `onMove`, or by a drop on a row header (folded or open) and by Move to <row> in its menu (the non-drag path), which pass no `column`: the card keeps it
  move?: "static"  // A read-only board: no drag, no move in a card's menu, no `onMove`
  card: (item: T, move: { column: ColumnRef<C>; index: number; columns: readonly ColumnRef<C>[]; sorted?: boolean; moveInMenu?: "list" | "app"; row?: { id: string; rows: readonly { id: string; label: string; }[]; onMove: (to: string) => void; }; onMove: (m: Move<C>) => void; dragging?: boolean; }) => ReactElement | (item: T, move: "static") => ReactElement  // One card: a `KanbanCard` given `move` as it is, so its menu is the keyboard path
  onMove?: (move: Move<C>) => void  // Every finished move, by drop or by menu: `index` is the card's final index in `to`, the end of `to` when `sorted`
  drag?: DragLike  // The drag engine: `drag` from `basalt-ui/ui/sortable-list`
  sorted?: boolean  // The app keeps every cell in its own order (a date, a priority): a card moves between columns, and between rows given `onRowMove`
  moveInMenu?: "list" | "app"  // Whether a card's menu lists "Move to <column>" and "Move to <row>" (`'list'`, the default) or leaves them to the app (`'app'`): the cards' own `menu` then carries the non-drag move (WCAG 2.5.7) and must not be empty
```

`Action`, `BoardProps`, `ColumnRef`, `Move`, `Tone` import from `basalt-ui/cards`: `import type { Action, BoardProps, ColumnRef, Move, Tone } from 'basalt-ui/cards'`.

`DragLike` import from `basalt-ui`: `import type { DragLike } from 'basalt-ui'`.

## Example

```tsx
<Board label="Issues" columns={stages} items={byStage} drag={drag} onMove={move.mutate}
  card={(issue, move) => <KanbanCard {...issue} move={move} />} />
```
