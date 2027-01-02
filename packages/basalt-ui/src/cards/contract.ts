/**
 * Cards contract: the public types of `StatCard`, `StatCell`, `DataPanel` and `KanbanCard`. Types
 * only, no value symbols. Sketched in docs/v3/concepts/charts-cards-kanban.md
 * section 4 (the `src/cards/contract.ts` block, plus the frame types it names).
 *
 * `./cards` never imports `./charts`; the frame types both contracts name (`Fact`, `FootFacts`,
 * `FrameHead`, `LegendEntry`) are declared once in `core/phase.ts`.
 */
import type {
  CardMenu,
  Fact,
  FootFacts,
  FrameFooter,
  FrameHead,
  FramePane,
  FrameState,
  FrameStrip,
  FrameTabs,
  FrameTiles,
  HeadActions,
  HeadControls,
  LegendEntry,
} from '../core/phase'
import type { Action, CheckedAction, MenuEntry } from '../core/action'
import type {
  BoxSlot,
  ControlsSlot,
  Delta,
  IconComponent,
  LinkHref,
  MeterSpec,
  Verdict,
} from '../core/ports'
import type { SparkPoint } from '../core/mark-types'
import type { MeterBareProps } from '../ui/meter'
import type { GroupRef } from '../tokens/core'
import type { PartInk } from '../core/mark-tone'

// ---- Frame types the sketch files under ports (absent from ports.ts) ----------------------

export type { Fact, FootFacts, FrameHead, CardMenu, LegendEntry }

/**
 * A chip on a `KanbanCard`. `choices` makes it a button that changes the value in place: it shows a
 * hover and focus affordance and, on a click, Enter or Space, opens a small menu of `items` at the chip
 * (never on hover: a menu opened by hover traps the pointer and has no touch path). `label` names the
 * menu ("Due date"); an item with `checked` set shows the tick while it is true.
 */
export type CardChip = {
  label: string
  icon?: IconComponent
  choices?: { label: string; items: readonly CheckedAction[] }
}

/** A labelled row of icon-only buttons at the top of a card's menu. */
export type CardQuickRow = { label: string; actions: readonly Action[] }

// ---- Cards --------------------------------------------------------------------------------

/** A card is a link, a button or inert; never a link and a button at once. */
export type CardTarget =
  | { href: LinkHref; onClick?: never }
  | { onClick: () => void; href?: never }
  | { href?: never; onClick?: never }

/** An `undefined` field is an absent one, so a maybe-value passes straight. */
export type StatCardProps = CardTarget &
  FrameHead &
  FrameState & {
    /** `null` renders a muted dash: absent, never zero. A quantity of a total (`39.7 of 64 GB`) is `value: 39.7` with `unit: 'of 64 GB'`: it keeps the display size, a string with words steps down in a narrow card. */
    value: number | string | null
    unit?: string | undefined
    /** The series the figure reads, a `groupTokens` ref: the figure alone takes its hue, at text contrast, so it matches its mark in a chart. A page colors the figures of three series at most. */
    series?: GroupRef | undefined
    /** A change against a period; `value` prints as given, so pass `'+12%'`, never the fraction 0.12. */
    delta?: Delta | undefined
    /** The verdict home: dot plus word. The card itself never takes a hue. */
    status?: Verdict | undefined
    /**
     * The context line of the figure: what it counts or means, or a short part list (`Core 12 · Edge 4`). One
     * line by default, cut with an ellipsis: beside the figure on one baseline from `@regular`, after the delta
     * pill below it, hidden below `@narrow`; a sentence the page writes sets `subLines` and sits under the figure.
     */
    sub?: string | undefined
    /** Lines the sub may wrap to, 1 to 3 (default 1). Above 1 the sub is a block under the figure and the inset grows by 20 px a line, the same at every phase; a longer text is cut at the last line. */
    subLines?: 1 | 2 | 3 | undefined
    /** The sub line is a time or an id: drawn in the mono face with tabular numerals. */
    subMono?: boolean | undefined
    /** Called only in `ready` and `stale`, in a fixed clipping box of `height` (72 px by default: a 72 px plot, or plot 56 + label row 16 with `axisLabels`). */
    chart?: BoxSlot | undefined
    /**
     * The plot's height in px, the height the slot is called with. A one-line chart (a `Meter`, about 20 px)
     * passes its own, so the card has no empty band; `axisLabels` add their 16 px row under it. Every phase
     * holds the one box. Default: 72, or 56 with `axisLabels` (a 72 px box either way).
     */
    height?: number | undefined
    /** The three labels under the chart (start, middle, end), drawn in a 16 px row under the plot, so the slot draws the plot alone. */
    axisLabels?: readonly [string, string, string] | undefined
    /** The key of the chart's parts (a meter's segments, a tracker's tones), drawn in the footer before its facts, in every phase. */
    legend?: readonly LegendEntry[] | undefined
    /** Two facts, or a status line with one fact at its end. */
    footer?: FrameFooter | undefined
    /** One or two controls; a third does not compile. */
    controls?: HeadControls | undefined
    /** One to three header buttons, toggles or a check menu; a fourth does not compile. */
    actions?: HeadActions | undefined
    /** Actions only, data never a node. Words that explain the card (`What is counted`) are `info`, the glyph beside the title. */
    menu?: CardMenu | undefined
    /** Whether a right click, a long press or Shift+F10 on the card opens its menu at the pointer. Default true; the browser's menu stays with false. */
    contextMenu?: boolean | undefined
  }

export type StatRow = {
  label: string
  /**
   * The key of the row's segment in a `Meter` with `parts` in the cell, a dot before the label, so the
   * rows are the meter's legend. Pass the `MeterPart` itself, or its `tone` or `series`, `quiet` and `outline`: the
   * dot is painted by the meter's rule with its default `common`. A meter that names a `common` tone sets
   * `quiet` on each part and key.
   */
  part?: PartInk | undefined
  value: string | number
  delta?: Delta
  bar?: { value: number; max: number }
  /**
   * The value on a scale: a bare `Meter` (its `value`, `max`, `tone`, `target`, `bands` and
   * `sentence`) between the label and `value`, which prints the number. The meters of a cell's rows
   * start and end at one x (in rows without a `delta`), so give them one `max` to compare. In a
   * narrow cell the track gives way, never the value or a label up to half the row.
   */
  meter?: Omit<MeterBareProps, 'bare' | 'className'> | undefined
  /** A micro trend drawn as a sparkline between the label and the value, in the row's own height. The label names it. */
  points?: readonly SparkPoint[] | undefined
  /** The value is a time or an id: drawn in the mono face with tabular numerals. */
  mono?: boolean | undefined
}

/** An `undefined` field is an absent one, so a maybe-value passes straight. */
export type StatCellProps = CardTarget &
  FrameState & {
    title: string
    /** A glyph before the title, drawn in the caption's muted ink. */
    icon?: IconComponent | undefined
    /** The series color of the mark this figure reads, drawn as a dot before the title. */
    swatch?: { light: string; dark: string } | undefined
    subtitle?: string | undefined
    info?: string | undefined
    value?: number | string | null | undefined
    unit?: string | undefined
    /** The series the figure reads, a `groupTokens` ref: the figure alone takes its hue, at text contrast. A page colors the figures of three series at most. */
    series?: GroupRef | undefined
    delta?: Delta | undefined
    /**
     * The figure's verdict, a dot and its word beside it. `labelHidden` draws the dot alone and keeps
     * the word for a screen reader: for a word that only repeats the tone.
     */
    status?: (Verdict & { labelHidden?: boolean | undefined }) | undefined
    sub?: string | undefined
    /** The sub line is a time or an id: drawn in the mono face with tabular numerals. */
    subMono?: boolean | undefined
    srText?: string | undefined
    /** `readout: false` drops the meter's readout line: the figure already says the value, or the cell does not need it. */
    meter?: (MeterSpec & { readout?: false | undefined }) | undefined
    /** Called in a 28 px box. */
    chart?: BoxSlot | undefined
    rows?: readonly StatRow[] | undefined
  }

export type DataPanelProps = FrameHead &
  FrameState & {
    /** One or two controls; a third does not compile. The toolbar takes the rest. */
    controls?: HeadControls
    /** One to three header buttons, toggles or a check menu; a fourth does not compile. */
    actions?: HeadActions
    /** The filters row inside the inset, under the tabs and the strip; uncapped. */
    toolbar?: ControlsSlot<'widget'>
    /** Counted tiles at the very top of the inset, each an option of an enum or multi filter (`frameTiles`). */
    tiles?: FrameTiles
    /** Counted tabs under the tiles, bound to an enum handle (`frameTabs`). */
    tabs?: FrameTabs
    /** A stat strip inside the inset, under the tabs. */
    strip?: FrameStrip
    /** A chart pane beside the body from the wide class, under it below; it shares the panel's phase. */
    pane?: FramePane
    /**
     * A short chart over the body, in the panel's own phase: a box of `height` px (default 72) at the top of
     * the body column, with no title of its own. It sits outside the body box, so the body stays a bare table that
     * sizes itself and the panel is the chart's height plus the body's. While the panel loads the box draws a
     * skeleton; in its empty, error and offline phases it holds its height and says nothing, since the panel
     * says the cause once. `label` names the chart in its error ("Could not load “Votes”.").
     *
     * @example
     * chart={{ label: 'Votes', height: 72, chart: (box) => <Bars … height={box.height} /> }}
     */
    chart?: { label: string; height?: number | undefined; chart: BoxSlot } | undefined
    /** Two facts, or a status line with one fact at its end. */
    footer?: FrameFooter
    /**
     * When the footer arrives, in ms after the panel shows its data (the rows' `enterDelay` clock): absent, it
     * is there at once. It fades in with the rows' enter, and under `prefers-reduced-motion: reduce` it is there
     * at once. A negative or non-finite number counts as absent.
     */
    footerEnterDelay?: number | undefined
    /** Where the legend sits: under the head (`head`, default) or in the footer (`foot`). */
    legendAt?: 'head' | 'foot'
    menu?: CardMenu
    /** Whether a right click, a long press or Shift+F10 on the card opens its menu at the pointer. Default true; the browser's menu stays with false. */
    contextMenu?: boolean
    legend?: readonly LegendEntry[]
    /**
     * Required: the loading card draws its final shape. `cardHeight` is the px of one phone card of the `rows` body
     * (default 74, the phone list row with its Details door; pass 66 for a list without one, or the row height of a table that
     * stays rows on a phone, or of a `phone: 'fields'` or `'columns'` table, whose rows are taller or shorter than a list row), so a loading frame under `@regular` ends where the loaded list does.
     */
    bodySize: { rows: number; cardHeight?: number | undefined } | { height: number }
    /** Tables, lists and boards. A chart goes in `ChartCard`. */
    body: BoxSlot
    /**
     * `'none'` runs the body to the panel's side edges, for a body that is a `DataTable`: rows and hairlines
     * meet the edges as the strip does, the edge cells' text lines up under the title, and the table counts
     * the reclaimed width when it picks its columns. Anything else in the body meets the edges too.
     *
     * @default 'default'
     */
    bodyInset?: 'default' | 'none' | undefined
  }

export type ColumnRef<C extends string> = {
  id: C
  label: string
  count: number
  disabled?: boolean
}

export type Move<C extends string> = { id: string; from: C; to: C; index: number }

type KanbanCardBase<C extends string> = {
  id: string
  title: string
  href?: LinkHref
  age?: string
  meta?: readonly [string] | readonly [string, string]
  chips?: readonly [CardChip?, CardChip?, CardChip?, CardChip?]
  reason?: { icon?: IconComponent; text: string }
  status?: Verdict
  /**
   * The card's one primary action (Complete, Start): an icon button at the card's end, drawn in the
   * slot after the title on hover and focus (always under a coarse pointer), which the title leaves free so the
   * button never covers it, named by a tooltip of its `label`. It is
   * one click where `menu` is two, and the menu leaves an entry with its `id` out. A link action
   * (`href`) draws an anchor. Without an `icon` it draws a check.
   */
  primary?: Action
  /**
   * The item is finished: the title is struck through and the `primary` action is drawn filled (the brand
   * fill, its ink), both easing in on the motion scale. Reduced motion changes no more than the end state.
   * The card does not fold or move itself; the app removes it. A `primary` button reads as pressed.
   */
  done?: boolean
  /**
   * Rows of icon-only buttons drawn first in the card's menu (the "..." menu and the right-click
   * menu), each row under its `label`: a date row, a priority row. Each button is named by its action's
   * `label` as a tooltip and an accessible name; Left and Right move inside a row, Up and Down leave
   * it, and a button without an `icon` draws its label.
   */
  quick?: readonly CardQuickRow[]
  /**
   * Whether a right click, a long press or Shift+F10 on the card opens its menu where the pointer
   * is: the entries of its "..." button, then Open, Open in new tab and Copy link of its `href`.
   * Shift+right click keeps the browser's menu.
   *
   * @default true
   */
  contextMenu?: boolean
  /**
   * Makes the title editable in place: the menu gains "Rename" (F2 with focus on the card does the
   * same), which turns the title into a one-line field. Enter, leaving the field or unmounting the card
   * calls this with the trimmed title; Escape, an empty title and an unchanged one call nothing.
   */
  onRename?: (title: string) => void
  /**
   * Opens the title field from outside the card (an app's menu command, a double click): turning it
   * `true` opens, turning it `false` saves and closes as leaving the field does (so does unmounting the
   * card). Needs `onRename`,
   * and `onRenamingChange` to hear that the field closed, or it cannot be turned on a second time.
   */
  renaming?: boolean
  /**
   * The field opened (`true`: "Rename", F2) or closed by itself (`false`: Enter, Escape, leaving it or
   * unmounting the card).
   * Not called for a close that `renaming` asked for.
   */
  onRenamingChange?: (renaming: boolean) => void
  /** Required: no card exists without the non-drag path. `'static'` is a read-only board. */
  move:
    | 'static'
    | {
        column: ColumnRef<C>
        index: number
        columns: readonly ColumnRef<C>[]
        /** The app keeps the column's cards sorted: the menu offers no Move up or Move down. */
        sorted?: boolean
        /** What `moveInMenu` says, given by `Board` from its own prop; the card's own `moveInMenu` wins. */
        moveInMenu?: 'list' | 'app'
        /**
         * Swimlanes: the card's own row, every row and the move to another. The menu then offers one Move
         * to each other row, keeping the column. `Board` fills it when it is given `onRowMove`.
         */
        row?: {
          id: string
          rows: readonly { id: string; label: string }[]
          onMove: (to: string) => void
        }
        onMove: (m: Move<C>) => void
        dragging?: boolean
      }
}

/**
 * What a card's menu holds beyond the moves. By default (`'list'`) it offers one "Move to <column>" and
 * "Move to <row>" per target before the entries; `moveInMenu: 'app'` leaves those rows out and the app's own
 * `menu` carries the non-drag move (WCAG 2.5.7), so it requires at least one entry. Move up and Move down
 * stay where the index allows.
 */
type KanbanCardMenu =
  | {
      moveInMenu?: 'list'
      /** Entries after the move rows: an action or a submenu of ticked choices. One entry is enough. */
      menu?: readonly MenuEntry[]
    }
  | {
      /** The app's `menu` replaces the "Move to <column>" and "Move to <row>" rows. */
      moveInMenu: 'app'
      menu: readonly [MenuEntry, ...MenuEntry[]]
    }

export type KanbanCardProps<C extends string> = KanbanCardBase<C> & KanbanCardMenu
