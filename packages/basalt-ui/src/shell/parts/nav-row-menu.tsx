/**
 * The right-click menu of a nav destination, in the rail, on the section bar and in its tray: Open, Open
 * in new tab and Copy link, and in the rail Pin or Unpin, which writes the Favorites section.
 */
import { useContext } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { ObjectMenu } from '../../core/object-menu'
import type { ObjectMenuTrigger } from '../../core/object-menu'
import { useStandardActions } from '../../core/use-standard-actions'
import { elementTarget } from '../../core/standard-actions'
import type { MenuTarget } from '../../core/standard-actions'
import { FavoritesContext } from '../../page/favorites'
import type { FavoritesApi } from '../../page/favorites'
import { navTarget } from '../../router/nav-target'
import type { RailRow } from '../core/projector'

/** The id a nav item's favorite takes, apart from the ids of the app's own records. */
const favoriteId = (rowId: string): string => `nav:${rowId}`

const inApp = (url: string): string => {
  const { pathname, search, hash } = new URL(url)
  return `${pathname}${search}${hash}`
}

type MenuRow = Pick<RailRow, 'id' | 'item' | 'label' | 'icon' | 'disabled'>

function pinOf(api: FavoritesApi | null, row: MenuRow, url: string | undefined): MenuTarget['pin'] {
  const { link } = row.item
  if (api === null || link === undefined || url === undefined) return undefined
  // A record starred from its page is the same destination: unpinning takes that entry off.
  const held = api.entries.find(
    (entry) => entry.id === favoriteId(row.id) || entry.href === inApp(url),
  )
  if (held !== undefined) return { pinned: true, toggle: () => api.remove(held.id) }
  return {
    pinned: false,
    toggle: () =>
      api.toggle({
        id: favoriteId(row.id),
        label: row.label,
        // The declared link was checked by `defineNav`; the router resolves it, base path included.
        target: navTarget(link as never),
        ...(row.icon !== undefined && { icon: row.icon }),
      }),
  }
}

/**
 * Gives a row's link its menu; a disabled row, which links nowhere, keeps the browser's. A node is
 * wrapped in a `contents` span; a function puts the trigger on its own anchor, where a bar sizes
 * its direct children.
 */
export function NavRowMenu({
  row,
  pinnable = true,
  children,
}: {
  row: MenuRow
  /** `false` on a phone, which draws no rail to show a pin in. */
  pinnable?: boolean
  children: ReactNode | ((trigger: ObjectMenuTrigger) => ReactElement)
}): ReactElement {
  const favorites = useContext(FavoritesContext)
  const standard = useStandardActions()
  return (
    <ObjectMenu
      enabled={!row.disabled}
      groups={({ host }) => {
        const target = elementTarget(host.matches('a[href]') ? host : host.querySelector('a[href]'))
        const pin = pinnable ? pinOf(favorites, row, target.url) : undefined
        return [standard({ ...target, ...(pin !== undefined && { pin }) })]
      }}
    >
      {(menu) =>
        typeof children === 'function' ? (
          // The part's own element is the anchor itself: Open clicks it.
          children(menu)
        ) : (
          <span className="contents" {...menu}>
            {children}
          </span>
        )
      }
    </ObjectMenu>
  )
}
