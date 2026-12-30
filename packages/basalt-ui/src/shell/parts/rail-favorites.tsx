/**
 * The rail's Favorites section: the records the reader starred, as rows under a label band. It
 * draws nothing until the list holds an entry. Expanded, the rows reorder (`SortableList`: drag the
 * handle, or focus it and use the arrow keys) and each carries a remove button; collapsed they are
 * plain icon rows with a tooltip, like every other row. The row is a link through the installed
 * `LinkComponent`; the entry's `href` is checked to be an in-app path when it is read.
 */
import { useRouterState } from '@tanstack/react-router'
import type { ReactElement, ReactNode } from 'react'
import { AppLink } from '../../core/link'
import { ObjectMenu } from '../../core/object-menu'
import { useStandardActions } from '../../core/use-standard-actions'
import { elementTarget } from '../../core/standard-actions'
import { cn } from '../../core/cn'
import { FavoritesContext, StarGlyph, useFavoriteGlyph } from '../../page/favorites'
import type { FavoritesApi } from '../../page/favorites'
import type { FavoriteEntry } from '../../page/contract'
import { Button } from '../../ui/button'
import { SortableList } from '../../ui/sortable-list'
import { Tooltip } from '../../ui/tooltip'
import { useContext } from 'react'
import { useRailControl } from './grid'
import { RAIL_ROW, useRailRow } from './rail-rows'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'
import { shell } from '../../core/messages/shell'

const LABEL =
  'flex h-6 w-full items-center gap-1.5 px-2.5 text-micro font-medium tracking-wide text-faint uppercase @max-[120px]:hidden'

function Glyph({ entry }: { entry: FavoriteEntry }): ReactElement {
  const Icon = useFavoriteGlyph(entry.id)
  return (
    <span
      data-slot="shell-rail-row-icon"
      className="relative flex size-4 shrink-0 items-center justify-center"
    >
      {Icon !== undefined ? (
        // oxlint-disable-next-line react/static-components -- the glyph is a component the record passed in, remembered by id: stable across renders
        <Icon className="size-4" aria-hidden />
      ) : (
        <StarGlyph filled={false} />
      )}
    </span>
  )
}

/** A favorite's menu: Open, Open in new tab, Copy link and Unpin. */
function FavoriteMenu({
  api,
  entry,
  children,
}: {
  api: FavoritesApi
  entry: FavoriteEntry
  children: ReactNode
}): ReactElement {
  const standard = useStandardActions()
  return (
    <ObjectMenu
      enabled
      groups={({ host }) => [
        standard({
          ...elementTarget(host.querySelector('a[href]')),
          pin: { pinned: true, toggle: () => api.remove(entry.id) },
        }),
      ]}
    >
      {(menu) => (
        <span className="contents" {...menu}>
          {children}
        </span>
      )}
    </ObjectMenu>
  )
}

function FavoriteLink({
  entry,
  current,
  className,
}: {
  entry: FavoriteEntry
  current: boolean
  className?: string
}): ReactElement {
  const rowClass = useRailRow(RAIL_ROW)
  return (
    <AppLink
      href={entry.href}
      data-slot="shell-rail-row"
      data-favorite={entry.id}
      {...(current && { 'aria-current': 'page' as const })}
      className={cn(rowClass, className)}
    >
      <Glyph entry={entry} />
      <span className="min-w-0 flex-1 truncate text-start @max-[120px]:sr-only">{entry.label}</span>
    </AppLink>
  )
}

function ExpandedRows({ api, here }: { api: FavoritesApi; here: string }): ReactElement {
  const t = useMessages(shell, common)
  return (
    <SortableList
      label={t('common.favorites')}
      items={api.entries}
      itemLabel={(entry) => entry.label}
      onMove={({ from, to }) => api.move(from, to)}
      className="gap-px [&_[data-sortable=handle]]:absolute [&_[data-sortable=handle]]:end-8 [&_[data-sortable=handle]]:z-1 [&_[data-sortable=handle]]:pointer-fine:opacity-0 [&_[data-sortable=handle]:focus-visible]:opacity-100 [&_li:hover_[data-sortable=handle]]:opacity-100 [&_li:focus-within_[data-sortable=handle]]:opacity-100"
    >
      {(entry) => (
        <span className="group/fav flex min-w-0 flex-1 items-center">
          <FavoriteMenu api={api} entry={entry}>
            <FavoriteLink entry={entry} current={entry.href === here} className="flex-1" />
          </FavoriteMenu>
          <Button
            variant="ghost"
            size="sm"
            shape="icon"
            aria-label={t('shell.removeFavorite', entry.label)}
            data-slot="shell-favorite-remove"
            // Invisible on touch, it must not take the tap that lands on the end of the row.
            className="absolute end-1 opacity-0 group-focus-within/fav:opacity-100 group-hover/fav:opacity-100 pointer-coarse:pointer-events-none pointer-coarse:group-focus-within/fav:pointer-events-auto pointer-coarse:group-hover/fav:pointer-events-auto"
            onClick={() => api.remove(entry.id)}
          >
            <StarGlyph filled />
          </Button>
        </span>
      )}
    </SortableList>
  )
}

function CollapsedRows({ api, here }: { api: FavoritesApi; here: string }): ReactElement {
  return (
    <ul className="flex flex-col gap-px">
      {api.entries.map((entry) => (
        <li key={entry.id}>
          <FavoriteMenu api={api} entry={entry}>
            <Tooltip label={entry.label} side="right">
              <FavoriteLink entry={entry} current={entry.href === here} />
            </Tooltip>
          </FavoriteMenu>
        </li>
      ))}
    </ul>
  )
}

/** The section, or nothing while no record is a favorite or outside an `AppShell`. */
export function RailFavorites(): ReactElement | null {
  const t = useMessages(shell, common)
  const api = useContext(FavoritesContext)
  const { collapsed } = useRailControl()
  const here = useRouterState({ select: (s) => (s.resolvedLocation ?? s.location).href })
  if (api === null || api.entries.length === 0) return null
  return (
    <section data-slot="shell-rail-favorites" className="mt-1.5 flex flex-col">
      <h2 data-slot="shell-rail-section-label" className={LABEL}>
        {t('common.favorites')}
      </h2>
      {collapsed ? <CollapsedRows api={api} here={here} /> : <ExpandedRows api={api} here={here} />}
    </section>
  )
}
