/**
 * One rail nav row, for every width. The DOM is the same expanded and collapsed; the rail is a size
 * container (`@container` on the `<nav>`) and the collapsed form is `@max-[120px]` (the rail is 48
 * px collapsed, 240 expanded), so the server markup needs no JS to be right.
 *
 * - The anchor is `navAnchor(row.item)`: keyed on the declared item object, never a copy, so a
 *   re-projection never remounts the link (anchor identity law).
 * - Only the active row carries `aria-current="page"`; an ancestor carries `data-ancestor` and is drawn
 *   on the path (foreground ink, medium weight, no fill). A folded parent that holds the active child
 *   carries `data-folded-active` and takes the active fill itself, since the active row is hidden.
 * - The accessible name is the label plus the count (or a dot's own words), so the collapsed rail
 *   (label visually gone) still says `Calendar, 3`. It contains the drawn text word for word
 *   (WCAG 2.5.3): the words stand apart in the DOM, and a capped count is named as drawn first.
 * - Collapsed: the label is `sr-only`, a lit badge becomes a dot on the icon, a tooltip names the
 *   row. A parent opens a popover with its children there; expanded they sit inline.
 * - A `collapsible` parent folds its inline list with a chevron beside the link, never around it: the
 *   parent stays a link. The popover and the phone's More rail never fold.
 */
import { createContext, createElement, useContext, useId, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { cn } from '../../core/cn'
import { useFormat } from '../../core/format'
import { Popover, PopoverContent } from '../../ui/popover'
import { RichTooltip, Tooltip } from '../../ui/tooltip'
import { badgeTone, isLit } from '../core/badges'
import { activeRowId } from '../core/projector'
import type { RailRow } from '../core/projector'
import { navAnchor } from '../../router/nav/anchor'
import { NavBadgeMark } from './nav-badge'
import { NavRowMenu } from './nav-row-menu'
import { FoldChevron } from './fold-chevron'
import { railTipDelay, useRailControl } from './grid'
import { useItemFold } from './rail-folds'
import { useMessages } from '../../core/messages/use-messages'
import { shell } from '../../core/messages/shell'
import { dotFill, hasTipFacts, monogramOf, rowName, tipFacts } from './rail-text'

export const RAIL_ROW =
  'group/row flex h-8 touch-tablet:h-11 touch-tablet:@max-[120px]:w-11 w-full min-w-0 items-center gap-2.5 rounded-ctrl px-2.5 @max-[120px]:mx-auto @max-[120px]:w-8 @max-[120px]:justify-center @max-[120px]:px-0 text-sm text-muted-foreground outline-none select-none hover:bg-accent hover:text-foreground focus-ring aria-[current=page]:bg-selected aria-[current=page]:font-medium aria-[current=page]:text-foreground data-ancestor:font-medium data-ancestor:text-foreground @min-[120px]:data-folded-active:bg-selected data-folded-active:font-medium data-folded-active:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50'

/**
 * `AppShell denseRail`: the one-line rows take the rail list row's height, 28 px by mouse and 44 by
 * touch (a phone included), and a 28 px square by mouse in the collapsed rail.
 */
export const RailDense = createContext(false)

const DENSE_ROW = 'h-7 pointer-coarse:h-11 @max-[120px]:w-7 pointer-coarse:@max-[120px]:w-11'

/** `row`, a rail row's classes, at the height the shell asked for. */
export function useRailRow(row: string): string {
  return cn(row, useContext(RailDense) && DENSE_ROW)
}

/** Whether parent rows here may fold: the desktop rail provides it; elsewhere every child is drawn. */
export const RailFolding = createContext(false)

/** The dot: the collapsed rail's form of a lit badge, on the icon's corner. */
function Dot({ row }: { row: RailRow }): ReactElement | null {
  if (!isLit(row.rollup)) return null
  return (
    <span
      data-slot="shell-rail-dot"
      aria-hidden="true"
      data-tone={row.tone}
      className={cn(
        'absolute end-0 top-0 hidden size-1.5 rounded-full @max-[120px]:block',
        dotFill(row.tone, 'bg-muted-foreground'),
      )}
    />
  )
}

function Icon({ row }: { row: RailRow }): ReactElement {
  const Glyph = row.icon
  return (
    <span
      data-slot="shell-rail-row-icon"
      className="relative flex size-4 shrink-0 items-center justify-center"
    >
      {Glyph ? (
        <Glyph className="size-4" aria-hidden />
      ) : (
        // The letter is generated content, never text: a screen reader and axe's label-in-name rule
        // both read the visible label alone.
        <span
          aria-hidden="true"
          data-nav-glyph={monogramOf(row.item.short ?? row.label)}
          className="text-xs leading-none font-medium before:content-[attr(data-nav-glyph)]"
        />
      )}
      <Dot row={row} />
    </span>
  )
}

/** The expanded row-end badge. Hidden in the collapsed rail, where the dot stands in. */
function EndBadge({ row }: { row: RailRow }): ReactElement | null {
  const { badge } = row
  if (!isLit(badge)) return null
  if ('dot' in badge) {
    return (
      <span
        data-slot="shell-rail-row-badge"
        aria-hidden="true"
        className={cn(
          'ms-auto size-1.5 shrink-0 rounded-full @max-[120px]:hidden',
          dotFill(badgeTone(badge), 'bg-muted-foreground'),
        )}
      />
    )
  }
  return (
    <span
      data-slot="shell-rail-row-badge"
      aria-hidden="true"
      className="ms-auto flex shrink-0 @max-[120px]:hidden"
    >
      <NavBadgeMark badge={badge} />
    </span>
  )
}

type RowProps = { row: RailRow }

/** The link (or, for a disabled row, the inert span) with its icon, label and badge. */
function RowBody({
  row,
  className,
  labelId,
  foldedActive,
  ...rest
}: RowProps & {
  className?: string
  labelId?: string
  foldedActive?: boolean
  onClick?: () => void
}): ReactElement {
  const name = rowName(row.label, row.badge, useFormat())
  const rowClass = useRailRow(RAIL_ROW)
  const body = (
    <>
      <Icon row={row} />
      <span id={labelId} className="min-w-0 flex-1 truncate text-start @max-[120px]:sr-only">
        {row.label}
      </span>
      {/* A space in the DOM, none on screen: the visible text reads `Staging 16`, as the name does. */}
      {isLit(row.badge) && ' '}
      <EndBadge row={row} />
    </>
  )
  // `rest` carries what a trigger (tooltip, popover) merges in; the row's own identity wins over it.
  const common = {
    ...rest,
    'data-slot': 'shell-rail-row',
    'data-depth': row.depth,
    ...(foldedActive === true && { 'data-folded-active': '' }),
    // Only a count or a dot's words change the name; otherwise the visible label is the name. A row never repeats
    // a destination's label as `aria-label`: the phone section bar is a second `Primary` landmark and
    // a name-keyed query (`nav[aria-label=Primary] [aria-label=Library]`) must find its tab alone.
    ...(name !== row.label && { 'aria-label': name }),
    className: cn(rowClass, className),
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

/**
 * A row's link under its hover hint: title, description and chord when the item declares one of the
 * two, else the label on its own while the rail is collapsed.
 */
function RowTip({ row, children }: RowProps & { children: ReactElement }): ReactElement {
  const rail = useRailControl()
  const { collapsed } = rail
  const format = useFormat()
  // Collapsed, the tip stands in for the label and the badge: it says what the accessible name does.
  const title = collapsed ? rowName(row.label, row.badge, format) : row.label
  if (!hasTipFacts(row.item)) {
    return (
      <Tooltip label={title} side="right" disabled={!collapsed}>
        {children}
      </Tooltip>
    )
  }
  return (
    <RichTooltip title={title} {...tipFacts(row.item)} side="right" {...railTipDelay(rail)}>
      {children}
    </RichTooltip>
  )
}

/** A parent's children as rows, in the popover. Plain geometry: the popover sits outside the container. */
function ChildRows({ rows }: { rows: readonly RailRow[] }): ReactElement {
  return (
    <ul className="flex flex-col gap-px">
      {rows.map((child) => (
        <li key={child.id}>
          <RailRowView row={child} />
        </li>
      ))}
    </ul>
  )
}

/**
 * Whether a parent's inline list shows, its toggle and its reveal. The stored fold is overruled while a child is
 * active: the list opens when a child becomes active, and folding it on that page holds only until
 * the active child changes.
 */
function useItemOpen(row: RailRow, foldable: boolean) {
  const [folded, setFolded] = useItemFold(row.id, row.item.defaultCollapsed === true)
  const active = activeRowId(row.children)
  const [closedOn, setClosedOn] = useState<string>()
  if (closedOn !== undefined && closedOn !== active) setClosedOn(undefined)
  const open = !foldable || !folded || (active !== undefined && closedOn !== active)
  const toggle = () => {
    setFolded(open)
    setClosedOn(open ? active : undefined)
  }
  // Following the parent's own link opens its list; it never folds one that is open.
  const reveal = () => {
    if (open) return
    setFolded(false)
    setClosedOn(undefined)
  }
  return { open, toggle, reveal, containsActive: active !== undefined }
}

/** The next Tab stop in the page after everything `el` holds; open popovers do not count. */
function tabStopAfter(el: HTMLElement): HTMLElement | undefined {
  const stops = [
    ...document.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, summary, [tabindex]',
    ),
  ].filter(
    (e) =>
      e.tabIndex >= 0 &&
      !e.matches(':disabled') &&
      e.checkVisibility() &&
      !e.closest('[inert], [popover]'),
  )
  return stops.find(
    (e) => !el.contains(e) && el.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING,
  )
}

/**
 * A row and, expanded, its children inline beneath it. In the collapsed rail the inline list is
 * display-none and a popover beside the group lists them instead. The popover is controlled and
 * anchored to the group, not a trigger: a trigger would turn the link into a button, and the parent
 * must stay a link in both forms. Hover, press and focus on the group open it; React events bubble
 * out of the popover, so the pointer resting on the popover keeps it open.
 */
function ParentRow({ row }: RowProps): ReactElement {
  const t = useMessages(shell)
  const rail = useRailControl()
  const { collapsed } = rail
  const [popover, setPopover] = useState(false)
  // Focus leaves without closing it, so a change of the rail's width starts over.
  const [popoverAt, setPopoverAt] = useState(collapsed)
  if (popoverAt !== collapsed) {
    setPopoverAt(collapsed)
    setPopover(false)
  }
  const group = useRef<HTMLDivElement>(null)
  const foldable = useContext(RailFolding) && row.item.collapsible === true
  const dense = useContext(RailDense)
  const fold = useItemOpen(row, foldable)
  const labelId = useId()
  const listId = useId()
  const cueId = useId()
  const cue = !fold.open && fold.containsActive
  // Folded, the row stands for its children: it wears their badges too.
  const shown = fold.open ? row : { ...row, badge: row.rollup }
  const format = useFormat()
  const title = collapsed ? rowName(row.label, shown.badge, format) : row.label
  const link = (
    <RowBody
      row={shown}
      // Laid over the whole row with the chevron on top, not the chevron over a link's box: the
      // row then holds one hit area each (`shot detect` craft-6/control-overlap).
      {...(foldable && { labelId, className: 'absolute inset-0 pe-8 @max-[120px]:pe-0' })}
      foldedActive={cue}
      onClick={() => {
        setPopover(true)
        if (foldable) fold.reveal()
      }}
    />
  )
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- hover and focus only reveal a popover; the row inside is the interactive element
    <div
      ref={group}
      data-slot="shell-rail-group"
      className="flex flex-col gap-px"
      onMouseEnter={() => setPopover(true)}
      onMouseLeave={() => setPopover(false)}
      onFocus={() => setPopover(true)}
    >
      <div
        className={cn(
          'relative',
          // The link is out of flow, so the row's height is set here (`RAIL_ROW`, `DENSE_ROW`).
          foldable && 'h-8 touch-tablet:h-11',
          foldable && dense && 'h-7 pointer-coarse:h-11',
        )}
      >
        <NavRowMenu row={row}>
          {!hasTipFacts(row.item) ? (
            link
          ) : (
            <RichTooltip title={title} {...tipFacts(row.item)} side="right" {...railTipDelay(rail)}>
              {link}
            </RichTooltip>
          )}
        </NavRowMenu>
        {foldable && (
          <button
            type="button"
            data-slot="shell-rail-row-fold"
            aria-expanded={fold.open}
            aria-controls={listId}
            // Named by the row's own label, never an `aria-label` that repeats a destination's.
            aria-labelledby={labelId}
            {...(cue && { 'aria-describedby': cueId })}
            className={cn(
              'absolute end-0 top-0 flex size-8 items-center justify-center rounded-ctrl text-faint outline-none hover:bg-accent hover:text-foreground focus-ring @max-[120px]:hidden',
              dense && 'h-7 pointer-coarse:h-11',
            )}
            onClick={fold.toggle}
          >
            <FoldChevron open={fold.open} />
          </button>
        )}
        {cue && (
          <span id={cueId} className="sr-only">
            {t('shell.containsActive')}
          </span>
        )}
      </div>
      <ul
        id={listId}
        data-slot="shell-rail-children"
        data-folded={!fold.open}
        className="flex flex-col gap-px ps-3 data-[folded=true]:hidden @max-[120px]:hidden"
      >
        {row.children.map((child) => (
          <li key={child.id}>
            <RailRowView row={child} />
          </li>
        ))}
      </ul>
      <Popover
        open={collapsed && popover}
        onOpenChange={(open, details) => {
          // The group is the popover's anchor, not its trigger, so UI SDK reads focus on the
          // group's own link as having left the popover.
          if (!open && details.reason === 'focus-out' && group.current?.matches(':focus-within')) {
            return details.cancel()
          }
          setPopover(open)
        }}
      >
        <PopoverContent
          anchor={group}
          side="right"
          align="start"
          aria-label={row.label}
          initialFocus={false}
          className="w-56 p-1.5"
          // The popover has no trigger, so UI SDK takes whatever was focused before it opened for one:
          // a Tab past either end of the links goes back to this group or on from it.
          onKeyDown={(event) => {
            if (event.key !== 'Tab' || !group.current) return
            const items = event.currentTarget.querySelectorAll<HTMLElement>('a[href]')
            const edge = items[event.shiftKey ? 0 : items.length - 1]
            if (document.activeElement !== edge) return
            const next = event.shiftKey
              ? group.current.querySelector<HTMLElement>('a[href]')
              : tabStopAfter(group.current)
            if (!next) return
            event.preventDefault()
            next.focus()
            if (!event.shiftKey) setPopover(false)
          }}
        >
          <RailFolding.Provider value={false}>
            <ChildRows rows={row.children} />
          </RailFolding.Provider>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export function RailRowView({ row }: RowProps): ReactElement {
  if (row.children.length > 0) return <ParentRow row={row} />
  return (
    <NavRowMenu row={row}>
      <RowTip row={row}>
        <RowBody row={row} />
      </RowTip>
    </NavRowMenu>
  )
}
