/**
 * The rail-block law: every default a block leaves unstated, and the persisted fold-key grammar.
 *
 * Pure for the same reason the projector is: the rail decides where a block renders and what the
 * collapsed rail keeps. A default re-derived per call site is how two renderers drift apart.
 *
 * Blocks are declared data, never a `ReactNode` slot (law C13): `RailBlock` of
 * `src/shell/contract.ts`.
 */
import type { RailBlock } from '../contract'

/** Envelope version for a persisted fold flag. Bump only if the value stops being a boolean. */
export const FOLD_VERSION = 1

/**
 * `'top'` stands above the scroll region (custom blocks only), `'nav'` renders after the sections in
 * it, `'bottom'` pins above the footer, where a progress block always is.
 */
export function blockPlacement(block: RailBlock): 'top' | 'nav' | 'bottom' {
  if (block.kind === 'progress') return 'bottom'
  return block.placement ?? 'nav'
}

/**
 * The collapsed-rail form: a progress block is a ring; a list always an icon; a custom block an icon
 * only when it is named by `collapsed`.
 */
export function blockRail(block: RailBlock): 'ring' | 'icon' | 'hidden' {
  if (block.kind === 'progress') return 'ring'
  if (block.kind === 'list') return 'icon'
  return block.collapsed === undefined ? 'hidden' : 'icon'
}

/**
 * Unnamespaced fold keys; the persisted-state layer prefixes `basalt:`, so the stored keys are
 * `basalt:sidebar-block:<id>` and `basalt:sidebar-section:<section id>`, plus `basalt:sidebar-item:<item id>`.
 */
export function blockFoldKey(blockId: string): string {
  return `sidebar-block:${blockId}`
}

export function sectionFoldKey(sectionId: string): string {
  return `sidebar-section:${sectionId}`
}

export function itemFoldKey(itemId: string): string {
  return `sidebar-item:${itemId}`
}
