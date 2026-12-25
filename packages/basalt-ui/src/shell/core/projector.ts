/**
 * The projector: rail, section bar and header are projections of ONE declaration (concept section 1,
 * decision 5). This module owns the rail rows, the section fold keyed by section `id`, the block
 * rows and the badge rollups; the phone rows come from `phone-groups.ts`, the header tiers from
 * `header-tiers.ts`. Headless: no React, no DOM, no class strings. The parts paint the result.
 *
 * Every row holds the declared item object in `item`, so a part keys anchor identity on it
 * (invariant 25) and a re-projection never remounts a link.
 */
import { badgeTone, devAssertOnce, litAttentionIds, rollupBadges } from './badges'
import type { BadgeTone } from './badges'
import {
  blockFoldKey,
  blockPlacement,
  blockRail,
  blockVisibleCount,
  sectionFoldKey,
} from './block-model'
import type { CoreBlock } from './block-model'
import type { PhoneProjectionInput } from './phone-groups'
import type { NavState } from './nav-runtime'
import type { IconComponent } from '../../core/ports'
import type { BadgeMap, CoreNavItem, CoreNavSection, NavBadge } from './types'

/** One rail row. `badge` is the row's own; `rollup` adds its descendants, for a folded parent. */
export type RailRow = {
  readonly id: string
  readonly item: CoreNavItem
  readonly label: string
  readonly icon: IconComponent | undefined
  /** 0 for a section's top-level item. */
  readonly depth: number
  /** The one active item: the only row with `aria-current`. */
  readonly active: boolean
  /** On the path above the active item; never `aria-current`. */
  readonly ancestor: boolean
  readonly disabled: boolean
  readonly badge: NavBadge | null
  readonly rollup: NavBadge | null
  /** `warn` when the rollup carries attention: the one attention color. */
  readonly tone: BadgeTone
  readonly children: readonly RailRow[]
}

export type RailSection = {
  readonly id: string
  readonly label: string
  readonly icon: IconComponent | undefined
  readonly collapsible: boolean
  /** The persisted fold, seeded by `defaultCollapsed`; always false when not collapsible. */
  readonly folded: boolean
  /** Unnamespaced persisted key, `sidebar-section:<id>`. */
  readonly foldKey: string
  /** The section header's badge while folded, and the collapsed rail's section dot. */
  readonly rollup: NavBadge | null
  readonly tone: BadgeTone
  /** Whether the active item is inside; a folded section still says so on its header. */
  readonly containsActive: boolean
  readonly rows: readonly RailRow[]
}

export type RailBlockRow<B extends CoreBlock = CoreBlock> = {
  readonly id: string
  readonly block: B
  readonly placement: 'top' | 'nav' | 'bottom'
  /** The collapsed-rail form. */
  readonly rail: 'dot' | 'ring' | 'icon' | 'hidden'
  /** Unnamespaced persisted key, `sidebar-block:<id>`. */
  readonly foldKey: string
  /** A list's rows before "Show more"; `undefined` for other kinds. */
  readonly visibleCount: number | undefined
}

export type RailModel = {
  readonly sections: readonly RailSection[]
  /** Rail bottom. */
  readonly pinned: readonly RailRow[]
  readonly blocks: {
    readonly top: readonly RailBlockRow[]
    readonly nav: readonly RailBlockRow[]
    readonly bottom: readonly RailBlockRow[]
  }
}

export type RailProjectionInput = PhoneProjectionInput & {
  blocks?: readonly CoreBlock[]
  /**
   * Draw an item's section column as its children, after its own. The phone's More rail sets it: the
   * phone has no second column, so a column item behind More is reachable only as a child row there.
   */
  columnInline?: boolean
  /** Persisted section folds keyed by section `id`. A missing id falls back to `defaultCollapsed`. */
  folds?: Readonly<Partial<Record<string, boolean>>>
}

export type RowContext = { state: NavState; badges: BadgeMap | undefined; columnInline?: boolean }

export function toRailRow(item: CoreNavItem, depth: number, ctx: RowContext): RailRow {
  const own = (item.children ?? []).map((child) => toRailRow(child, depth + 1, ctx))
  const badge = ctx.badges?.[item.id] ?? null
  const column = (item.sections ?? []).flatMap((group) =>
    group.items.map((child) => toRailRow(child, depth + 1, ctx)),
  )
  // The desktop rail draws no column (its own part does), so those rows only carry their badges up.
  const children = ctx.columnInline === true ? [...own, ...column] : own
  const rollup = rollupBadges([badge, ...[...own, ...column].map((child) => child.rollup)])
  return {
    id: item.id,
    item,
    label: item.label,
    icon: item.icon,
    depth,
    active: item.id === ctx.state.activeId,
    ancestor: ctx.state.ancestorIds.has(item.id),
    disabled: item.disabled === true,
    badge,
    rollup,
    tone: badgeTone(rollup),
    children,
  }
}

/** The id of the active row among `rows` and their descendants. */
export function activeRowId(rows: readonly RailRow[]): string | undefined {
  for (const row of rows) {
    const id = row.active ? row.id : activeRowId(row.children)
    if (id !== undefined) return id
  }
  return undefined
}

function toRailSection(
  section: CoreNavSection,
  ctx: RowContext,
  folds: RailProjectionInput['folds'],
): RailSection {
  const rows = section.items.map((item) => toRailRow(item, 0, ctx))
  const rollup = rollupBadges(rows.map((row) => row.rollup))
  const collapsible = section.collapsible === true
  return {
    id: section.id,
    label: section.label,
    icon: section.icon,
    collapsible,
    folded: collapsible && (folds?.[section.id] ?? section.defaultCollapsed === true),
    foldKey: sectionFoldKey(section.id),
    rollup,
    tone: badgeTone(rollup),
    containsActive: activeRowId(rows) !== undefined,
    rows,
  }
}

function toBlockRow<B extends CoreBlock>(block: B): RailBlockRow<B> {
  return {
    id: block.id,
    block,
    placement: blockPlacement(block),
    rail: blockRail(block),
    foldKey: blockFoldKey(block.id),
    visibleCount:
      block.kind === 'list' ? blockVisibleCount(block.items.length, block.max) : undefined,
  }
}

export function projectRail(input: RailProjectionInput): RailModel {
  const ctx: RowContext = {
    state: input.state,
    badges: input.badges,
    ...(input.columnInline === true && { columnInline: true }),
  }
  const blocks = (input.blocks ?? []).map(toBlockRow)
  return {
    sections: input.nav.sections.map((section) => toRailSection(section, ctx, input.folds)),
    pinned: (input.nav.pinned ?? []).map((item) => toRailRow(item, 0, ctx)),
    blocks: {
      top: blocks.filter((row) => row.placement === 'top'),
      nav: blocks.filter((row) => row.placement === 'nav'),
      bottom: blocks.filter((row) => row.placement === 'bottom'),
    },
  }
}

export type ProjectorOptions = {
  /** Called on each projection while two or more attention badges are lit. The default warns once per projector. */
  onAttentionConflict?: (ids: readonly string[]) => void
}

function attentionAssertion(options: ProjectorOptions): (badges: BadgeMap | undefined) => void {
  const onConflict = options.onAttentionConflict ?? devAssertOnce(attentionMessage)
  return (badges) => {
    const lit = litAttentionIds(badges)
    if (lit.length > 1) onConflict(lit)
  }
}

/**
 * The projector a mounted rail or top nav holds: the one dev assertion (two attention badges lit),
 * so a re-render projects again without repeating the warning.
 */
export function createRailProjector(
  options: ProjectorOptions = {},
): (input: RailProjectionInput) => RailModel {
  const assert = attentionAssertion(options)
  return (input) => {
    assert(input.badges)
    return projectRail(input)
  }
}

function attentionMessage(ids: readonly string[]): string {
  return `[basalt] AppShell: ${ids.length} attention badges are lit (${ids.map((id) => `"${id}"`).join(', ')}). Attention marks the one place that needs the user; lit twice it marks none. Keep one attention badge and make the others plain counts.`
}
