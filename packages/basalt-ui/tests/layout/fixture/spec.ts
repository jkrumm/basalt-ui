/**
 * The wire format between a layout test (Bun) and the fixture app (browser).
 *
 * Everything here is JSON-serializable on purpose — it crosses `page.evaluate`. Icons, anchors and
 * handlers are NOT expressible and are supplied by the scenario (`v3/scenarios`), which is the point: a
 * fixture describes a NAV SHAPE, never a rendering. The rendering is `AppShell`'s, unmodified.
 *
 * This is the extension seam. A new invariant is usually a new spec literal in the test file and
 * nothing else; a field one scenario alone reads belongs to that scenario's own spec type.
 */

import type { ShellChrome } from '../../../src/shell/contract'

export type ItemSpec = {
  key: string
  label: string
  short?: string
  mobile?: false
  active?: boolean
  disabled?: boolean
  count?: number
  children?: ItemSpec[]
  /** A foldable parent; `defaultCollapsed` seeds it folded. */
  collapsible?: true
  defaultCollapsed?: true
}

export type SectionSpec = {
  label: string
  items: ItemSpec[]
  /** A foldable section; `defaultCollapsed` seeds it folded — argo's "Other" shape. */
  collapsible?: true
  defaultCollapsed?: true
}

/**
 * A `PageBar` with row-2 pills and row-1 actions, mounted for its own sake rather than as the
 * aside's projection host. Exists for the phone-overflow guard: `PageBar`'s rows are
 * `flex-wrap: nowrap` with no `overflow-x` by law C7, so a bar carrying several controls is one of
 * the two shapes that can widen a 320px page.
 */
export type BarSpec = {
  /** Shell-less title / row-1 lead. Ignored inside a shell, where the breadcrumb names the page. */
  title?: string
  /** How many filter pills ride row 2. */
  pills?: number
  /**
   * How many options ride row 2's `ViewTabs` strip (`PageBar.tabs`), 0 ⇒ no strip at all.
   *
   * Exists because round 2 put a `ViewTabs` in `tabs` on nearly every playground route, and the
   * strip has a WIDTH LAW no other row-2 slot has: `ViewTabs` renders a real segmented strip up to
   * three options and collapses to a `Select` past it, in CSS. Three and four are therefore two
   * different components in the same slot, and only the four-up case exercises the collapse — so
   * the count is the knob, not a boolean. The labels are `BAR_LABELS`' production-length ones
   * (`Organic search`, …), because a strip of `Tab 1`s fits at a width no real strip fits at.
   */
  tabs?: number
  /** How many row-1 actions ride the header portal. */
  actions?: number
  /**
   * Gives every action an `icon`. OPT-IN rather than the default, because it moves geometry in two
   * places at once and only one of them is wanted: it is the precondition for `BarEntry`'s `md`
   * label fold (a secondary with no icon has nothing to fall back to and keeps its label at every
   * width), and it also widens the compact mobile primary that the phone-overflow tests measure.
   * A desktop test opts in; the phone sweeps keep the shape they were written against.
   */
  actionIcons?: true
  /**
   * The bar's crumb parent: a path string, installed through the provider's router link. The page also
   * prints the router's location (`data-testid="location"`), because a memory history never shows in
   * the browser's own address.
   */
  parent?: { label: string; href: string } | { label: string; href: string }[]
  /** Gives the bar a `favorite` (the star), so a phone's page bar carries it beside its primary action. */
  favorite?: true
}

/**
 * The sidebar's pinned FOOTER region — the block below the nav scroll area holding the settings
 * rows and the account row (`app-sidebar.tsx`).
 *
 * It renders ONLY when the consumer supplies at least one of these props, which is why the footer's
 * rhythm — the gap that separates it from the scroll region, and the gap between its own rows —
 * had no fixture to be measured in until this field existed.
 */
export type SidebarSpec = {
  /** Mounts the account row (`status: 'authenticated'`) — the footer's bottom-most child. */
  account?: true
  /**
   * How many `settingsMenuItems` ride the footer. Three or fewer render as FLAT rows, four or more
   * collapse into the single gear menu (`AppSidebarProps.settingsMenuItems` documents the
   * threshold) — the flat form is the one with a rhythm to measure.
   */
  settings?: number
}

/**
 * A `PageAside` claiming the shell's aside region, plus the `PageBar` row 2 its phone projection
 * needs a pill to hang off.
 *
 * Exists for ONE invariant class, and it is the class happy-dom is worst at: WHICH of the aside's
 * two projections is live is decided by a viewport read (law C9's declared exception,
 * `docs/ASIDE-SPEC.md` §0), and happy-dom's `matchMedia` answers for one hard-coded width. Only a
 * real browser can show the desktop panel and the phone pill in the same suite — and, crucially,
 * that the aside's children are mounted exactly ONCE at each of them.
 */
export type AsideSpec = {
  /** The aside's `title` — the sheet's heading and the `Panel` pill's accessible name. */
  title: string
}

export type FixtureSpec = {
  /** Two `custom` status chips in the header, which a phone keeps. */
  statusGroups?: true
  sections: SectionSpec[]
  /** `AppShell chrome`, read by the fixtures that mount one. Omitted: the web build. */
  chrome?: ShellChrome
  /** −3..+3 density knob. Every touch-target floor must hold at every level. */
  density?: number
  /**
   * `false` builds every destination WITHOUT an `icon` — a consumer shipping no icon dependency,
   * which basalt supports. The active pill is the icon slot's own background, so this is the shape
   * that used to collapse it to a 24x4px dash.
   */
  icons?: boolean
  /** Filler height in px above the `[data-testid="content-end"]` sentinel. */
  bodyHeight?: number
  /** A tall `ArticleLayout`, with sections by default or a prose body. */
  article?: true | 'prose'
  /** `--basalt-shell-safe-bottom` on `<html>` in px: the home indicator a headless browser never has. */
  safeBottom?: number
  /** A text field (`data-testid="field"`) after the filler, for the keyboard checks. */
  field?: true
  /** Hands the shell a `search`, so a variant draws its search entry. */
  search?: true
  /** Renders a `PageBar` carrying real controls. Omitted ⇒ no bar of its own (see `aside`). */
  bar?: BarSpec
  /** A `PageSummary` whose facts wrap (`data-testid="w37-summary"`). */
  w37?: { summary?: true }
  /** Renders a `PageAside` (and, by default, the `PageBar` row 2 it projects into below `sm`). */
  aside?: AsideSpec
  /** Fills the sidebar's pinned FOOTER region, which otherwise does not render at all. */
  sidebar?: SidebarSpec
  /**
   * How many `globalActions` ride the header's trailing cluster.
   *
   * Omitting it renders NO `.global` node at all (`HeaderGlobalActions` returns `null` on an empty
   * list), which is exactly the shape that made the desktop header row look roomier here than on
   * any real page: production spends ~100px there before the page's own actions get a pixel.
   */
  globals?: number
  /** One `custom` global action whose render holds a focusable control: the header clips it to its row. */
  customAction?: true | 'icon'
  /** The shell-mobile scenario's two `mobile: 'more'` global actions: a button and a popover. */
  moreActions?: true
  /** The shell-mobile scenario's one `custom` `mobile: 'more'` global action: a row behind More that holds a focusable control. */
  moreCustomAction?: true
}

declare global {
  interface Window {
    /** Mounts `spec`; resolves after the React commit and two animation frames. */
    basaltMountFixture: (spec: FixtureSpec) => Promise<void>
    /** Paths the fixture anchor swallowed, newest last. Reset on every mount. */
    basaltNavigations: string[]
    /**
     * The aside probe's mount census — `live` is how many instances exist now (a responsive twin
     * reads 2), `total` the page-lifetime ordinal (a remount reads 2 while `live` stays 1). Reset
     * on every mount, so a test may read it while nothing is mounted at all.
     */
    basaltAsideMounts: { total: number; live: number }
  }
}
