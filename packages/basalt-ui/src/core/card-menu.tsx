import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { bindContextTrigger, contextHandlers } from './context-trigger'
import type { ContextHandlers, ContextPoint } from './context-trigger'
import { AppLink } from './link'
import type { Action } from './action'
import { actionEnabled, actionNote, actionReason, MAX_ACTION_LINES } from './action'
import { useActionLine } from './action-reason'
import { common } from './messages/common'
import { useMessages } from './messages/use-messages'
import { useActionRun } from './action-run-context'
import { cn } from './cn'
import { LabelText } from './label-text'

const identOf = (id: string): string => id.replace(/[^\w-]/g, '')

const ITEM =
  'flex min-h-8 w-full items-center gap-2 rounded-ctrl border-0 bg-transparent px-2 text-left text-sm text-foreground no-underline hover:bg-accent focus-ring pointer-coarse:min-h-11 disabled:pointer-events-none disabled:opacity-50'

/** The card the menu belongs to: a right click anywhere on it opens the menu. */
const HOST = '[data-surface="card"], [data-slot="flow-group"], [data-menu-host]'
const VIEWPORT_GAP = 8

/** Sits an open popover at a point, flipped and clamped so it stays on screen. */
function placeAt(popover: HTMLElement, at: ContextPoint): void {
  const { style } = popover
  style.setProperty('position-area', 'none')
  style.setProperty('position-try-fallbacks', 'none')
  style.setProperty('inset', 'auto')
  style.setProperty('margin', '0')
  popover.showPopover()
  const { width, height } = popover.getBoundingClientRect()
  const room = {
    x: window.innerWidth - width - VIEWPORT_GAP,
    y: window.innerHeight - height - VIEWPORT_GAP,
  }
  const left = Math.max(VIEWPORT_GAP, Math.min(at.x, room.x))
  const top = at.y > room.y ? Math.max(VIEWPORT_GAP, at.y - height) : at.y
  style.setProperty('left', `${left}px`)
  style.setProperty('top', `${top}px`)
}

const PLACEMENT = ['position-area', 'position-try-fallbacks', 'inset', 'margin', 'left', 'top']

type OpenRequest = { at: ContextPoint; extra: readonly Action[] }

const NO_ACTIONS: readonly Action[] = []

/**
 * Opens a native popover from a right click, a long press and Shift+F10 on `hostOf`'s element, at
 * the pointer. `standard` is read as it opens; the items it gives are returned for the popover.
 */
export function usePopoverContext(
  id: string,
  hostOf: (popover: HTMLElement) => HTMLElement | null,
  enabled: boolean,
  standard: ((host: HTMLElement, at: ContextPoint | null) => readonly Action[]) | undefined,
  /** Stands between the host's events and the menu: for a part that answers in places only. */
  narrow?: (handlers: ContextHandlers, host: HTMLElement) => ContextHandlers,
): readonly Action[] {
  const [request, setRequest] = useState<OpenRequest | null>(null)
  const latest = useRef({ hostOf, enabled, standard, narrow })
  useEffect(() => {
    latest.current = { hostOf, enabled, standard, narrow }
  })
  useEffect(() => {
    const popover = document.getElementById(id)
    const host = popover === null ? null : latest.current.hostOf(popover)
    if (host === null || popover === null) return
    const onToggle = (event: Event): void => {
      if ((event as ToggleEvent).newState !== 'closed') return
      host.removeAttribute('data-open')
      setRequest(null)
      for (const name of PLACEMENT) popover.style.removeProperty(name)
    }
    const handlers = contextHandlers(() => ({
      onOpen: (at, hit) => {
        popover.hidePopover()
        setRequest({ at, extra: latest.current.standard?.(host, hit.at ?? null) ?? [] })
      },
      disabled: !latest.current.enabled,
    }))
    const unbind = bindContextTrigger(host, latest.current.narrow?.(handlers, host) ?? handlers)
    popover.addEventListener('toggle', onToggle)
    return () => {
      unbind()
      popover.removeEventListener('toggle', onToggle)
      host.removeAttribute('data-open')
    }
  }, [id])
  // Placed once the items are drawn, so the popover is measured at its full height.
  useLayoutEffect(() => {
    const popover = document.getElementById(id)
    if (request === null || popover === null) return
    placeAt(popover, request.at)
    latest.current.hostOf(popover)?.setAttribute('data-open', '')
    popover.querySelector<HTMLElement>('button:not(:disabled), a')?.focus()
  }, [id, request])
  return request?.extra ?? NO_ACTIONS
}

/**
 * The popover's rows: the part's own actions (the first `own` entries, past seven the rest under
 * More), then the standard items, set apart by a rule.
 */
export function PopoverItems({
  entries,
  own,
  close,
}: {
  entries: readonly Action[]
  own: number
  close: () => void
}): ReactElement {
  const t = useMessages(common)
  const [all, setAll] = useState(false)
  const folded = own > MAX_ACTION_LINES && !all
  const list = useRef<HTMLDivElement>(null)
  // More leaves with its press and the popover grows: the focus goes to the first new row, and a
  // popover placed at a pointer is pulled back inside the window.
  useLayoutEffect(() => {
    const popover = list.current?.parentElement
    if (!all || popover === null || popover === undefined) return
    // a plain inert row takes no focus: the first one after the fold that does
    const rows = [...popover.querySelectorAll<HTMLElement>('button, a')].slice(MAX_ACTION_LINES)
    rows.find((row) => !row.matches(':disabled'))?.focus()
    if (popover.style.getPropertyValue('top') === '') return
    const { top, height } = popover.getBoundingClientRect()
    const room = window.innerHeight - height - VIEWPORT_GAP
    if (top > room) popover.style.setProperty('top', `${Math.max(VIEWPORT_GAP, room)}px`)
  }, [all])
  const row = (entry: Action, index: number): ReactElement => (
    <PopoverItem key={entry.id} entry={entry} rule={index === own && index > 0} close={close} />
  )
  return (
    <div ref={list} className="contents">
      {entries.slice(0, folded ? MAX_ACTION_LINES : own).map(row)}
      {folded && (
        <button type="button" className={ITEM} aria-expanded="false" onClick={() => setAll(true)}>
          {t('common.more')}
        </button>
      )}
      {entries.slice(own).map((entry, index) => row(entry, own + index))}
    </div>
  )
}

function PopoverItem({
  entry,
  rule,
  close,
}: {
  entry: Action
  rule: boolean
  close: () => void
}): ReactElement {
  const run = useActionRun()
  const reason = actionReason(entry, undefined)
  const live = actionEnabled(entry, undefined)
  const line = actionNote(entry, undefined)
  const { names, lines, sign } = useActionLine({
    line,
    reason: reason !== undefined,
    toChat: entry.toChat,
  })
  const className = cn(
    ITEM,
    entry.destructive === true && 'text-bad hover:bg-bad-tint',
    line !== undefined && 'py-1',
    reason !== undefined && 'text-muted-foreground',
    rule &&
      'relative mt-2 before:absolute before:inset-x-0 before:-top-1 before:h-px before:bg-border',
  )
  const label = <LabelText label={entry.label} />
  const content = (
    <>
      {lines(label)}
      {entry.icon !== undefined && <entry.icon aria-hidden="true" size={16} />}
      {sign}
    </>
  )
  // A link that is not live is the disabled button: an anchor would still follow.
  if (entry.href !== undefined && live)
    return (
      <AppLink href={entry.href} className={className} onClick={close} {...names}>
        {content}
      </AppLink>
    )
  return (
    <button
      type="button"
      className={className}
      // With a reason the row stays focusable, so the reason can be read.
      {...names}
      {...(reason === undefined ? { disabled: !live } : { 'aria-disabled': true })}
      onClick={() => {
        if (!live) return
        close()
        run(entry, undefined)
      }}
    >
      {content}
    </button>
  )
}

export const POPOVER =
  'm-0 max-h-[calc(100dvh-1rem)] w-56 rounded-inset border-0 bg-popover p-1 text-foreground shadow-overlay'

/**
 * The right-click menu of a part with no "..." button (a linked card, a tab): the standard items,
 * after `actions`, in a native popover. No overlay library, so the part keeps its size. It binds
 * to the element it is drawn in, which carries `data-context-trigger` while the menu is enabled.
 */
export function TargetMenu({
  enabled,
  title,
  actions = [],
  standard,
}: {
  enabled: boolean
  /** A line heading the items: what the menu is about. */
  title?: string | undefined
  actions?: readonly Action[] | undefined
  standard: (host: HTMLElement) => readonly Action[]
}): ReactElement {
  const id = useId()
  const extra = usePopoverContext(id, (popover) => popover.parentElement, enabled, standard)
  return (
    <>
      <div id={id} popover="auto" data-slot="target-menu" className={POPOVER}>
        {title !== undefined && (
          <p className="m-0 max-w-64 px-2 py-1 text-xs break-words text-muted-foreground">
            {title}
          </p>
        )}
        <PopoverItems
          entries={[...actions, ...extra]}
          own={actions.length}
          close={() => document.getElementById(id)?.hidePopover()}
        />
      </div>
    </>
  )
}

/**
 * The menu every card frame draws from its `menu` data (`StatCard`, `DataPanel`, `ChartCard`): a
 * button that opens a native popover of actions. No overlay library, so a chartless card keeps its
 * size; the browser owns Escape, light dismiss and focus return. A right click, a long press or
 * Shift+F10 on the card opens the same popover at the pointer; `contextMenu={false}` leaves the
 * browser's menu. While it is open the card carries `data-open`.
 */
export function CardMenu({
  menu,
  label,
  contextMenu = true,
  standard,
  quiet = false,
}: {
  menu: readonly Action[]
  label: string
  /** No face of its own, for a head on a tinted ground (a `Board` column). */
  quiet?: boolean
  contextMenu?: boolean
  /** The standard items of the card, listed under its actions when a right click opens the menu. */
  standard?: ((card: HTMLElement) => readonly Action[]) | undefined
}): ReactElement {
  const id = useId()
  const anchor = `--stat-menu-${identOf(id)}`
  const close = (): void => document.getElementById(id)?.hidePopover()
  const button = useRef<HTMLButtonElement>(null)
  const extra = usePopoverContext(
    id,
    () => button.current?.closest<HTMLElement>(HOST) ?? null,
    contextMenu,
    standard,
  )
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={label}
        data-slot="stat-menu"
        popoverTarget={id}
        style={{ anchorName: anchor }}
        className={cn(
          'relative z-2 inline-flex size-7 shrink-0 items-center justify-center rounded-ctrl border-0 p-0 text-muted-foreground hover:text-foreground focus-ring forced-colors:border forced-colors:border-current after:absolute after:inset-0 pointer-coarse:after:-inset-2',
          quiet ? 'bg-transparent hover:bg-accent' : 'bg-secondary shadow-raised',
        )}
      >
        <svg viewBox="0 0 16 16" className="size-icon" fill="currentColor" aria-hidden="true">
          <circle cx="3.5" cy="8" r="1.25" />
          <circle cx="8" cy="8" r="1.25" />
          <circle cx="12.5" cy="8" r="1.25" />
        </svg>
      </button>
      <div
        id={id}
        popover="auto"
        style={{ positionAnchor: anchor }}
        className={cn(
          POPOVER,
          'supports-[position-area:bottom]:m-2 supports-[position-area:bottom]:[position-area:bottom_span-left] supports-[position-area:bottom]:[position-try-fallbacks:flip-block]',
        )}
      >
        <PopoverItems entries={[...menu, ...extra]} own={menu.length} close={close} />
      </div>
    </>
  )
}
