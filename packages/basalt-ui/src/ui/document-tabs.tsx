import { useEffect, useEffectEvent, useId, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import type { Action } from '../core/action'
import { cn } from '../core/cn'
import { landing } from '../core/drag-landing'
import { actionMenuItems } from '../core/action-menu-items'
import { ActionRunScope } from '../core/action-run'
import { AppLink } from '../core/link'
import { common } from '../core/messages/common'
import { menu } from '../core/messages/menu'
import { sortable } from '../core/messages/sortable'
import { useMessages } from '../core/messages/use-messages'
import type { DragEdge, IconComponent, LinkHref } from '../core/ports'
import { SIZE_CLASSES } from '../tokens'
import { Button } from './button'
import {
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from './menu'
import { drag } from './sortable-list'
import type { SortableMove } from './sortable-list'
import { Tabs, TabsList, TabsTrigger } from './tabs'
import { Tooltip } from './tooltip'

// 840 px in em, the unit `useSizeClass` queries in, so a zoomed page changes class with it
const MEDIUM = `(min-width: ${SIZE_CLASSES.medium / 16}em)`

function subscribeCompact(notify: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => {}
  const query = window.matchMedia(MEDIUM)
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}

/**
 * The size class `useSizeClass` calls `compact` (below 840 px), read here so this module imports
 * nothing of `./page`: a primitive part is ejected alone. The server and the hydration pass read
 * `true`, as that hook does.
 */
const useCompact = (): boolean =>
  useSyncExternalStore(
    subscribeCompact,
    () => typeof window.matchMedia !== 'function' || !window.matchMedia(MEDIUM).matches,
    () => true,
  )

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const documentTabsParts = ['document-tabs'] as const

/** One open document: the host's record of it, drawn as a tab. */
export type DocumentTab = {
  id: string
  /** The tab's name and the move announcement. */
  label: string
  icon?: IconComponent | undefined
  /** A pinned tab keeps to the leading end, draws a pin where the close button would be and cannot be closed. */
  pinned?: boolean | undefined
  /** The document's page: the tab is a link through the installed `LinkComponent`, so it has Open in new tab and Copy link. */
  href?: LinkHref | undefined
  /**
   * The document is gone (trashed, missing): the label is drawn struck and muted and read as
   * removed. The tab stays in the strip, selectable and closable, until the host drops it.
   */
  removed?: boolean | undefined
  /** The host's items on this tab's context menu (right click, long press, Shift+F10), listed before Pin. */
  actions?: readonly Action[] | undefined
}

export type DocumentTabsProps = {
  /** The tab list's accessible name. */
  label: string
  /** The open documents in order, pinned ones first. */
  tabs: readonly DocumentTab[]
  /** The id of the shown document, or one no tab has when none is shown. */
  activeId: string
  onSelect(id: string): void
  /** The reader closes this tab: its button, Delete, a middle click or a menu's Close. Never called for a pinned tab. */
  onClose(id: string): void
  /** Called once per finished move with the tab's final index, clamped to its own side of the pinned boundary. */
  onMove(move: SortableMove): void
  onPin(id: string, pinned: boolean): void
  /** Offers Close others on a tab's menu; the host closes every unpinned tab but `id`. */
  onCloseOthers?(id: string): void
  /**
   * The host's items in the trailing list menu, under the tabs behind a rule ("Reopen closed tab"):
   * an action whose `enabled` says no is disabled. With `tabs` empty the menu holds only these.
   */
  menuActions?: readonly Action[] | undefined
  /** Layout only. */
  className?: string | undefined
}

// A tab and its close button share one box; the drop line is the box's `before`.
const BOX =
  'relative inline-flex shrink-0 items-center data-dragging:opacity-30 data-edge:before:pointer-events-none data-edge:before:absolute data-edge:before:inset-y-1 data-edge:before:z-1 data-edge:before:w-0.5 data-edge:before:rounded-full data-edge:before:bg-brand data-[edge=before]:before:start-0 data-[edge=after]:before:end-0'

type Labels = { close: string; pin: string; unpin: string; removed: string }

/**
 * A strip of open-document tabs on `Tabs`: each tab names a document, closes (a button beside it,
 * Delete on the focused tab, a middle click, Close on its context menu or, for the shown tab, in the
 * trailing menu), pins (its context menu: right click, long press or
 * Shift+F10) and reorders (drag it, or hold Alt and press the left or right arrow on the focused
 * tab; the move is announced and focus stays on the tab). A pinned tab keeps to the leading end,
 * draws a pin in place of the close button and cannot be closed or moved past the unpinned ones.
 * The button beside a tab is for the pointer and touch alone: it is hidden from assistive technology,
 * since a tab list may hold only tabs, and never takes focus.
 * A name up to about 20 rem is whole (on a narrow screen, up to the viewport less 10 rem); a longer
 * one is cut, and hover or keyboard focus shows it in full, as the head of the tab's context menu
 * does on a long press.
 * The strip scrolls sideways and a trailing button lists every tab, the shown one checked, then the
 * host's `menuActions`. A tab the host marks `removed` is struck and read as removed, and its own
 * `actions` (Restore) head its context menu. Below
 * 840 px only the shown tab has a close button, every target is 44 px, and drag is off (it would
 * fight the sideways scroll) while Alt+arrow and the context menu stay. The strip holds no state
 * and no order: it draws `tabs` as given and the host answers each callback.
 *
 * @useWhen the reader keeps several documents open at once (a notes reader, a drawing app, a dashboard of saved views) and switches, closes, pins and orders them
 * @neverWhen the panels belong to one page and nothing closes (use Tabs), the choice changes the route's page (use InnerNav) or the order is a plain list (use SortableList)
 * @instead Tabs, InnerNav, SortableList
 *
 * @example
 * <DocumentTabs label="Open files" tabs={open} activeId={active} onSelect={setActive}
 *   onClose={close} onMove={({ from, to }) => setOpen(reorder(open, from, to))}
 *   onPin={(id, pinned) => setOpen(pin(open, id, pinned))} />
 */
export function DocumentTabs({
  label,
  tabs,
  activeId,
  onSelect,
  onClose,
  onMove,
  onPin,
  onCloseOthers,
  menuActions,
  className,
}: DocumentTabsProps): ReactElement {
  const t = useMessages(common, menu, sortable)
  const compact = useCompact()
  const scope = useId()
  const root = useRef<HTMLDivElement>(null)
  const [said, setSaid] = useState('')
  // The tab to focus once the strip re-renders; after a close, only once `gone` has left it.
  const pendingFocus = useRef<{ id: string; gone?: string } | null>(null)
  const pinnedCount = tabs.filter((tab) => tab.pinned === true).length
  const labels: Labels = {
    close: t('common.close'),
    pin: t('menu.pin'),
    unpin: t('menu.unpin'),
    removed: t('menu.removed'),
  }

  const move = (id: string, to: number): void => {
    const from = tabs.findIndex((tab) => tab.id === id)
    const tab = tabs[from]
    if (tab === undefined) return
    const first = tab.pinned === true ? 0 : pinnedCount
    const last = tab.pinned === true ? pinnedCount - 1 : tabs.length - 1
    const final = Math.min(last, Math.max(first, to))
    if (final === from) return
    onMove({ id, from, to: final })
    setSaid(t('sortable.moved', tab.label, final + 1, tabs.length))
    pendingFocus.current = { id }
  }

  const dropped = useEffectEvent((id: string, overId: string, edge: DragEdge): void => {
    const from = tabs.findIndex((tab) => tab.id === id)
    const over = tabs.findIndex((tab) => tab.id === overId)
    if (from >= 0 && over >= 0) move(id, landing(from, over, edge))
  })

  useEffect(
    () =>
      drag.watch({
        onDrop({ source, target, edge }) {
          if (source['scope'] !== scope || target === null || edge === null) return
          dropped(String(source['id']), String(target['id']), edge)
        },
      }),
    [scope],
  )

  // A moved or closed tab re-renders in its new place or is gone; it or its neighbour takes focus
  // back, unless the reader has gone elsewhere since: after a close, anywhere at all.
  useEffect(() => {
    const pending = pendingFocus.current
    if (pending === null || tabs.some((tab) => tab.id === pending.gone)) return
    pendingFocus.current = null
    const active = document.activeElement
    if (
      active !== null &&
      active !== document.body &&
      (pending.gone !== undefined || root.current?.contains(active) !== true)
    )
      return
    root.current
      ?.querySelector<HTMLElement>(`[data-id="${CSS.escape(pending.id)}"] [role="tab"]`)
      ?.focus()
  }, [tabs])

  const close = (id: string): void => {
    const index = tabs.findIndex((tab) => tab.id === id)
    const next = (tabs[index + 1] ?? tabs[index - 1])?.id
    pendingFocus.current = next === undefined ? null : { id: next, gone: id }
    onClose(id)
  }

  // The shown tab's Close in the trailing menu: a touch screen reader has no Delete key and no sure long press.
  const shown = tabs.find((tab) => tab.id === activeId && tab.pinned !== true)
  const trailing: readonly Action[] = [
    ...(shown === undefined
      ? []
      : [{ id: 'document-tabs-close', label: labels.close, run: () => close(shown.id) }]),
    ...(menuActions ?? []),
  ]

  return (
    <div
      ref={root}
      data-slot="document-tabs"
      className={cn('flex min-w-0 items-center gap-1 border-b border-border', className)}
    >
      <Tabs
        value={activeId}
        onValueChange={(value) => onSelect(String(value))}
        className="min-w-0 flex-1"
      >
        {/* The strip's own hairline is the root's `border-b`, so the list draws none. */}
        <TabsList aria-label={label} className="shadow-none">
          {tabs.map((tab, index) => (
            <DocumentTabItem
              key={tab.id}
              tab={tab}
              scope={scope}
              active={tab.id === activeId}
              compact={compact}
              labels={labels}
              onClose={() => close(tab.id)}
              onMove={(to) => move(tab.id, to === 'left' ? index - 1 : index + 1)}
              onPin={() => onPin(tab.id, tab.pinned !== true)}
              onCloseOthers={
                onCloseOthers !== undefined &&
                tabs.some((other) => other.id !== tab.id && other.pinned !== true)
                  ? () => onCloseOthers(tab.id)
                  : undefined
              }
            />
          ))}
        </TabsList>
      </Tabs>
      <ActionRunScope>
        <Menu>
          <MenuTrigger
            render={
              <Button
                shape="icon"
                variant="ghost"
                size="sm"
                aria-label={t('common.more')}
                className={cn(compact && 'size-11')}
              />
            }
          >
            <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
              <path
                d="M4 6l4 4 4-4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </MenuTrigger>
          <MenuContent align="end">
            <MenuRadioGroup value={activeId} onValueChange={(value) => onSelect(String(value))}>
              {tabs.map((tab) => (
                <MenuRadioItem key={tab.id} value={tab.id}>
                  {tab.label}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
            {trailing.length > 0 && (
              <>
                {tabs.length > 0 && <MenuSeparator />}
                {actionMenuItems(trailing, undefined)}
              </>
            )}
          </MenuContent>
        </Menu>
      </ActionRunScope>
      <output className="sr-only">{said}</output>
    </div>
  )
}

type ItemProps = {
  tab: DocumentTab
  scope: string
  active: boolean
  compact: boolean
  labels: Labels
  onClose(): void
  onMove(to: 'left' | 'right'): void
  onPin(): void
  onCloseOthers: (() => void) | undefined
}

function DocumentTabItem({
  tab,
  scope,
  active,
  compact,
  labels,
  onClose,
  onMove,
  onPin,
  onCloseOthers,
}: ItemProps): ReactElement {
  const box = useRef<HTMLSpanElement>(null)
  const name = useRef<HTMLSpanElement>(null)
  // A cut name is given whole: the tip on hover and focus, the menu's head on a press. Measured as
  // the reader reaches the tab, so nothing watches the strip.
  const [cut, setCut] = useState(false)
  const [tip, setTip] = useState(false)
  const measure = (): boolean => {
    const element = name.current
    const next = element !== null && element.scrollWidth > element.clientWidth
    setCut(next)
    return next
  }
  const domId = `${scope}-${tab.id}`
  const [dragging, setDragging] = useState(false)
  const [edge, setEdge] = useState<DragEdge | null>(null)
  const pinned = tab.pinned === true
  const closable = !pinned && (!compact || active)
  const Icon = tab.icon

  useEffect(() => {
    const element = box.current
    if (element === null || compact) return
    const data = { scope, id: tab.id }
    const off = [
      drag.item({ element, data, onDrag: setDragging }),
      drag.target({ element, data: { ...data, axis: 'x' }, onHover: setEdge }),
    ]
    return () => {
      for (const cleanup of off) cleanup()
    }
  }, [scope, tab.id, compact])

  // The shown tab is brought into the strip's view however it became shown (the strip, its menu, a
  // route) and as widths settle. Only the strip scrolls, and the reader's own scroll is left alone.
  useEffect(() => {
    const element = box.current
    const list = element?.parentElement
    if (!active || !element || !list) return
    const reveal = (): void => {
      const view = list.getBoundingClientRect()
      const own = element.getBoundingClientRect()
      const left = own.left - view.left
      const right = own.right - view.right
      // the nearer edge: a tab wider than the strip shows from the side it overhangs less
      if (left < 0 && right < 0)
        list.scrollBy?.({ left: Math.max(left, right), behavior: 'instant' })
      else if (left > 0 && right > 0)
        list.scrollBy?.({ left: Math.min(left, right), behavior: 'instant' })
    }
    reveal()
    if (typeof ResizeObserver === 'undefined') return
    const sizes = new ResizeObserver(reveal)
    sizes.observe(list)
    sizes.observe(element)
    return () => sizes.disconnect()
  }, [active])

  const actions: Action[] = [
    ...(tab.actions ?? []),
    { id: 'pin', label: pinned ? labels.unpin : labels.pin, run: onPin },
    ...(pinned ? [] : [{ id: 'close', label: labels.close, run: onClose }]),
  ]
  const removed = tab.removed === true

  return (
    <span
      ref={box}
      data-id={tab.id}
      data-dragging={dragging ? '' : undefined}
      data-edge={edge ?? undefined}
      className={BOX}
    >
      <Tooltip label={tab.label} open={tip} onOpenChange={(next) => setTip(next && measure())}>
        <TabsTrigger
          value={tab.id}
          id={domId}
          data-pinned={pinned ? '' : undefined}
          data-removed={removed ? '' : undefined}
          aria-keyshortcuts={pinned ? undefined : 'Delete'}
          actions={actions}
          menuTitle={cut ? tab.label : undefined}
          onPointerDown={measure}
          onFocus={measure}
          // Capture: the menu key stops at the menu's own listener, and the width may have changed.
          onKeyDownCapture={measure}
          onCloseOthers={onCloseOthers}
          {...(tab.href !== undefined && {
            render: <AppLink href={tab.href} />,
            nativeButton: false,
          })}
          className={cn(
            // The small text step of the tree and the table; only the shown tab is medium.
            'text-sm font-normal data-active:font-medium',
            compact && 'h-11 min-w-11',
            (closable || pinned) && (compact ? 'pe-11' : 'pe-8'),
          )}
          onMouseDown={(event) => {
            // A middle press would start the browser's autoscroll before it closes the tab.
            if (event.button === 1) event.preventDefault()
          }}
          onAuxClick={(event) => {
            if (event.button !== 1 || pinned) return
            event.preventDefault()
            onClose()
          }}
          onKeyDown={(event) => {
            if (event.ctrlKey || event.metaKey) return
            if (event.key === 'Delete' && !event.altKey && !event.shiftKey) {
              if (pinned) return
              event.preventDefault()
              onClose()
              return
            }
            if (!event.altKey || event.shiftKey) return
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            // Not the roving focus of the list: Alt moves the tab, not the focus.
            event.preventDefault()
            event.stopPropagation()
            onMove(event.key === 'ArrowLeft' ? 'left' : 'right')
          }}
        >
          {Icon !== undefined && <Icon aria-hidden size={16} className="shrink-0" />}
          <span
            ref={name}
            className={cn(
              // A name of ordinary length is whole; a narrow screen keeps the tab and its close inside it.
              'max-w-[min(20rem,calc(100vw-10rem))] truncate',
              removed && 'text-muted-foreground line-through',
            )}
          >
            {tab.label}
          </span>
          {removed && <span className="sr-only">, {labels.removed}</span>}
        </TabsTrigger>
      </Tooltip>
      {pinned && (
        <svg
          viewBox="0 0 16 16"
          data-document-tab="pin"
          className="pointer-events-none absolute end-2 size-icon text-muted-foreground"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M6 2h4l-.5 4 2 2.5H4.5L6.5 6 6 2zM8 8.5V14"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {closable && (
        <Button
          // The sizes of an icon button, whose type asks for a name this hidden one must not have.
          shape="round"
          variant="ghost"
          size="sm"
          tabIndex={-1}
          aria-hidden="true"
          data-document-tab="close"
          // A press never focuses it: a hidden element must not hold the focus.
          onMouseDown={(event) => event.preventDefault()}
          onClick={onClose}
          className={cn('absolute end-1 rounded-ctrl', compact && 'end-0 size-11')}
        >
          <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
            <path
              d="M4 4l8 8M12 4l-8 8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </Button>
      )}
    </span>
  )
}
