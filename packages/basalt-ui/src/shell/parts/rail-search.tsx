/**
 * The rail's search row: a magnifier, "Search" and the shortcut, opening the app's own search.
 * Same slot geometry as a nav row, but it is a button and carries no `shell-rail-row` slot: it is
 * not a destination. Collapsed it is the icon alone, named by a tooltip.
 */
import type { ReactElement } from 'react'
import { useRailControl } from './grid'
import { Kbd } from '../../ui/kbd'
import { Tooltip } from '../../ui/tooltip'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'
import { useRailRow } from './rail-rows'

export function RailSearch({ onOpen }: { onOpen: () => void }): ReactElement {
  const t = useMessages(common)
  const { collapsed, popupSide = 'right' } = useRailControl()
  const rowClass = useRailRow(
    'flex h-8 touch-tablet:h-11 touch-tablet:@max-[120px]:w-11 w-full min-w-0 items-center gap-2.5 rounded-ctrl px-2.5 @max-[120px]:mx-auto @max-[120px]:w-8 @max-[120px]:justify-center @max-[120px]:px-0 text-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-ring',
  )
  return (
    // In the rail the row sits 6 px under the brand; in the header it centres on the row.
    <div className={popupSide === 'right' ? 'mt-1.5' : undefined}>
      <Tooltip label={t('common.search')} side={popupSide} disabled={!collapsed}>
        <button type="button" data-slot="shell-rail-search" onClick={onOpen} className={rowClass}>
          <span
            data-slot="shell-rail-row-icon"
            className="relative flex size-4 shrink-0 items-center justify-center"
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              aria-hidden="true"
              className="size-4"
            >
              <circle cx="7" cy="7" r="4.5" />
              <path d="m10.5 10.5 3 3" />
            </svg>
          </span>
          <span className="min-w-0 flex-1 truncate text-start @max-[120px]:sr-only">
            {t('common.search')}
          </span>
          <span aria-hidden="true" className="flex shrink-0 gap-0.5 @max-[120px]:hidden">
            <Kbd>Mod</Kbd>
            <Kbd>K</Kbd>
          </span>
        </button>
      </Tooltip>
    </div>
  )
}
