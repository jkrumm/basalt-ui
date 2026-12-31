/**
 * Page contract: the public types of `Page`, `PageBar`, `PageAside`, `Section`, `SplitPage` and
 * `InnerNav`. Types only, no value symbols. Sketched in docs/v3/concepts/shell-nav-router.md sections
 * 3.2, 3.3 and 3.6, and docs/v3/concepts/ai-mdx.md section 4 (`MDXComponents`).
 */
import type { ComponentType, ReactNode } from 'react'
import type { KeyChar } from './search-hint'
import type { LazyLabel } from '../core/label'
import type { CardMenu, InfoEntry } from '../core/phase'
import type {
  ConnectionView,
  ControlHandle,
  ControlsSlot,
  FreshnessView,
  IconComponent,
  LinkHref,
  NavTarget,
  Phase,
  QueryStateLike,
  RecordSequence,
  Tone,
} from '../core/ports'

// ---- Targets shared with the shell (`shell -> page` is the declared edge), InnerNav's badge -----

export type { LinkHref, NavTarget }

/**
 * One field per row: a count, or a dot. A dot's `label` is what it means, said after the item's
 * name ("Settings, connection lost"); never drawn. Without one the phone bar says "new".
 */
export type InnerNavBadge =
  | { count: number; attention?: boolean; label?: never; tone?: never }
  | { dot: true; attention?: boolean; label?: LazyLabel; tone?: never }

// ---- Page and PageBar (3.2) ---------------------------------------------------------------

export type PageProps = {
  /** Scopes commands. */
  area?: string
  /**
   * `true` fills the work surface (a definite height, no gutter, no gap: one main part such as a table
   * or canvas meets its edges, `{ min }` keeps a floor in px); `'last'` keeps the padded page and gives
   * its last block the height left over, at least 320 px or `{ last: true, min }`, then scrolls.
   */
  fill?: boolean | 'last' | { min: number; last?: boolean }
  /** Renders `<main>` with no `PageHost`. */
  landmark?: boolean
  children?: ReactNode
}

// minimal; concept elides it
export type PageActionMobile = 'bar' | 'more' | 'hidden'

/**
 * Items sharing a `group` render joined and fold together. An action runs `onClick`, or with `href`
 * it is a link (a typed route or a URL that leaves the app): middle-click, copy link and the link role.
 * `loading` draws the button's busy state (a spinner, the width kept) and `disabled` its inert one;
 * both stop `onClick` from running, in the bar and in the More menu. A link takes both too: while
 * either holds, it draws the inert button (or menu item) and no anchor, so nothing navigates.
 */
export type PageButtonAction = {
  id: string
  label: string
  icon?: IconComponent
  primary?: boolean
  group?: string
  mobile?: PageActionMobile
  loading?: boolean
  disabled?: boolean
} & ({ onClick: () => void; href?: never } | { href: LinkHref; onClick?: never })

export type PageTextAction = {
  kind: 'text'
  id: string
  text: string
  mobile?: PageActionMobile
}

export type PageAction = PageButtonAction | PageTextAction

/**
 * What a tab carries beside its label: a count in muted tabular figures (`attention` draws it in
 * the bad tone, for the tab that needs the reader) and a dot in a tone before the label. A count above
 * `max` draws as `99+` (for `max: 99`); a screen reader still gets the full number. Unset draws every count.
 */
export type PageTabBadge = { count?: number; max?: number; attention?: boolean; tone?: Tone }

/**
 * A page's or section's view switch: a tab strip drawn from an enum field (`label` is its
 * accessible name), or a `ControlsSlot` for custom content (a `ViewTabs`, for its phone forms).
 * `badges` gives a tab of the strip its count and tone, keyed by the field's value.
 */
export type PageTabs<K extends string = string> =
  | ControlsSlot
  | {
      state: ControlHandle<K>
      label: string
      badges?: Partial<Record<K, PageTabBadge>>
      /** A tab's text in place of the field's own `.labels()`: copy that arrives as data, not at declare time. */
      labels?: Partial<Record<K, string>>
    }

/** One tab that is an address: a route or a URL, with the badge of a `PageTabBadge`. */
export type PageLinkTab = PageTabBadge & {
  /** The tab's text, unique in its strip. */
  label: string
  href: LinkHref
  /**
   * One sentence about where the tab leads, in a tooltip on hover and keyboard focus. Touch has no
   * way to it, so it never holds a fact the page needs.
   */
  hint?: string
  /** Draws it as the open tab and sets `aria-current="page"`; unset, the router marks the link of the page it is on. */
  current?: boolean
}

/** Tabs that lead to other routes, one per page: a `nav` of links named by `label`. */
export type PageLinkTabs = { links: readonly PageLinkTab[]; label: string }

/**
 * The view row's search: a string field, written as the reader types. `label` names the box. `hint`
 * is one printable key that focuses the box from anywhere on the page, drawn at the box's end.
 * `attached` is a button joined to the box's end edge. `delay` writes after a pause of that many
 * milliseconds instead of on each key: Enter and blur write at once, and so does an emptied box.
 */
export type PageSearch = {
  state: ControlHandle<string>
  label: string
  placeholder?: string
  hint?: KeyChar
  delay?: number
  attached?: { label: string; icon?: IconComponent; onClick: () => void; pressed?: boolean }
}

/** One layout of the view row's toggle: drawn as its icon, named by `label`. */
export type PageLayoutOption<L extends string = string> = {
  value: L
  label: string
  icon: IconComponent
}

/** The view row's layout toggle (table, cards): an enum field and an icon per value. */
export type PageLayout<L extends string = string> = {
  state: ControlHandle<L>
  label: string
  options: readonly PageLayoutOption<L>[]
}

/** The view row's view-settings button, drawn as an icon before the actions. */
export type PageSettings = { label: string; icon?: IconComponent; onClick: () => void }

/**
 * What a record page's band says about the record beside its title: a face, a type line and tags.
 * Draws only with a `title`, which it then names visibly, so the page is named once.
 */
export type PageIdentity = {
  /** A face before the title. `{}` draws the title's initials. */
  avatar?: { src?: string; icon?: IconComponent; shape?: 'person' | 'object' }
  /** One muted line under the title: a city, a domain, a type. */
  subtitle?: string
  /** Trailing tags (Badges, a Status); they never shrink below their content. */
  tags?: ReactNode
}

/**
 * The records a routed record page steps through: the opener's order, the shown id and the step
 * (`RecordSequence`), with `close`, the list the record was opened from. Absent, close goes to
 * `parent` (the nearest, in a list); with neither there is no close.
 */
export type PageRecords = RecordSequence & { close?: LinkHref }

export type PageBarProps<K extends string = string, L extends string = string> = {
  /** Breadcrumb leaf and `h1` in a shell; the visible `h1` without one. */
  title?: string
  /**
   * A record page's identity: the band draws the title as a heading with its face, subtitle and
   * tags (the title is then the visible `h1` in a shell too, and the breadcrumb leaf is kept).
   * Needs `title`; the page's own body then never repeats the record's name.
   */
  identity?: PageIdentity
  /**
   * The way up, drawn before the title: one parent, or a list with the nearest last. A shell draws
   * each as a link, after the ancestors its nav and routes name; a phone draws them without the section, the far ones folded where they do not fit.
   */
  parent?: { label: string; href: LinkHref } | readonly { label: string; href: LinkHref }[]
  /**
   * `parent` is the whole way up: a shell draws no section, nav ancestor or path prefix before it.
   * For a page whose way up is not its address, such as `/chats/$id` opened under a product.
   */
  parentOnly?: boolean | undefined
  controls?: ControlsSlot
  /** A view switch (`PageTabs`), or one link per route (`PageLinkTabs`). */
  tabs?: PageTabs<K> | PageLinkTabs
  /**
   * Gives the band its place under a page head where no `PageSummary size="page"` stands before it:
   * the app draws its own head there, or nothing while a read loads or after it failed. A
   * `PageSummary size="page"`, wrapped or not, gives it on its own.
   */
  underHead?: boolean | undefined
  /** Before `controls`; below `@wide` it takes a line of its own. */
  search?: PageSearch
  /** After `refresh`, before `settings`; `undefined` draws none (`useTableViews().layout` with one layout). */
  layout?: PageLayout<L> | undefined
  /** After `layout`, before `actions`. */
  settings?: PageSettings
  /** `useConnection()`: draws `ConnectionIndicator` in the end slot, before `refresh`. */
  connection?: ConnectionView
  refresh?: { scope: 'page' | 'global' } & FreshnessView['button']
  /**
   * The record this page is: a star that adds it to the shell rail's Favorites. In the view row it
   * sits before `settings`; without a row it leads the header's actions. Nothing outside an `AppShell`.
   */
  favorite?: FavoriteInput
  /**
   * The list a routed record page was opened from: previous, next and close beside the page's
   * actions, the same steps a `Peek` draws, and `k` and `j` step through it (the shell's
   * `record.previous` and `record.next` commands, listed in the palette and the shortcut list).
   * `onStep` navigates to the record's route; the list's order is the opener's.
   */
  records?: PageRecords | undefined
  /**
   * At most 5, at most one `primary`, none required. They end the band, the primary last; in a
   * shell the band is the work surface's first line, under the breadcrumb strip.
   */
  actions?: readonly [PageAction?, PageAction?, PageAction?, PageAction?, PageAction?]
}

// ---- PageAside (3.2) ----------------------------------------------------------------------

export type PageAsideProps = {
  /** Header and `aria-label`; required. */
  title: string
  width?: number
  /**
   * Open state, device or URL lane. A boolean field is open while it is `true`; a string field
   * holds the open record's id: open while it holds a value, and a close clears it.
   */
  state?: ControlHandle<boolean> | ControlHandle<string>
  dock?: 'always' | 'auto'
  children?: ReactNode
}

// ---- Section (3.2, 8) ---------------------------------------------------------------------

export type SectionProps<K extends string = string> = {
  title: string
  /** One line beside the title, shown while collapsed too. */
  summary?: string
  controls?: ControlsSlot
  /** The section's view switch, beside the title. */
  tabs?: PageTabs<K>
  /**
   * The heading element. 3 and 4 are a part of a section and draw the quiet sub-heading unless
   * `quiet` says otherwise.
   *
   * @default 2
   */
  headingLevel?: 2 | 3 | 4
  /**
   * The quiet sub-heading, asked for apart from the level: small, muted, closer to its body, with a
   * `summary` count in tabular figures. `true` on an `h2` titles a group over cards titled `h3`.
   *
   * @default headingLevel > 2
   */
  quiet?: boolean | undefined
  /** The title's definition, behind the card head's info glyph; an array is one paragraph per entry, which may end with a link. */
  info?: string | readonly InfoEntry[]
  /** How many the section holds, beside the title. */
  count?: number
  /** At the far end of the heading row: one link, or one line that reads what is under the pointer. */
  end?: ReactNode
  /** A hairline under the heading row; `above` draws it over the section instead, in the middle of the page's gap. */
  divided?: boolean | 'above'
  /** The heading is the trigger; open state is uncontrolled or a handle (F2 amendment n5). */
  collapsible?: { defaultOpen?: boolean; state?: ControlHandle<boolean> }
  children?: ReactNode
}

// ---- InnerNav and SplitPage (3.3) ---------------------------------------------------------

// minimal; concept elides it (a `replace` field is a compile error)
export type PushField<K extends string> = ControlHandle<K> & { readonly history: 'push' }

export type InnerNavItem = {
  id: string
  label: string
  icon?: IconComponent
  /** Leaves the field: a route or URL the item opens instead of writing the field. A `navTarget` is a typed route. */
  href?: LinkHref
  badge?: InnerNavBadge
  menu?: CardMenu
}

export type InnerNavGroup = { id: string; label: string; items: readonly InnerNavItem[] }

/** A route-backed entry: its section is a child route, and the router says which one is current. */
export type InnerNavRouteItem = Omit<InnerNavItem, 'href'> & { href: NavTarget }

export type InnerNavRouteGroup = { id: string; label: string; items: readonly InnerNavRouteItem[] }

type InnerNavBase = {
  label: string
  filter?: ControlsSlot
  /** The query the nav's items wait on: while it loads, every item draws a placeholder row with no link. */
  phase?: Phase | QueryStateLike | undefined
}

/**
 * Two forms. With `state`, a push field holds the section and each item writes it. Without it,
 * every item is a `navTarget` to a child route of the page's layout route, so reload and Back keep
 * the section and the router marks the current one.
 */
export type InnerNavProps<K extends string = string> = InnerNavBase &
  (
    | { state: PushField<K>; groups: readonly InnerNavGroup[] }
    | { state?: never; groups: readonly InnerNavRouteGroup[] }
  )

export type SplitPageProps = {
  /** Narrow: the list while unset, the pane when set. CSS only. */
  selected: boolean
  /**
   * The way back below the `wide` tier, written from the same field that `selected` reads: the
   * pane field's `clear`. Without it a phone's pane has only the browser's back. Absent from the
   * pane at `wide` and up, where the list sits beside it.
   */
  onBack?: () => void
  /** The back link's text; names the list (`Settings`). Defaults to the catalogue's `common.back`. */
  backLabel?: string
  list: () => ReactNode
  /** The chosen thing's pane. While `selected` is false, what it returns is the empty detail (a hint, a default pane) beside the list; returning nothing (`null`, `undefined`, a boolean or `''`) gives the list the whole row at the wide tier. */
  detail: () => ReactNode
  /** The list column's width becomes the reader's: a separator on its end edge (pointer, arrows, Home and End, Enter or a double click to reset), remembered on the device per id. Only at the wide tier; below it one pane shows. `initial`, `min` and `max` default to 320, 240 and 640 px; without `resize` the column is a fixed 320 px. */
  resize?: { id: string; initial?: number; min?: number; max?: number }
  /** Who scrolls: 'page' (default) the list in its own ScrollArea and the detail with the page; 'panes' both panes are bounded to the page's height and each brings its own scroller (a virtual list, a ScrollArea), for a fill page such as a mailbox. */
  scroll?: 'page' | 'panes'
}

// ---- MDX (ai-mdx 4) -----------------------------------------------------------------------

// minimal; concept elides it
/** Type of `mdxComponents`: h2-h4 with anchors, a, table, blockquote, Callout, Steps, Step, Tabs, Tab, Figure, Kbd. */
export type MDXComponents = Readonly<Record<string, ComponentType<never>>>

// ---- Favorites (shell nav) ----------------------------------------------------------------

/** One favorite as stored: serialisable, so a store can keep it anywhere. */
export type FavoriteEntry = { id: string; label: string; href: string }

/**
 * Where an app's favorites live. The default is `persisted` under `<storageKey>-favorites`; an
 * app that keeps them on a server passes its own. `get` returns the same array until `set` or an
 * outside change replaces it.
 */
export type FavoritesStore = {
  get(): readonly FavoriteEntry[]
  set(next: readonly FavoriteEntry[]): void
  subscribe(listener: () => void): () => void
}

/** What a record offers to be favorited: a stable id, a label, where it opens and its glyph. */
export type FavoriteInput = {
  id: string
  label: string
  target: LinkHref
  /** Drawn on the rail row for this session; a stored favorite keeps no glyph. */
  icon?: IconComponent
}
