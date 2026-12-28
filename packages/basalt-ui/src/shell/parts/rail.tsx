/**
 * The rail: the primary nav at the left edge, one DOM for every width.
 *
 * The `<nav>` is a size container and the collapsed form is a container query on its own width
 * (`@max-[120px]`: the rail is 48 px collapsed, 240 expanded, 0 compact), so the server renders the
 * right thing and nothing flashes. `data-rail` on the root is an override the grid already turns
 * into a width; the rail never reads it. JS reads the collapse only where CSS cannot (tooltips,
 * the popover of a parent row), through `useRailControl()`.
 *
 * It projects the declared nav (`createRailProjector`) and paints the model: the top blocks (above the
 * scroll region), the search row, the sections,
 * the nav-placed blocks in the one scroll region, then a pinned footer of bottom blocks, pinned
 * rows, settings and the account. The blocks, settings and account are their own parts.
 */
import { useState, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import { cn } from '../../core/cn'
import type { Account, SettingsConfig, ShellBrand, RailBlock, WorkspaceSwitcher } from '../contract'
import type { NavRuntime } from '../core/nav-runtime'
import { createRailProjector } from '../core/projector'
import type { RailBlockRow } from '../core/projector'
import type { BadgeMap, CoreNavConfig } from '../core/types'
import { RailAccount } from './account'
import { RailBlockView } from './blocks'
import { Button } from '../../ui/button'
import { Tooltip } from '../../ui/tooltip'
import { useRailControl } from './grid'
import { RailFavorites } from './rail-favorites'
import { RailResizeHandle } from './rail-resize'
import { RailFolding, RailRowView } from './rail-rows'
import { useSectionFolds } from './rail-folds'
import { RailSearch } from './rail-search'
import { RailSectionView } from './rail-section'
import { RailSettings } from './settings'
import { useMessages } from '../../core/messages/use-messages'
import { sidebarToggleName } from './rail-text'
import { common } from '../../core/messages/common'
import { shell } from '../../core/messages/shell'
import { TooltipGroup } from '../../core/rich-tooltip'

export type RailProps = {
  runtime: NavRuntime
  brand: ShellBrand
  badges: BadgeMap | undefined
  blocks: readonly RailBlock[]
  settings: SettingsConfig | undefined
  account: Account | undefined
  search: { onOpen: () => void } | undefined
  /** With a workspace switcher the brand zone's collapse toggle is a face, so the footer holds the expander. */
  workspace?: WorkspaceSwitcher | undefined
  /** The phone's More rail: an item's section column is drawn as its children (see `RailProjectionInput`). */
  columnInline?: boolean
}

/** The collapsed rail's way back open, where the brand zone shows the workspace instead of the toggle. */
function RailExpand(): ReactElement {
  const t = useMessages(shell, common)
  const rail = useRailControl()
  return (
    <div data-slot="shell-rail-expand" className="hidden justify-center @max-[120px]:flex">
      <Tooltip label={sidebarToggleName(t, true)} side="right">
        <Button
          variant="ghost"
          shape="icon"
          aria-label={sidebarToggleName(t, true)}
          aria-expanded={false}
          onClick={rail.toggle}
        >
          <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
            <rect
              x="2"
              y="3"
              width="12"
              height="10"
              rx="2"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path d="M6 3v10" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </Button>
      </Tooltip>
    </div>
  )
}

/** The first bottom progress block that asks for the ring: the settings row wears it collapsed. */
function ringOf(rows: readonly RailBlockRow[]): { value: number; label: string } | undefined {
  for (const row of rows) {
    const { block } = row
    if (block.kind === 'progress' && row.rail === 'ring') {
      return { value: block.value, label: block.label }
    }
  }
  return undefined
}

export function Rail({
  runtime,
  badges,
  blocks,
  settings,
  account,
  search,
  workspace,
  columnInline,
}: RailProps): ReactElement {
  const t = useMessages(shell, common)
  const { collapsed } = useRailControl()
  const state = useSyncExternalStore(runtime.subscribe, runtime.getState, runtime.getState)
  const nav: CoreNavConfig = runtime.nav
  const folds = useSectionFolds(
    nav.sections.filter((section) => section.collapsible === true).map((section) => section.id),
  )
  const [project] = useState(createRailProjector)
  const model = project({
    nav,
    state,
    ...(badges !== undefined && { badges: badges as BadgeMap }),
    blocks,
    folds,
    ...(columnInline === true && { columnInline: true }),
  })
  const ring = ringOf(model.blocks.bottom)
  const hasFooter =
    model.blocks.bottom.length > 0 ||
    model.pinned.length > 0 ||
    settings !== undefined ||
    account !== undefined ||
    workspace !== undefined

  return (
    // Items fold in the desktop rail alone: a phone's More rail draws every child.
    <TooltipGroup on={collapsed}>
      <RailFolding.Provider value={columnInline !== true}>
        <nav
          data-slot="shell-rail"
          aria-label={t('common.primary')}
          className="@container relative flex h-full min-h-0 flex-col"
        >
          {model.blocks.top.length > 0 && (
            // Outside the scroll region, so a long list of sections never moves it.
            <div
              data-slot="shell-rail-top"
              className={cn(
                'flex shrink-0 flex-col gap-px px-1.5 pb-2',
                model.blocks.top.every((row) => row.rail === 'hidden') && '@max-[120px]:hidden',
              )}
            >
              {model.blocks.top.map((row) => (
                <RailBlockView key={row.id} row={row} />
              ))}
            </div>
          )}
          <div
            data-slot="shell-rail-viewport"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 touch-tablet:@max-[120px]:px-0.5 pb-3 [mask-image:linear-gradient(to_bottom,black_calc(100%-12px),transparent)]"
          >
            {search !== undefined && <RailSearch onOpen={search.onOpen} />}
            <RailFavorites />
            {model.sections.map((section, index) => (
              <RailSectionView key={section.id} section={section} first={index === 0} />
            ))}
            {model.blocks.nav.map((row) => (
              <RailBlockView key={row.id} row={row} />
            ))}
          </div>
          {hasFooter && (
            <div
              data-slot="shell-rail-footer"
              className="flex flex-col gap-px px-1.5 touch-tablet:@max-[120px]:px-0.5 pt-3 pb-2.5"
            >
              {model.blocks.bottom.map((row) => (
                <RailBlockView key={row.id} row={row} />
              ))}
              {model.pinned.length > 0 && (
                <ul className="flex flex-col gap-px">
                  {model.pinned.map((row) => (
                    <li key={row.id}>
                      <RailRowView row={row} />
                    </li>
                  ))}
                </ul>
              )}
              <RailSettings settings={settings} ring={ring} />
              <RailAccount account={account} />
              {workspace !== undefined && <RailExpand />}
            </div>
          )}
          <RailResizeHandle />
        </nav>
      </RailFolding.Provider>
    </TooltipGroup>
  )
}
