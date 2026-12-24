import type { LazyLabel } from './label'
import type { IconComponent, LinkHref } from './ports'

type ActionBase<R> = {
  /** Stable within its list: the menu key and, under its source, the palette row. */
  id: string
  /** Its name in a menu, the bulk bar and the palette; a function of the locale is read with the provider's. */
  label: LazyLabel
  icon?: IconComponent | undefined
  /**
   * `Mod+Shift+A`, or a sequence (`g a`): the grammar of `defineCommands`. Bound where a part hands
   * its actions to the palette, today a table's row actions: there the chord runs the action on the
   * reader's row and the row menus print it, while a `CommandPalette` is mounted (it is the one
   * key listener). A part that binds no chord draws none.
   */
  chord?: string | undefined
  /** Deletes or cannot be undone: the item is drawn in the destructive ink. */
  destructive?: boolean | undefined
  /**
   * `false` leaves the action inert: a menu draws it disabled, the palette leaves it out and its
   * chord does nothing. Read when a menu or the palette opens and at the key press.
   */
  enabled?: ((record: R) => boolean) | undefined
  /** True while the action runs on this record: the menu item is busy and inert. */
  loading?: ((record: R) => boolean) | undefined
}

/**
 * One action, declared once and drawn wherever it applies: a table's "..." menu and right-click
 * menu, a card's menu, the bulk bar, the command palette and a chord. `R` is the record it acts on
 * (a row, the selection); an action on a card closes over its own record and takes none.
 *
 * It runs a handler or opens a link, never both: a link keeps the anchor's middle click and new
 * tab in a menu, and the palette and a chord navigate to it. `confirm` on a handler asks first, on
 * every door, with the one `ConfirmDialog`.
 *
 * @useWhen a row, a card, a selection or a palette result offers something to do
 * @neverWhen the action is a button in a bar (`PageBar actions`, `FormAction`, `GlobalAction`) or an app-wide command (`defineCommands`)
 *
 * @example
 * const archive: Action<Invoice> = {
 *   id: 'archive', label: 'Archive', icon: Archive, chord: 'Mod+Backspace', destructive: true,
 *   enabled: (invoice) => invoice.status !== 'archived',
 *   run: (invoice) => archiveInvoice(invoice.id),
 *   confirm: { title: (invoice) => `Archive ${invoice.number}?`, label: 'Archive' },
 * }
 */
export type Action<R = void> = ActionBase<R> &
  (
    | {
        run: (record: R) => void | Promise<void>
        confirm?: ActionConfirm<R> | undefined
        href?: never
      }
    | { href: LinkHref; run?: never; confirm?: never }
  )

/** A line of a confirmation: the text, or a function of the record the action runs on. */
export type ConfirmText<R> = string | ((record: R) => string)

/**
 * The question an action asks before it runs: every door that runs it (a menu, the bulk bar, the
 * palette, a chord) opens one `ConfirmDialog` first, and `run` is called only once the reader
 * presses its action button; Escape and Cancel run nothing. A promise from `run` keeps the dialog
 * open and busy, and a rejection shows its cause in the dialog.
 *
 * A door asks inside an `ActionRunScope` (`basalt-ui/core/action-run`): a table, its bulk bar, an
 * object menu, a kanban card, a mail list, a row list, a tree, tabs, a stat card, a board and an
 * inner nav mount one. The head of a `ChartCard` or `DataPanel`, which keeps Base UI out of
 * `./charts`, asks under a scope the app mounts above it; with none it refuses the action and logs
 * why, never running it unasked. A ticked menu choice (`checked`) is a toggle and never asks.
 */
export type ActionConfirm<R = void> = {
  /** The question: `Delete invoice 41?`. */
  title: ConfirmText<R>
  /** One sentence under it: what happens, and that it cannot be undone. */
  description?: ConfirmText<R> | undefined
  /** The danger button's label: the `common.confirm` message when absent. Name the act: `Delete`. */
  label?: ConfirmText<R> | undefined
}

/** A confirm line's text for a record. */
export function confirmText<R>(text: ConfirmText<R>, record: R): string {
  return typeof text === 'function' ? text(record) : text
}

/**
 * An item of a submenu or of a chip's choices: an action that may show a tick. `checked` set (either
 * way) draws the item as a toggle, the current choice with the tick; it closes the menu once chosen.
 */
export type CheckedAction<R = void> = Action<R> & {
  checked?: boolean | undefined
  /** A tick is a toggle and never asks. */
  confirm?: never
}

/** A menu entry that opens a nested list of `items`, drawn with Menu's submenu (the arrow key opens it). */
export type SubmenuAction<R = void> = {
  id: string
  label: LazyLabel
  icon?: IconComponent | undefined
  items: readonly CheckedAction<R>[]
  /**
   * A search field above the items, which filters them by label as the reader types. It keeps the
   * focus while the arrows move over the matches, and Enter runs the highlighted one.
   */
  search?: boolean | undefined
  /**
   * Makes the list open ended: a last row, `Create "<text>"`, shows while no item's label is the
   * typed text, and choosing it calls this with that text, trimmed. It brings the search field.
   */
  onCreate?: ((text: string, record: R) => void | Promise<void>) | undefined
}

/** One entry of an object's menu: an action, or a submenu of ticked choices. */
export type MenuEntry<R = void> = Action<R> | SubmenuAction<R>

/** Whether a menu entry opens a submenu. */
export function isSubmenu<R>(entry: MenuEntry<R>): entry is SubmenuAction<R> {
  return 'items' in entry
}

/** Whether an action is live for a record: no `enabled` reads as yes, `loading` reads as no. */
export function actionEnabled<R>(action: Action<R>, record: R): boolean {
  return action.enabled?.(record) !== false && action.loading?.(record) !== true
}
