/**
 * Shell contract: the public types of `AppShell`, the nav declaration and the window chrome.
 * Types only, no value symbols. Sketched in docs/v3/concepts/shell-nav-router.md sections
 * 3.1, 3.5 and 8.
 */
import type { ReactNode } from 'react'
import type { MenuEntry } from '../core/action'
import type { ControlsSlot, DragData, DragLike, IconComponent, LinkHref } from '../core/ports'
import type { FavoritesStore } from '../page/contract'
import type { DefinedNav, NavBadges, NavColumnId, NavItemId } from '../router/nav/types'
import type { SizeClass } from '../page/use-size-class'

// ---- Opaque targets and size ---------------------------------------------------------------

/** The frame axis (never page layout); the rail is hidden compact, collapsed medium, open expanded. */
export type { SizeClass }

/** What a `custom`, `popover` or block slot receives; clipped to the header row. */
export type ShellBox = { height: number; sizeClass: SizeClass }

// ---- Nav (3.1) ----------------------------------------------------------------------------

// The nav and its badges are `basalt-ui/router`'s: `AppShell nav` takes a `defineNav` result
// (`DefinedNav`) and `badges` is `NavBadges` of that same declaration, so a badge key that names no
// item and a hand-written nav object do not compile.

// ---- Header actions, rail blocks, settings, account (3.1) ---------------------------------

type GlobalActionBase = {
  id: string
  label: string
  /** Yields first when low; default 1. */
  priority?: number
  mobile?: 'bar' | 'more' | 'hidden'
}

export type GlobalAction =
  | (GlobalActionBase & { kind: 'button'; icon: IconComponent; onClick: () => void })
  | (GlobalActionBase & {
      kind: 'popover'
      icon: IconComponent
      badge?: number
      content: (box: ShellBox) => ReactNode
    })
  /** Counted escape; re-renders alone. */
  | (GlobalActionBase & { kind: 'custom'; render: (box: ShellBox) => ReactNode })

/** A head's own lamp: red (broken) or blue (new). What is at work is its `work` number. */
export type RailListSign = 'broken' | 'new'

/** What a row's sign says, before its title: seven signs, each its own shape and ink. */
export type RailListRowState = 'asks' | 'stuck' | 'work' | 'waits' | 'new' | 'quiet' | 'ended'

/**
 * More about a row or head than its line holds: shown beside it after 400 ms of hover or keyboard
 * focus, and as the first lines of its menu (long press, right click, Shift+F10).
 */
export type RailListFacts = {
  title: string
  /** One line under the title. */
  line?: string
  /** Label and value pairs; the first four are drawn. */
  pairs?: readonly ColumnFact[]
}

/** An act of its own on a head, beside its link and its menu. */
export type RailListAct = {
  /** The act's name for a screen reader (`New chat`, `waiting for you`). */
  label: string
  onPress: () => void
}

/** One row under a group: a title, an optional second line, and a time or word at the title's end. */
export type RailListRow = {
  id: string
  title: string
  /** The second line, drawn small. A row without it is one line. */
  say?: string
  /**
   * The sign before the title. Once one row of the list has a state, the others keep its room, so
   * titles stay in one column.
   */
  state?: RailListRowState
  /**
   * Makes the row's sign a button, drawn as `icon` where the state's sign stands (a check that
   * closes the chat): a press, Enter or Space runs `onPress` and does not follow the row. `label`
   * names the act; the row's title follows it in the button's accessible name, and the row's link
   * still says its `state`. Reached by Left from the row. On touch the sign's column of the whole
   * list widens to hold a 44 px target.
   */
  signAct?: RailListAct & { icon: IconComponent }
  /** A glyph before the title, after the state's sign: what kind of thing the row is. */
  icon?: IconComponent
  /**
   * A second glyph at the row's end, after `end` (pinned, shared). `label` is its name, and joins
   * the row's accessible name.
   */
  mark?: { icon: IconComponent; label: string }
  /**
   * Makes the row a drop target of the block's `drop`: only a drag whose `data.scope` equals
   * `drop.scope` lands on it (as `SortableList`'s rows do). Without the block's `drop` it does
   * nothing. A drag has no keyboard path: add the same act to `actions`.
   */
  drop?: DragData
  facts?: RailListFacts
  /** A short time (`12:58`); a word fits too. */
  end?: string
  /** `end` waits for the reader: it is drawn in the accent ink. */
  asks?: boolean
  /** Something new: the title is bold. */
  fresh?: boolean
  href: LinkHref
  /** The row names the page on screen. */
  current?: boolean
  /** The row's own acts, on right click, long press, Shift+F10 and "..."; Open and Copy link follow them. */
  actions?: readonly MenuEntry[]
}

export type RailListHead = {
  name: string
  href: LinkHref
  current?: boolean
  sign?: RailListSign
  /** Agents at work: a green lamp and this number, beside `sign`. `0` draws nothing. */
  work?: number
  /** A number that can be pressed, at the head's end; its name is the number and `label`. `0` draws nothing. */
  count?: RailListAct & { value: number }
  /** A plus at the head's end: an act of its own (a new chat). */
  add?: RailListAct
  facts?: RailListFacts
  /** As `RailListRow.actions`. */
  actions?: readonly MenuEntry[]
}

/** A group of rows, under a head row when it has one (without it the rows stand alone). */
export type RailListGroup = {
  id: string
  head?: RailListHead
  rows?: readonly RailListRow[]
}

export type RailBlock =
  | { kind: 'progress'; id: string; label: string; value: number }
  | {
      /**
       * Named things in the rail: groups with a head row (name, sign, number) over rows of one or
       * two lines. It is one Tab stop: the arrows move over its rows, Right reaches a row's "..."
       * and then a head's number and plus.
       * The collapsed rail draws `icon` with the worst sign of the groups and opens the list there.
       */
      kind: 'list'
      id: string
      /** The heading over the list, and the name of its collapsed icon. */
      label: string
      icon: IconComponent
      /** A link beside the heading (`All 18`). */
      more?: { label: string; href: LinkHref }
      groups: readonly RailListGroup[]
      /** As a custom block's. @default 'nav' */
      placement?: 'top' | 'nav' | 'bottom'
      /**
       * Lets a dragged item land on the rows that carry `drop`, in the open rail and in the
       * collapsed rail's popover. `port` is `drag` from `basalt-ui/ui/sortable-list`; a row
       * highlights while a matching drag is over it, and `onDrop` gets the dragged item's data and
       * the row's id. Add the same act to each row's `actions`, the keyboard's way.
       */
      drop?: { port: DragLike; onDrop: (source: DragData, rowId: string) => void }
    }
  | {
      kind: 'custom'
      id: string
      /**
       * What names it on the collapsed rail: an icon that opens it in a popover. Without it the block
       * leaves the collapsed rail. `dot` puts a status dot on the icon; `label` says what it means.
       */
      collapsed?: { label: string; icon: IconComponent; dot?: 'good' | 'warn' | 'bad' }
      /**
       * `'top'` above the search row and the first section, outside the scroll region; `'nav'` after
       * the sections in the scroll region; `'bottom'` pins it above the rail foot. @default 'nav'
       */
      placement?: 'top' | 'nav' | 'bottom'
      /** The whole block is one link. No control stands inside `render` then. */
      href?: LinkHref
      /** The block's link names the page on screen. */
      current?: boolean
      render: (box: ShellBox) => ReactNode
    }

/** The act of a phone's section bar: a round button in the row, one of its five places, never current. */
export type PhoneBarAction = {
  label: string
  icon: IconComponent
  /** @default 'centre' */
  position?: 'centre'
} & ({ onPress: () => void; href?: never } | { href: LinkHref; onPress?: never })

export type MobileBar = {
  /**
   * `false` draws no More: up to five places, and what only the rail behind More showed (rows past
   * the places, rail blocks, settings, the account) is the app's to reach. @default true
   */
  more?: boolean
  action?: PhoneBarAction
}

export type SettingsItem = { id: string; label: string; icon?: IconComponent; onClick: () => void }

export type SettingsConfig = { mode: 'menu'; items: readonly SettingsItem[] }

// minimal; concept elides it
export type AccountRow = { label: string; onClick: () => void }

export type Account =
  | { status: 'loading' }
  | { status: 'signed-out'; onSignIn: () => void }
  | {
      status: 'signed-in'
      name: string
      /** Email or plan text. */
      detail?: string
      avatar?: string
      /** Manage account and the like. */
      rows?: readonly AccountRow[]
      onSignOut?: () => void
    }

// ---- AppShell (3.1) -----------------------------------------------------------------------

/**
 * `native-overlay`: header 52, lead inset, drag region, and the window habits of a desktop app (arrow
 * cursor, system scrollbars, faint title row and rail while another app is in front).
 */
export type ShellChrome = 'web' | 'native-overlay'

/**
 * How the work surface sits on the frame from `md` up: `panel` is inset, rounded and hairline
 * bordered; `flush` meets the window's edges with one hairline on the rail side. Compact is always flush.
 */
export type ShellFrame = 'panel' | 'flush'

/**
 * What the shell's own chrome is made of. `glass` tints the frame (rail, header, brand zone, section
 * column, phone section bar) and the phone's section tray translucent and blurs what is behind them;
 * the work surface and its content stay opaque. In a transparent desktop window the native material
 * shows through. A reader who asks for reduced transparency gets `solid`.
 */
export type ShellMaterial = 'solid' | 'glass'

export type ShellBrand = { name: string; logo?: IconComponent }

/** One workspace in the switcher: a face (an image, else a glyph, else its initials) and a name. */
export type Workspace = { id: string; label: string; avatar?: string; icon?: IconComponent }

/**
 * The workspace switcher at the top of the rail. `onSwitch` gets the chosen id; the app decides what
 * switching does (a route, a session, a refetch). `manage` adds a last row that opens the app's own
 * workspace settings.
 */
export type WorkspaceSwitcher = {
  current: Workspace
  options: readonly Workspace[]
  onSwitch: (id: string) => void
  manage?: { label: string; href: LinkHref }
}

/** One fact of a column footer. */
export type ColumnFact = { label: string; value: string | number }

/**
 * The foot of a section column, as data: live numbers about the section. `progress` is a meter
 * (`value` from 0 to 1) under its label with an optional `detail` line (`6.2 of 10 GB`); `facts`
 * holds one or two label and value pairs.
 */
export type ColumnFooter =
  | { kind: 'progress'; label: string; value: number; detail?: string }
  | { kind: 'facts'; facts: readonly [ColumnFact] | readonly [ColumnFact, ColumnFact] }

/**
 * Where the nav sits from `md` up: `rail` at the start edge, or `top`, a link row in the header with
 * no rail. Both draw the same `defineNav`, an item's section column, the workspace switcher and the
 * same phone nav; only the rail lists favorites.
 */
export type ShellLayout = 'rail' | 'top'

/**
 * The rail layout holds rail blocks and the Favorites list; the top layout has no rail, so a
 * block or a favorites store there does not compile, and a favorite star draws nothing.
 */
type ShellLayoutProps =
  | {
      layout?: 'rail'
      /**
       * How the folded rail opens from `md` up. `beside` (default): the rail takes its width and the
       * page yields it. `over`: the column stays the 48 px icon rail and the open rail lies over the
       * page until a destination, a press outside or Escape closes it; nothing is stored. A touch
       * tablet keeps its width this way: `railOpens={coarse ? 'over' : 'beside'}`.
       */
      railOpens?: 'beside' | 'over'
      blocks?: readonly RailBlock[]
      /**
       * The open rail's width in px until the reader drags it, and the one a double click on the
       * handle returns to; within 200 and 360. @default 240
       */
      railDefaultWidth?: number
      /**
       * Where the rail's Favorites section keeps its entries. Default: `persisted` under
       * `basalt:<storageKey>-favorites`.
       */
      favorites?: FavoritesStore
      /**
       * The rail's one-line rows (destinations, favorites, search, settings, account) at the height
       * of a one-line rail list row: 28 px by mouse instead of 32, 44 px by touch, the phone's More
       * rail included. Default `false`.
       */
      denseRail?: boolean
    }
  | {
      layout: 'top'
      railOpens?: never
      railDefaultWidth?: never
      blocks?: never
      favorites?: never
      denseRail?: never
    }

/** `N` is the `defineNav` result passed as `nav`; `badges` is keyed by its item ids. */
export type AppShellProps<N extends DefinedNav = DefinedNav> = ShellLayoutProps & {
  nav: N
  brand: ShellBrand
  badges?: NoInfer<NavBadges<N>>
  /**
   * This is not access control (guard the route): the ids here are left out of every projection
   * (rail, top layout, section column, phone bar and More tray, command palette) while the reader's
   * role lacks them. They still count for the active item, the breadcrumb and the document title,
   * so a link a reader opens directly shows the right page title.
   */
  hidden?: NoInfer<readonly NavItemId<N>[]>
  /** The foot of each section column, keyed by the id of the item that opens it. */
  columnFooter?: NoInfer<Partial<Record<NavColumnId<N>, ColumnFooter>>>
  /**
   * `globalControls(specs)` from `basalt-ui/controls` keeps its `Filters (n)` sheet below md;
   * `filters(specs)` also fits but is hidden below md.
   */
  globalControls?: ControlsSlot
  globalActions?: readonly GlobalAction[]
  settings?: SettingsConfig
  account?: Account
  search?: { onOpen: () => void }
  /** The phone's section bar: without More, with an act in the middle. */
  mobileBar?: MobileBar | undefined
  /** A workspace switcher in the brand zone; on a phone the rail behind More draws it at its head. */
  workspace?: WorkspaceSwitcher
  /**
   * The key the rail's collapse is stored under; the width the reader dragged it to lives beside it
   * under `<storageKey>-width`.
   */
  storageKey?: string
  chrome?: ShellChrome
  /**
   * Where a page's `PageBar` row is drawn. `titlebar` puts it into the 52 px title row of
   * `chrome="native-overlay"` in place of the band; on the web and on a compact screen it changes
   * nothing, and a bar with an `identity` stays a band. Default `band`.
   */
  pageBar?: 'band' | 'titlebar'
  /** Default `panel`. */
  frame?: ShellFrame
  /** Default `solid`. */
  material?: ShellMaterial
  /**
   * More room on every page: 32 px between sections and in the split of `CardGrid` and
   * `SectionGrid`, and 24 px at the page's edge from 840 px up (16 px on a phone). Default `false`.
   */
  roomy?: boolean
  compactHeader?: 'show' | 'hidden'
  /** A live count the shell writes ahead of the document title: `(3) Needs you · Factory`. */
  titleCount?: number | undefined
  /**
   * What the shell writes to `document.title`, by default `page · brand` with `titleCount` ahead. A
   * function returns the whole title, so `() => 'Acme'` keeps the tab and the history fixed (the
   * count is its to write); `false` writes nothing and leaves the title to the app. The crumb, the
   * heading and the route announcer name the page either way.
   */
  documentTitle?:
    | false
    | ((parts: { page: string | undefined; brand: string; count: number | undefined }) => string)
    | undefined
  children?: ReactNode
}

/** Return of `useWindowChrome()`. */
export type WindowChrome = { chrome: ShellChrome; leadInset: number }
