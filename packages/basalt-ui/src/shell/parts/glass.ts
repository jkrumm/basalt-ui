/**
 * The classes of `material="glass"`, in one list: two translucent paints, both blurring what is
 * behind them and both opaque again for a reader who asks for reduced transparency.
 */

/**
 * The frame: one tint behind the rail, the header, the column and the section bar. It sits on the
 * root, and the parts over it paint nothing of their own, so no tint stacks on a second one.
 */
export const GLASS_FRAME =
  'bg-card/70 backdrop-blur-xl backdrop-saturate-150 md:bg-background/70 [@media(prefers-reduced-transparency:reduce)]:bg-card [@media(prefers-reduced-transparency:reduce)]:backdrop-filter-none [@media(prefers-reduced-transparency:reduce)]:md:bg-background'

/** The phone's section tray, which floats over the page. */
export const GLASS_TRAY =
  'bg-popover/70 backdrop-blur-xl backdrop-saturate-150 [@media(prefers-reduced-transparency:reduce)]:bg-popover [@media(prefers-reduced-transparency:reduce)]:backdrop-filter-none'
