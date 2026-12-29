/**
 * The palette's record types, apart from the search that fills them. A parts app names them from the
 * root `basalt-ui` entry, which must not reach the router the search imports: this module imports only
 * the action and port types.
 */
import type { Action } from '../../core/action'
import type { IconComponent, LinkHref } from '../../core/ports'

/** One record a source found. */
export type PaletteResult = {
  /** Unique within its source. */
  id: string
  title: string
  /** A short noun for the row's last column: 'Supplier', 'Invoice'. */
  kind?: string
  /** A short code in the column before `kind`: '#1204', 'INV-88', '3 open'. */
  reference?: string
  /** One muted line after the title. */
  detail?: string
  icon?: IconComponent
  /** Where choosing the row goes: a `navTarget(...)`, or a URL that leaves the app. */
  to: LinkHref
  /** Secondary actions: a trailing button each, and `Mod+Enter` runs the first. */
  actions?: readonly Action[]
}

/** A row of one of the app's own groups: it opens `to` or calls `run`, never both. */
export type PaletteRow = Omit<PaletteResult, 'to'> &
  ({ to: LinkHref; run?: never } | { run: () => void | Promise<void>; to?: never })

/** A group the app names and fills itself: 'Recent', 'This page'. */
export type PaletteGroup = {
  /** The group heading, unique within the list. */
  label: string
  /** Drawn in this order; each `id` is unique within its group. */
  rows: readonly PaletteRow[]
  /**
   * Draws the rows as tiles, icon over title, this many across: a grid of places. A tile shows no
   * `detail`, `reference`, `kind` or buttons; its `actions` open on right click and long press.
   */
  tiles?: 2 | 3 | undefined
}

/**
 * The acts of the thing in view, the same list its row menu and panel foot take: the palette's
 * first group. A record's actions come bound to it with `bindActions(actions, record)`.
 */
export type PaletteActions = {
  /** The group heading. */
  label: string
  actions: readonly Action[]
}

/** A place the palette searches records in. */
export type PaletteSource = {
  /** Stable: keys the recents in storage. */
  id: string
  /** The group heading. */
  label: string
  /** Called with the trimmed query, debounced (150 ms); a newer query aborts the older call through signal. */
  search(query: string, signal: AbortSignal): Promise<readonly PaletteResult[]>
  /** Rows shown at most. Default 8. */
  limit?: number
  /** Opened results remembered and shown while the query is empty. Default 5; 0 turns it off. */
  recents?: number
}
