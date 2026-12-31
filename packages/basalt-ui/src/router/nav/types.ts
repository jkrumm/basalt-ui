/**
 * Authoring and inference types of the nav declaration. TYPE-ONLY: never add a value export here.
 *
 * `link` is TanStack link options (`to` / `search` / `params`), checked per item by
 * `ValidateLinkOptions` against the registered tree, so a plain object and `linkOptions(...)` are
 * held alike; nav metadata rides OUTSIDE the validated object in a sibling `link:` key.
 *
 * Why not flat (`{ id, label, to, search }`) via a carrier over `ValidateLinkOptions`:
 * `Constrain<T, C> = (T extends C ? T : never) | C` is an ASSIGNABILITY check, and assignability
 * does not do excess-property checking, so `{ id, label, to: '/charts', color: 'red' }` compiles
 * silently. Compile-verified. A config whose selling point is "typos are compile errors" cannot
 * have a hole exactly where metadata typos live.
 */
import type { RegisteredRouter, ValidateLinkOptions } from '@tanstack/react-router'
import type { LazyLabel } from '../../core/label'
import type { IconComponent } from '../../core/ports'

// ── route static data ────────────────────────────────────────────────────────────────────────────

declare module '@tanstack/react-router' {
  /**
   * The one key the shell reads from a route's `staticData`. Declared here, so a typo
   * (`staticData: { titel }`) is an excess-property error and an app adds its own keys by
   * augmenting this same interface.
   */
  interface StaticDataRouteOption {
    /**
     * The route's name: its breadcrumb ancestor, and the document title when no nav item or `PageBar`
     * names the page. A function of the locale is read with the provider's locale.
     */
    title?: LazyLabel
  }
}

// ── authoring shapes ─────────────────────────────────────────────────────────────────────────────

/**
 * A section's phone bar slot, drawn unless the nav marks items `mobile: 'slot'`. `mobile: false` on
 * the section takes it and its items off the bar; the rail behind More still draws it.
 */
export type NavSectionMobile = {
  /** Slot label override; falls back to the section `label`. */
  label?: LazyLabel
  /** Slot icon override; falls back to the section `icon`. */
  icon?: IconComponent
  /** Removed with the tab bar. Typed so it stays an error beside a `label` or an `icon`. */
  tab?: never
}

export type NavItemMeta = {
  id: string
  /** The item's name: a string, or a function of the locale the shell calls with the provider's locale. */
  label: LazyLabel
  /** The short name: the phone bar writes it under an item's slot, and the collapsed rail takes its glyph letters from it. Falls back to `label`. */
  short?: LazyLabel
  /**
   * One line on what the destination holds; shown on hover and focus in the rail and the top layout.
   * A hint, never the only place a fact lives: a phone has no hover.
   */
  description?: LazyLabel
  icon?: IconComponent
  disabled?: boolean
  /**
   * A chord of the item's own (`Mod+2`, `g s`), bound in place of the `Mod+1`..`Mod+9` its position
   * gives, and printed by the palette, the shortcut list and the rail and top row's tooltip. It stays
   * the item's while the item is hidden or disabled: it does nothing then, and no position takes it.
   */
  chord?: string
  /**
   * An item with `children` folds in the expanded rail, like a section: a chevron beside its link,
   * the fold persisted per `id`. It opens by itself when one of its children becomes active, and
   * following its own link opens it too. While the page is inside it, the item is drawn on the path
   * (foreground ink, medium weight, no fill); folded, it takes the active fill itself, since the
   * active row is hidden. The collapsed rail's popover, the phone and the top layout list the
   * children as before.
   */
  collapsible?: boolean
  /** A `collapsible` item starts folded until the reader unfolds it. */
  defaultCollapsed?: boolean
  /**
   * The item on a phone. `'slot'` makes it a bar slot: once any item is marked, the marked items are
   * the slots (declared order, at most four; see `AppShell mobileBar`) and sections are not. `false` takes the item off the bar
   * and its tray (its children stay). The rail, behind More on a phone, draws it either way.
   */
  mobile?: false | 'slot'
  /** Active on an exact path match only. Default: prefix. `'/'` is always exact. */
  exact?: boolean
  /** Replaces path matching for this item. */
  activeWhen?: (ctx: { pathname: string }) => boolean
}

export type NavSectionMeta = {
  id: string
  label: LazyLabel
  icon?: IconComponent
  collapsible?: boolean
  defaultCollapsed?: boolean
  mobile?: false | NavSectionMobile
}

/** Widened read shapes. The framework reads through these; a consumer never writes them. */
export type AnyNavLink = { to: string; search?: unknown; params?: unknown }
export type AnyNavItem = NavItemMeta & {
  link: AnyNavLink
  children?: ReadonlyArray<AnyNavItem>
  /**
   * The item's section column: while it or one of these items is active, the shell draws them as a
   * second nav column beside the rail. Its items are the item's descendants everywhere else (the
   * active item, the crumbs, the palette, the phone). An item takes `children` or `sections`.
   */
  sections?: ReadonlyArray<AnyNavColumnSection>
}
/**
 * One titled group of a section column. An empty `label` draws no heading, and so does the label of a
 * column's only group when it repeats the item's.
 */
export type AnyNavColumnSection = { id: string; label: LazyLabel; items: ReadonlyArray<AnyNavItem> }
export type AnyNavSection = NavSectionMeta & { items: ReadonlyArray<AnyNavItem> }
export type AnyNavConfig = {
  sections: ReadonlyArray<AnyNavSection>
  pinned?: ReadonlyArray<AnyNavItem>
}

/**
 * A nav with every label read at one locale (`navAt`): what the shell, the resolver and the palette
 * read. Plain-string items are the declared objects themselves.
 */
export type ReadNavItem = Omit<
  AnyNavItem,
  'label' | 'short' | 'description' | 'children' | 'sections'
> & {
  label: string
  short?: string
  description?: string
  children?: ReadonlyArray<ReadNavItem>
  sections?: ReadonlyArray<ReadNavColumnSection>
}
export type ReadNavColumnSection = { id: string; label: string; items: ReadonlyArray<ReadNavItem> }
export type ReadNavSection = Omit<NavSectionMeta, 'label' | 'mobile'> & {
  label: string
  mobile?: false | (Omit<NavSectionMobile, 'label'> & { label?: string })
  items: ReadonlyArray<ReadNavItem>
}
export type ReadNavConfig = {
  sections: ReadonlyArray<ReadNavSection>
  pinned?: ReadonlyArray<ReadNavItem>
}

/**
 * The brand only `defineNav` sets. Type-only (`declare`, never a runtime key): a hand-written
 * object of the same shape lacks it, so `AppShell nav` refuses it with
 * "Property '[builtByDefineNav]' is missing", which names the fix.
 */
declare const builtByDefineNav: unique symbol

/** Any `defineNav` result: what `AppShell nav` accepts. A hand-written nav object is not one. */
export type DefinedNav = AnyNavConfig & { readonly [builtByDefineNav]: true }

// ── badges ───────────────────────────────────────────────────────────────────────────────────────

/**
 * One badge per row, one of these forms. A count (optionally attention-tinted). `count` with `text`: the
 * number in the accent ink, then the words (`2 23 min`). `live`: a green lamp and a number (agents at
 * work); its `label` is said after the number, never drawn. `text` alone: words in the accent ink
 * (`new`) or red (`bad`). Or a dot, never with a count. A dot's `label` is
 * what it means, said after the row's name ("Settings, connection lost"); never drawn. Without one
 * the phone bar says "new". On the phone bar, where every count is filled, an attention count takes
 * the warn color. A dot's `tone` colors it for a state (`warn` or `bad`); give it a
 * `label` too, so the state is not told by color alone.
 */
export type NavBadge =
  | {
      count: number
      attention?: boolean
      text?: never
      live?: never
      dot?: never
      label?: never
      tone?: never
    }
  | {
      count: number
      text: LazyLabel
      attention?: never
      live?: never
      dot?: never
      label?: never
      tone?: never
    }
  | {
      live: number
      label?: LazyLabel
      count?: never
      text?: never
      attention?: never
      dot?: never
      tone?: never
    }
  | {
      text: LazyLabel
      tone: 'new' | 'bad'
      count?: never
      live?: never
      attention?: never
      dot?: never
      label?: never
    }
  | {
      dot: true
      count?: never
      live?: never
      text?: never
      attention?: never
      label?: LazyLabel
      tone?: 'warn' | 'bad'
    }

/** Keys are typed from the declared nav; a typo is a compile error. */
export type NavBadges<N> = Partial<Record<NavItemId<N>, NavBadge>>

// ── inference machinery ──────────────────────────────────────────────────────────────────────────

/** Exact-object check: any key outside `Shape` is typed `never`, which surfaces as an error. */
export type Exact<T, Shape> = T & { readonly [K in Exclude<keyof T, keyof Shape>]: never }

/**
 * `Exact` for ONE item, recursing into `children`, with its `link` run through
 * `ValidateLinkOptions`: without that the `AnyNavLink` constraint (`to: string`) is all a plain
 * link object meets, and `{ to: '/nope' }`, a missing param or a wrong search compile.
 *
 * The recursion is the whole point: `AnyNavItem['children']` is a plain
 * `ReadonlyArray<AnyNavItem>` constraint, and a constraint is an assignability check, so a
 * top-level-only `Exact` leaves the metadata-typo hole open one level down. Reapplying `Exact` per
 * child, at every depth, makes "every typo is a compile error" hold below the top row too.
 *
 * The `[K in Extract<keyof T, 'children'>]` form rather than a `children?:` property keeps this
 * inference-safe: it evaluates to `{}` for an item without children (no phantom key, nothing
 * becomes required), and the intersection with `Exact<T, AnyNavItem>` keeps `T` in a naked
 * inference position so the caller's literal types still flow out of `defineNav`'s `const` generics.
 */
export type ExactNavItem<T> = Exact<T, AnyNavItem> &
  (T extends { link: infer L }
    ? { readonly link: ValidateLinkOptions<RegisteredRouter, L> }
    : unknown) & {
    readonly [K in Extract<keyof T, 'children'>]: T[K] extends ReadonlyArray<AnyNavItem>
      ? NavItemsInput<T[K]>
      : T[K]
  } & {
    readonly [K in Extract<keyof T, 'sections'>]: T[K] extends ReadonlyArray<AnyNavColumnSection>
      ? NavColumnSectionsInput<T[K]>
      : T[K]
  } & (T extends { children: unknown; sections: unknown }
    ? { readonly sections: 'basalt: a nav item takes children or sections, not both' }
    : unknown)

/** A column item is a nav item that opens no column of its own. */
type ExactColumnItem<T> = ExactNavItem<T> &
  (T extends { sections: unknown }
    ? { readonly sections: 'basalt: a section column item takes no sections' }
    : unknown)

/** `Exact` for one column group, and for every item in it. */
export type ExactNavColumnSection<T> = Exact<T, AnyNavColumnSection> & {
  readonly [K in Extract<keyof T, 'items'>]: T[K] extends ReadonlyArray<AnyNavItem>
    ? ColumnItemsInput<T[K]>
    : T[K]
}

/** Per-element `ExactColumnItem` over a tuple, so an error lands at the item that owns it. */
type ColumnItemsInput<T extends ReadonlyArray<AnyNavItem>> = {
  readonly [K in keyof T]: ExactColumnItem<T[K]>
}

export type NavColumnSectionsInput<T extends ReadonlyArray<AnyNavColumnSection>> = {
  readonly [K in keyof T]: ExactNavColumnSection<T[K]>
}

/** Per-element `Exact` over a tuple of items, so an unknown key errors at the item that owns it. */
export type NavItemsInput<T extends ReadonlyArray<AnyNavItem>> = {
  readonly [K in keyof T]: ExactNavItem<T[K]>
}

/** `ExactNavItem` one level up: a section is exact, and so is every item inside it. */
export type ExactNavSection<T> = Exact<T, AnyNavSection> & {
  readonly [K in Extract<keyof T, 'items'>]: T[K] extends ReadonlyArray<AnyNavItem>
    ? NavItemsInput<T[K]>
    : T[K]
}

export type NavSectionsInput<T extends ReadonlyArray<AnyNavSection>> = {
  readonly [K in keyof T]: ExactNavSection<T[K]>
}

type SectionItemsOf<N> = N extends { sections: ReadonlyArray<{ items: ReadonlyArray<infer I> }> }
  ? I
  : never
type PinnedItemsOf<N> = N extends { pinned?: ReadonlyArray<infer I> } ? I : never

/** One item plus every descendant, at arbitrary depth, its section column's items included. */
type WithDescendants<I> =
  | I
  | (I extends { children: ReadonlyArray<infer C> } ? WithDescendants<C> : never)
  | (I extends { sections: ReadonlyArray<{ items: ReadonlyArray<infer C> }> }
      ? WithDescendants<C>
      : never)

type AllItemsOf<N> = WithDescendants<SectionItemsOf<N> | PinnedItemsOf<N>>

/**
 * id → link options, as a mapped type with key remapping. Do NOT replace this with
 * `Extract<AllItemsOf<N>, { id: K }>['link']`: that form was compile-tested and returns the WHOLE
 * union, silently losing per-id precision.
 */
export type NavIndex<N> = {
  [I in AllItemsOf<N> as I extends { id: infer K extends string } ? K : never]: I extends {
    link: infer L
  }
    ? L
    : never
}

/**
 * The literal union of every addressable item id in a definition: sections' items, pinned items,
 * children and grandchildren at ARBITRARY depth. If this ever resolves to plain `string`, the nav
 * API validates nothing while reporting zero errors; `nav.type-guard.test.ts` goes red (TS2578)
 * the moment the union widens.
 */
export type NavItemId<N> = Extract<keyof NavIndex<N>, string>
export type NavSectionId<N> = N extends { sections: ReadonlyArray<{ id: infer I }> } ? I : never

/** The ids of the items that open a section column: the keys of `AppShell columnFooter`. */
export type NavColumnId<N> =
  AllItemsOf<N> extends infer I
    ? I extends { id: infer K extends string; sections: ReadonlyArray<unknown> }
      ? K
      : never
    : never

/**
 * The resolved definition `defineNav` returns, branded as a `DefinedNav`. Call `defineNav` at module
 * scope: anchor identity keys on the item objects, so a definition built inside a component remounts
 * the links per render.
 */
export type NavConfig<
  S extends ReadonlyArray<AnyNavSection>,
  P extends ReadonlyArray<AnyNavItem>,
> = {
  sections: S
} & ([P] extends [readonly []] ? unknown : { pinned: P }) & {
    readonly [builtByDefineNav]: true
  }

/** What `defineNav` accepts: the same shape with `Exact` applied at every section and item. */
export type NavConfigInput<
  S extends ReadonlyArray<AnyNavSection>,
  P extends ReadonlyArray<AnyNavItem>,
> = {
  sections: NavSectionsInput<S>
  pinned?: NavItemsInput<P>
}

/**
 * Without the `Register` augmentation `RegisteredRouter['routeTree']` is `any`, every `to` widens
 * to `string` and the definition validates nothing, so the parameter becomes an unsatisfiable
 * string literal whose text is the fix. Parametric over the tree so the un-registered state is
 * testable inside a program that registers a router.
 */
export type RegisteredOr<T, Tree = RegisteredRouter['routeTree']> = 0 extends 1 & Tree
  ? 'basalt: declare Register { router }'
  : T
