/**
 * Header priority tiers (concept section 1 row "Header"; spike S6 in
 * `docs/v3/spikes/shell-frame.md`). The header part writes the thresholds as CSS container tiers on
 * the header; this module reads an item's declared `priority` for the part and the kebab.
 *
 * `priority` 1 never yields, 2 yields below 860 px of header content width, 3 below 1040. The
 * header content width is the header row's own width minus its 12 px inline padding: the row is
 * the frame's top row beside the brand zone, so it is the window less the rail, and a collapsed
 * rail gives the row room. The numbers are spike S6's 1100 and 1280 of window less the
 * expanded rail's 240, so the room each tier was measured with is the room it still gets. Under
 * `native-overlay` the header is the window's title bar and its row holds the brand zone too, so
 * there each threshold is 240 px more of row, the spike's own numbers. A yielded item is listed in
 * the ONE kebab, in declaration order, so nothing is ever lost.
 *
 * Measured by S6 with shutterflow's cluster at 1024, 1200 and 1440, rail expanded and collapsed:
 * no wrap, nothing lost. The 161 px breadcrumb at window 1300 is the number to watch when a
 * consumer adds an item.
 */
export type HeaderPriority = 1 | 2 | 3

/** An item's declared `priority` as a tier: missing is 1, out of range clamps to 1 or 3. */
export function headerPriority(priority: number | undefined): HeaderPriority {
  if (priority === undefined || !Number.isFinite(priority) || priority <= 1) return 1
  if (priority >= 3) return 3
  return Math.round(priority) as HeaderPriority
}
