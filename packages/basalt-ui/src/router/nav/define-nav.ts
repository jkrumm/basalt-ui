/**
 * `defineNav`: the one typed navigation declaration. PURE: it returns the config it was given,
 * writes no module global, registers nothing with Spotlight and imports no provider or slot.
 * Registration with a router is `registerNav` (registry.ts), done by the shell.
 */
import type { AnyNavItem, AnyNavSection, NavConfig, NavConfigInput, RegisteredOr } from './types'

/**
 * Declares the whole navigation (sections and pinned items) as one typed, pure config.
 * Every item's `link` is checked against the registered route tree, whether it is written as
 * `linkOptions({ ... })` or a plain object: an unknown `to`, a missing param or a search value the
 * route does not accept is a compile error at the item.
 * The phone bar holds at most four slots plus More. By default each section is a slot, in declared
 * order, and a nav of one section makes its items the slots. Mark items `mobile: 'slot'` to name the
 * slots yourself while the rail keeps its section headings: the marked items are then the slots, in
 * declared order (sections, then pinned), and every unmarked destination is behind More. A fifth
 * marked item is behind More too, and an item in a `mobile: false` section is never a slot.
 * `AppShell mobileBar` changes the count: an `action` takes one place, and `more: false` gives five.
 * A bar slot is narrow (about 70 px with five). An item slot writes the item's `short` when it has one,
 * else its `label`, which truncates; a section slot writes `mobile.label`, else the section's `label`.
 * The collapsed rail takes its glyph letters from `short` too, so write a word there, not a code.
 * An item's `description` is one line on what the destination holds: the rail and the top layout
 * show it on hover and focus, the phone shows none, so it is never the only place a fact lives.
 * An item with `children` and `collapsible: true` folds in the expanded rail (a chevron, stored per
 * `id`, `defaultCollapsed` to start folded). A parent of the active item is drawn on the path:
 * foreground ink and medium weight with no fill, so one row keeps the active fill and
 * `aria-current`. A folded item that holds the active child takes the fill itself.
 * The first nine top-level items take `Mod+1`..`Mod+9` by position, so the keys move when an item
 * before them comes and goes. An item whose key must stay declares its own `chord`; `AppShell` throws
 * on one that is a shell key or that two items share. A `defineCommands` command on the same chord wins over the item.
 * Items a reader's role lacks are not declared away: `AppShell` takes their ids as `hidden`.
 *
 * @useWhen an app declares its rail, phone section bar, breadcrumb and palette destinations once, at module scope
 * @neverWhen the destinations are one-off links with no shared nav (use a plain Link)
 * @instead navTarget
 *
 * @example
 * ```ts
 * // src/lib/nav.tsx, module scope: anchor identity keys on these objects
 * export const NAV = defineNav({
 *   sections: [
 *     {
 *       id: 'training',
 *       label: 'Training',
 *       items: [
 *         { id: 'overview', label: 'Overview', icon: Gauge, link: linkOptions({ to: '/' }) }, // '/' is always exact
 *         {
 *           id: 'finance', label: 'Finance', short: 'Money', icon: Wallet, exact: true,
 *           link: linkOptions({ to: '/finance' }),
 *           children: [
 *             { id: 'month', label: 'Month', link: linkOptions({ to: '/finance/$month', params: { month: 'latest' } }) },
 *           ],
 *         },
 *         {
 *           id: 'jobs', label: 'Jobs', icon: Play, link: linkOptions({ to: '/jobs' }),
 *           activeWhen: ({ pathname }) => pathname.startsWith('/runs'),
 *         },
 *       ],
 *     },
 *   ],
 *   pinned: [{ id: 'settings', label: 'Settings', icon: Cog, link: linkOptions({ to: '/settings' }) }], // rail bottom
 * })
 * ```
 */
export function defineNav<
  const S extends ReadonlyArray<AnyNavSection>,
  const P extends ReadonlyArray<AnyNavItem> = [],
>(config: RegisteredOr<NavConfigInput<S, P>>): NavConfig<S, P> {
  // The one cast: it adds the type-only brand that marks a checked declaration.
  return config as unknown as NavConfig<S, P>
}
