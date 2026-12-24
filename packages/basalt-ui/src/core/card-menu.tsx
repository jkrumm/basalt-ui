import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { bindContextTrigger, contextHandlers } from './context-trigger'
import type { ContextPoint } from './context-trigger'
import { AppLink } from './link'
import type { Action } from './action'
import { actionEnabled } from './action'
import { ActionRunScope, useActionRun } from './action-run'
import { cn } from './cn'
import { LabelText } from './label-text'

const identOf = (id: string): string => id.replace(/[^\w-]/g, '')

const ITEM =
  'flex h-8 w-full items-center gap-2 rounded-ctrl border-0 bg-transparent px-2 text-left text-sm text-foreground no-underline hover:bg-accent focus-ring pointer-coarse:min-h-11 disabled:pointer-events-none disabled:opacity-50'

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
function usePopoverContext(
  id: string,
  hostOf: (popover: HTMLElement) => HTMLElement | null,
  enabled: boolean,
  standard: ((host: HTMLElement) => readonly Action[]) | undefined,
): readonly Action[] {
  const [request, setRequest] = useState<OpenRequest | null>(null)
  const latest = useRef({ hostOf, enabled, standard })
  useEffect(() => {
    latest.current = { hostOf, enabled, standard }
  })
  useEffect(() => {
    const popover = document.getElementById(id)
    const host = popover === null ? null : latest.current.hostOf(popover)
    if (host === null || popover === null) return
    const onToggle = (event: Event): void => {
      if ((event as ToggleEvent).newState !== 'closed') return
      host.removeAttribute('data-popup-open')
      setRequest(null)
      for (const name of PLACEMENT) popover.style.removeProperty(name)
    }
    const unbind = bindContextTrigger(
      host,
      contextHandlers(() => ({
        onOpen: (at) => {
          popover.hidePopover()
          setRequest({ at, extra: latest.current.standard?.(host) ?? [] })
        },
        disabled: !latest.current.enabled,
      })),
    )
    popover.addEventListener('toggle', onToggle)
    return () => {
      unbind()
      popover.removeEventListener('toggle', onToggle)
      host.removeAttribute('data-popup-open')
    }
  }, [id])
  // Placed once the items are drawn, so the popover is measured at its full height.
  useLayoutEffect(() => {
    const popover = document.getElementById(id)
    if (request === null || popover === null) return
    placeAt(popover, request.at)
    latest.current.hostOf(popover)?.setAttribute('data-popup-open', '')
    popover.querySelector<HTMLElement>('button:not(:disabled), a')?.focus()
  }, [id, request])
  return request?.extra ?? NO_ACTIONS
}

/** The popover's rows; a rule sets the standard items (from `divider` on) apart. */
function popoverItems(entries: readonly Action[], divider: number, close: () => void): ReactNode {
  return entries.map((entry, index) => {
    const live = actionEnabled(entry, undefined)
    const className = cn(
      ITEM,
      entry.destructive === true && 'text-bad hover:bg-bad-tint',
      index === divider &&
        index > 0 &&
        'relative mt-2 before:absolute before:inset-x-0 before:-top-1 before:h-px before:bg-border',
    )
    const content = (
      <>
        <LabelText label={entry.label} />
        {entry.icon !== undefined && <entry.icon aria-hidden="true" size={16} />}
      </>
    )
    if (entry.href !== undefined)
      return (
        <AppLink
          key={entry.id}
          href={entry.href}
          className={className}
          aria-disabled={live ? undefined : true}
          onClick={close}
        >
          {content}
        </AppLink>
      )
    return (
      <PopoverButton key={entry.id} entry={entry} className={className} live={live} close={close}>
        {content}
      </PopoverButton>
    )
  })
}

function PopoverButton({
  entry,
  className,
  live,
  close,
  children,
}: {
  entry: Action
  className: string
  live: boolean
  close: () => void
  children: ReactNode
}): ReactElement {
  const run = useActionRun()
  return (
    <button
      type="button"
      className={className}
      disabled={!live}
      onClick={() => {
        close()
        run(entry, undefined)
      }}
    >
      {children}
    </button>
  )
}

const POPOVER = 'm-0 min-w-40 rounded-inset border-0 bg-popover p-1 text-foreground shadow-overlay'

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
    <ActionRunScope>
      <div id={id} popover="auto" data-slot="target-menu" className={POPOVER}>
        {title !== undefined && (
          <p className="m-0 max-w-64 px-2 py-1 text-xs break-words text-muted-foreground">
            {title}
          </p>
        )}
        {popoverItems([...actions, ...extra], actions.length, () =>
          document.getElementById(id)?.hidePopover(),
        )}
      </div>
    </ActionRunScope>
  )
}

/**
 * The menu every card frame draws from its `menu` data (`StatCard`, `DataPanel`, `ChartCard`): a
 * button that opens a native popover of actions. No overlay library, so a chartless card keeps its
 * size; the browser owns Escape, light dismiss and focus return. A right click, a long press or
 * Shift+F10 on the card opens the same popover at the pointer; `contextMenu={false}` leaves the
 * browser's menu. While it is open the card carries `data-popup-open`.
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
    <ActionRunScope>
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
        {popoverItems([...menu, ...extra], menu.length, close)}
      </div>
    </ActionRunScope>
  )
}
