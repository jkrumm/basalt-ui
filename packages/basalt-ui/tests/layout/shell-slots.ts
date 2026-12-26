/**
 * The shell's named slots and its frame numbers.
 *
 * A shell layout test names an element by SLOT (`S('shell-header')`), never by a library class or a
 * `data-basalt-*` handle, so a mistyped name is a type error and not a selector that matches nothing.
 */
import { slot } from './harness/slots'

export const SHELL_SLOTS = {
  // The concept's pinned set (docs/v3/concepts/shell-nav-router.md § 3.5).
  'shell-skip': slot('shell-skip'),
  'shell-header': slot('shell-header'),
  'shell-titlebar': slot('shell-titlebar'),
  'shell-lead': slot('shell-lead'),
  'shell-trail': slot('shell-trail'),
  'shell-breadcrumb': slot('shell-breadcrumb'),
  'shell-rail': slot('shell-rail'),
  'shell-rail-footer': slot('shell-rail-footer'),
  'shell-rail-block': slot('shell-rail-block'),
  'shell-main': slot('shell-main'),
  page: slot('page'),
  'page-bar': slot('page-bar'),
  'shell-aside': slot('shell-aside'),
  'shell-phone-bar': slot('shell-phone-bar'),

  // Provisional names not pinned by concept 3.5.
  'shell-kebab': slot('shell-kebab'),
  'shell-center': slot('shell-center'),
  'shell-header-row': slot('shell-header-row'),
  'shell-brand-zone': slot('shell-brand-zone'),
  'shell-rail-toggle': slot('shell-rail-toggle'),
  'shell-rail-viewport': slot('shell-rail-viewport'),
  'shell-rail-row': slot('shell-rail-row'),
  'shell-rail-row-icon': slot('shell-rail-row-icon'),
  'shell-rail-dot': slot('shell-rail-dot'),
  'page-aside': slot('page-aside'),
  'page-aside-header': slot('page-aside-header'),
  'page-aside-fold': slot('page-aside-fold'),
  'page-bar-pills-button': slot('page-bar-pills-button'),
  'select-input': slot('select-input'),
  'page-summary-facts': slot('page-summary-facts'),
  'page-summary-fact': slot('page-summary-fact'),
  'sync-age-compact': slot('sync-age-compact'),
  'sync-age-long': slot('sync-age-long'),
} as const satisfies Record<string, string>

export type ShellSlot = keyof typeof SHELL_SLOTS

/** The selector for `name`. */
export const S = (name: ShellSlot): string => SHELL_SLOTS[name]

/**
 * The frame's numbers (px, concept 3.5, `shell/parts/grid.tsx`): header 48, rail 240 / 48, brand inset
 * 16 (the rail's 6 px padding plus the row's 10 px inset, so the brand mark sits on the nav icon
 * column). Everything else the shell suite pins is read from `SPACE`/`SPACE_STEP` by the test itself.
 */
export const SHELL_GEOMETRY = {
  headerHeight: 48,
  railExpanded: 240,
  railCollapsed: 48,
  brandInsetExpanded: 16,
  // The work surface's panel from md up: a 6 px inset on its end and bottom (its top meets the
  // header strip); its edge is an outset ring in that inset, so it takes no pixel from the rows inside.
  panelInset: 6,
  panelEdge: 0,
}

/** What the panel takes off main's width from md up: the end inset and the two edges. */
export const PANEL_WIDTH_LOSS = SHELL_GEOMETRY.panelInset + 2 * SHELL_GEOMETRY.panelEdge
/** Where the surface's inner end edge sits from the window's end, from md up. */
export const PANEL_END = SHELL_GEOMETRY.panelInset + SHELL_GEOMETRY.panelEdge
