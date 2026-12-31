/**
 * The read shapes of the shell core. TYPE-ONLY: never add a value export here.
 *
 * Structural on purpose. The core reads a nav declaration through these shapes and imports nothing
 * from `src/router`: the `defineNav` result read at the provider's locale (`navAt`, a `ReadNavConfig`) satisfies them, which
 * `types.type-guard.test.ts` pins. A row the core
 * projects always holds the ORIGINAL item object in `item`, never a copy, because anchor identity
 * keys on that object (concept section 4, invariant 25): a copied item remounts its link.
 */
import type { IconComponent } from '../../core/ports'
/** The state tones a badge takes: `good` is at work, `new` waits for the reader. */
export type DotTone = 'good' | 'new' | 'warn' | 'bad'

type Words = string | ((locale: string) => string)

/**
 * A count (optionally attention-tinted, optionally with words), a live count, words or a dot. Wider than the badge an app passes: a rollup's dot
 * carries the attention of the rows it sums, and a rollup carries the worst tone of the dots under it.
 * `count: 0` is not lit and renders nothing.
 */
export type NavBadge =
  | { count: number; text?: Words; attention?: boolean; tone?: DotTone; label?: never }
  | { live: number; label?: Words; attention?: boolean; tone?: DotTone }
  | { text: Words; tone: DotTone; attention?: boolean; label?: never }
  | { dot: true; attention?: boolean; tone?: DotTone; label?: Words }

/** The badges an `AppShell` receives, keyed by nav item id. */
export type BadgeMap = Readonly<Partial<Record<string, NavBadge>>>

/** One nav destination as the core reads it. */
export type CoreNavItem = {
  id: string
  label: string
  /** The phone bar's name for an item slot and the collapsed rail's glyph letters; falls back to `label`. */
  short?: string
  /** One line on what the destination holds: the rail and the top layout draw it on hover and focus. */
  description?: string
  icon?: IconComponent
  disabled?: boolean
  /** The item's own chord, printed in its row's tip. */
  chord?: string
  collapsible?: boolean
  defaultCollapsed?: boolean
  /** `'slot'` names it as a bar slot; `false` takes it off the bar and its tray, its children stay. */
  mobile?: false | 'slot'
  /** The `linkOptions` a `defineNav` item carries; the core never reads it, the anchor parts do. */
  link?: { to: string; search?: unknown; params?: unknown }
  children?: ReadonlyArray<CoreNavItem>
  /** The item's section column: drawn beside the rail, and its rows' children on the phone. */
  sections?: ReadonlyArray<CoreNavColumnSection>
}

/** One titled group of a section column. */
export type CoreNavColumnSection = { id: string; label: string; items: ReadonlyArray<CoreNavItem> }

/** Per-section phone behaviour: `false` hides the whole subtree, a pair names its bar slot. */
export type CoreSectionMobile = false | { label?: string; icon?: IconComponent }

export type CoreNavSection = {
  /** The fold key of the section. */
  id: string
  label: string
  icon?: IconComponent
  collapsible?: boolean
  defaultCollapsed?: boolean
  mobile?: CoreSectionMobile
  items: ReadonlyArray<CoreNavItem>
}

export type CoreNavConfig = {
  sections: ReadonlyArray<CoreNavSection>
  /** Rail bottom. On the phone they project after the sections, under no group heading. */
  pinned?: ReadonlyArray<CoreNavItem>
}
