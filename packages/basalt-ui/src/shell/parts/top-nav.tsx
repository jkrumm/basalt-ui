/**
 * The top layout's nav: the same `defineNav` as the rail, drawn as one link row in the header from
 * `md` up. Each section's top-level items in order, a hairline between sections, the pinned items
 * at the end. An item with children is its link and a menu of the children beside it, so the parent
 * stays a link; an item with `sections` is a plain link whose column opens at the start edge. The
 * active item carries `aria-current`, an item on its path `data-ancestor`, and a lit count rides
 * the row. Below `md` the phone nav draws the same declaration.
 */
import { createElement, Fragment, useState, useSyncExternalStore } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { cn } from '../../core/cn'
import { useFormat } from '../../core/format'
import { CountBadge } from '../../ui/badge'
import { Button } from '../../ui/button'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '../../ui/menu'
import { RichTooltip } from '../../ui/tooltip'
import { navAnchor } from '../../router/nav/anchor'
import { isLit } from '../core/badges'
import type { NavRuntime } from '../core/nav-runtime'
import { createRailProjector } from '../core/projector'
import type { RailRow } from '../core/projector'
import type { BadgeMap } from '../core/types'
import type { Account, SettingsConfig } from '../contract'
import { RailAccount } from './account'
import { RailControlProvider, useRailControl } from './grid'
import { NavRowMenu } from './nav-row-menu'
import { RailSearch } from './rail-search'
import { rowName } from './rail-text'
import { RailSettings } from './settings'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'
import { shell } from '../../core/messages/shell'

const ROW =
  'flex h-8 touch-tablet:h-11 touch-tablet:-outline-offset-2 shrink-0 items-center gap-2 rounded-ctrl px-2.5 text-sm whitespace-nowrap text-muted-foreground outline-none select-none hover:bg-accent hover:text-foreground focus-ring aria-[current=page]:bg-selected aria-[current=page]:font-medium aria-[current=page]:text-foreground data-ancestor:bg-selected data-ancestor:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50'

const countOf = (row: RailRow): number | undefined =>
  row.badge !== null && 'count' in row.badge && isLit(row.badge) ? row.badge.count : undefined

function RowLink({ row }: { row: RailRow }): ReactElement {
  const format = useFormat()
  const count = countOf(row)
  const name = rowName(row.label, row.badge, format)
  const body = (
    <>
      <span>{row.label}</span>
      {count !== undefined && (
        <span aria-hidden="true" className="flex">
          <CountBadge count={count} attention={row.badge?.attention === true} />
        </span>
      )}
    </>
  )
  const common = {
    'data-slot': 'shell-top-nav-item',
    ...(name !== row.label && { 'aria-label': name }),
    className: ROW,
  }
  if (row.disabled) {
    return (
      <span {...common} aria-disabled="true" data-disabled="">
        {body}
      </span>
    )
  }
  return createElement(
    navAnchor(row.item),
    {
      ...common,
      ...(row.active && { 'aria-current': 'page' as const }),
      ...(row.ancestor && { 'data-ancestor': '' }),
    },
    body,
  )
}

/** A parent: its own link, then a menu of its children (depth-first, a child's own children indented). */
function ParentItem({ row }: { row: RailRow }): ReactElement {
  const flat: RailRow[] = []
  const walk = (rows: readonly RailRow[]): void => {
    for (const child of rows) {
      flat.push(child)
      walk(child.children)
    }
  }
  walk(row.children)
  return (
    <span data-slot="shell-top-nav-group" className="flex shrink-0 items-center">
      <TopRow row={row} />
      <Menu>
        <MenuTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              shape="icon"
              aria-label={row.label}
              data-ancestor={row.ancestor ? '' : undefined}
            />
          }
        >
          <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
            <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </MenuTrigger>
        <MenuContent>
          {flat.map((child) => (
            <MenuItem
              key={child.id}
              disabled={child.disabled}
              render={createElement(navAnchor(child.item), {
                ...(child.active && { 'aria-current': 'page' as const }),
                className: cn(child.depth > 1 && 'ps-6'),
              })}
            >
              {child.label}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
    </span>
  )
}

function Item({ row }: { row: RailRow }): ReactElement {
  return row.children.length > 0 ? <ParentItem row={row} /> : <TopRow row={row} />
}

/** A row's link with its right-click menu; the top layout draws no rail, so nothing pins. */
function TopRow({ row }: { row: RailRow }): ReactElement {
  return (
    <NavRowMenu row={row} pinnable={false}>
      {row.item.description === undefined ? (
        <RowLink row={row} />
      ) : (
        <RichTooltip title={row.label} description={row.item.description} side="bottom">
          <RowLink row={row} />
        </RichTooltip>
      )}
    </NavRowMenu>
  )
}

export function TopNav({
  runtime,
  badges,
}: {
  runtime: NavRuntime
  badges: BadgeMap | undefined
}): ReactElement {
  const t = useMessages(shell, common)
  const state = useSyncExternalStore(runtime.subscribe, runtime.getState, runtime.getState)
  const [project] = useState(createRailProjector)
  const model = project({
    nav: runtime.nav,
    state,
    ...(badges !== undefined && { badges }),
  })
  return (
    <nav
      data-slot="shell-top-nav"
      aria-label={t('common.primary')}
      // The row scrolls sideways; its 4 px inset keeps each item's 2 px ring and 2 px offset inside it.
      className="ms-(--basalt-shell-gutter) hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto p-1 touch-tablet:py-0.5 [scrollbar-width:none] md:flex"
    >
      {model.sections.map((section, index) => (
        <Fragment key={section.id}>
          {index > 0 && <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-border" />}
          {section.rows.map((row) => (
            <Item key={row.id} row={row} />
          ))}
        </Fragment>
      ))}
      {model.pinned.length > 0 && (
        <span data-slot="shell-top-nav-pinned" className="ms-auto flex shrink-0 items-center gap-1">
          {model.pinned.map((row) => (
            <Item key={row.id} row={row} />
          ))}
        </span>
      )}
    </nav>
  )
}

/** One rail part at icon size: a 36 px size container, so its collapsed form draws. */
function Tool({ children }: { children: ReactNode }): ReactElement {
  return <div className="@container w-9 touch-tablet:w-11 shrink-0">{children}</div>
}

/**
 * The top layout's search, settings and account: the rail's own parts in their collapsed form, at
 * the header's end from `md` up (the rail behind the phone's More holds them below it).
 */
export function TopTools({
  search,
  settings,
  account,
}: {
  search: { onOpen: () => void } | undefined
  settings: SettingsConfig | undefined
  account: Account | undefined
}): ReactElement | null {
  const rail = useRailControl()
  if (search === undefined && settings === undefined && account === undefined) return null
  return (
    <RailControlProvider value={{ ...rail, collapsed: true, popupSide: 'bottom' }}>
      <div data-slot="shell-top-tools" className="hidden shrink-0 items-center gap-1 md:flex">
        {search !== undefined && (
          <Tool>
            <RailSearch onOpen={search.onOpen} />
          </Tool>
        )}
        {settings !== undefined && (
          <Tool>
            <RailSettings settings={settings} ring={undefined} />
          </Tool>
        )}
        {account !== undefined && (
          <Tool>
            <RailAccount account={account} />
          </Tool>
        )}
      </div>
    </RailControlProvider>
  )
}
