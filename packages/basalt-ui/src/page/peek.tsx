import { Fragment, useContext, useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactElement, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import { PANEL_MAX, PanelHandle, usePanelWidth } from '../core/panel'
import { SheetToolsContext } from '../core/sheet-tools'
import { cn } from '../core/cn'
import { LeaveGuardContext, useDiscards, useLeaveGuard, usePanelGuard } from '../core/leave-guard'
import type { LeaveGuard } from '../core/leave-guard'
import { page } from '../core/messages/page'
import { useMessages } from '../core/messages/use-messages'
import type { IconComponent, RecordSequence, LinkHref } from '../core/ports'
import type { AvatarEntry } from '../ui/avatar'
import { Button } from '../ui/button'
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from '../ui/menu'
import { LeaveConfirm } from '../ui/leave-confirm'
import { Sheet, SheetContent } from '../ui/sheet'
import { PRESENTATIONS, drawerStore, presentationStore, widthStore } from './core/panel-store'
import type { Presentation } from './core/panel-store'
import type { FavoriteInput } from './contract'
import { DOCK_WIDTH } from './core/docking'
import { PageHostContext, ShellDockContext, ShellOverlayContext } from './page'
import { PeekChip, PeekWindow } from './peek-window'
import type { WindowRect } from './peek-window'
import { PresentGlyph } from './present-glyph'
import {
  PanelBody,
  PanelFooter,
  PanelHeader,
  PanelActionBar,
  PanelSteps,
  FullPageLink,
  panelKeys,
  useFocusIn,
  usePanelLabels,
} from './record-panel'
import type { PanelActions } from './record-panel'
import { useSizeClass } from './use-size-class'

/** The narrowest a peek goes: wide enough for a record's header and a line of body. */
export const PEEK_MIN = 384

/** The shortest a drawer goes: its header and a row of body. */
const DRAWER_MIN = 160
/** A drawer rests at a third of the viewport until the reader drags it. */
const DRAWER_REST = 'calc(100dvh / 3)'
/** The room a corner panel keeps from the main area's end and bottom edges. */
const CORNER_GAP = 12

export type PeekProps = {
  /** The accessible name and the visible heading: what is shown (`Issue 12`). Required. */
  title: string
  /** A short mono tag before the title (`#12`), for what the heading does not say. */
  tag?: string
  /** A glyph before the title, for what kind of record it is. */
  icon?: IconComponent
  /** A face before the title, for a person or an object; wins over `icon`. */
  avatar?: AvatarEntry
  /**
   * The record kind (`issue`): its presentation, its side width and its window's size are
   * remembered on the device per kind. Default `record`.
   */
  kind?: string
  /**
   * How a kind opens until the reader picks another in `Open as`: a form that is written in one go
   * (a mail composer) opens as a `window`, a record read beside a table as a `drawer`, a short one
   * as a `corner` panel. Default `peek`. The first `Peek` of a kind sets it.
   */
  defaultPresent?: 'peek' | 'window' | 'page' | 'drawer' | 'corner'
  /** The record's own page. Draws an `Open full page` link in the header; a plain click leaves the peek. */
  fullPage?: LinkHref
  /** Draws a star in the header that adds the record to the shell rail's Favorites; nothing outside an `AppShell`; on a phone the favorites are the rail's, behind More. */
  favorite?: FavoriteInput
  /** Escape, the close button and Back: the caller decides how the address changes (`usePeek().close`). */
  onClose: () => void
  /** Draws a button that moves the record into the shell's `Dock` (`usePeek().pin`). Not drawn on a phone. */
  onPin?: () => void
  /** The record's own actions, data like `PageBar` actions: the first two in the header, the rest in its More menu (a third alone stays inline). */
  actions?: PanelActions
  /**
   * The opener's records in its order (`usePeek().go` or a table's rows): draws previous and
   * next, disabled at the ends, and ArrowUp and ArrowDown on the panel step through them in place.
   */
  records?: RecordSequence
  /** A band under the body for a form's actions. */
  footer?: ReactNode
  /**
   * The width in px the side panel opens at, from where the app saved it; else the width the
   * reader last dragged this kind to; else the default tiers. A width past the content area is
   * clamped by CSS, so a value saved on a wide screen is safe on a narrow one.
   */
  defaultWidth?: number
  /** The width in px once the user released the pointer or pressed a key on the handle, `null` once Enter or a double click put it back at the default. Basalt also remembers it per `kind`. */
  onWidthChange?: (px: number | null) => void
  children?: ReactNode
}

type PeekStyle = CSSProperties & { '--peek-w': string }

/**
 * The side panel's width as one custom property, which the resize handle sets: the width the
 * reader chose, else 60% of the viewport between 38 and 52rem.
 */
function peekWidth(shelled: boolean, chosen: number | null): string {
  if (!shelled) return '100%'
  if (chosen !== null) return `${chosen}px`
  return `min(52rem, max(38rem, 60vw), ${PANEL_MAX})`
}

function PresentMenu({
  value,
  options = PRESENTATIONS,
  sheet = false,
  onChange,
  onMinimise,
}: {
  value: Presentation
  /** The presentations on offer: a phone has a sheet and a drawer. */
  options?: readonly Presentation[]
  /** Names `peek` a sheet, which is what it is on a phone. */
  sheet?: boolean
  onChange: (next: Presentation) => void
  onMinimise?: (() => void) | undefined
}): ReactElement {
  const t = useMessages(page)
  const label: Record<Presentation, string> = {
    peek: sheet ? t('page.presentSheet') : t('page.presentPeek'),
    window: t('page.presentWindow'),
    page: t('page.presentPage'),
    drawer: t('page.presentDrawer'),
    corner: t('page.presentCorner'),
  }
  const glyph = (p: Presentation): ReactElement => (
    <PresentGlyph of={sheet && p === 'peek' ? 'sheet' : p} />
  )
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            shape="icon"
            aria-label={t('page.openAs')}
            data-panel="present"
          />
        }
      >
        {glyph(value)}
      </MenuTrigger>
      <MenuContent align="end">
        <MenuGroup label={t('page.openAs')}>
          <MenuRadioGroup
            value={value}
            onValueChange={(next: unknown) => {
              if (PRESENTATIONS.includes(next as Presentation)) onChange(next as Presentation)
            }}
          >
            {options.map((p) => (
              <MenuRadioItem key={p} value={p} data-present={p}>
                {glyph(p)}
                <span className="me-auto">{label[p]}</span>
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuGroup>
        {onMinimise !== undefined && (
          <>
            <MenuSeparator />
            <MenuItem data-panel="minimise" onClick={onMinimise}>
              {t('page.minimise')}
            </MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
  )
}

/**
 * A record's panel, non-modal and over the page it was opened from: the page underneath stays
 * mounted and live (no scrim, nothing inert), so its scroll, filters and selection are where they
 * were when the panel closes, and another link can be clicked to swap what it shows. Focus moves in
 * when it opens and back to the opener when it closes; Escape inside it closes it (in a field the
 * first Escape only leaves the field).
 *
 * Under an `AppShell` it opens in one of five presentations, which the reader switches from the
 * header's `Open as` menu and the device remembers per `kind`: `peek`, a side panel at the end
 * edge between the header and the footer that does not scroll with the page, resized by a handle on
 * its start edge (pointer, or ArrowLeft and ArrowRight on the focused handle; Home and End for the
 * narrowest and the widest, Enter or a double click to reset), the width remembered per kind. Where
 * the page keeps its floor width beside it (the shell's dock rule, the `Dock`'s room test) it docks
 * at the dock's width and narrows main, so the table it was opened from stays in view; with less
 * room it covers main at the wider default;
 * `window`, a floating window above every shell panel, dragged by its header and resized from its
 * edges and corners, which minimises to a chip in the corner; `page`, which covers main and
 * the aside; `drawer`, a short panel at the foot of main, a third of it tall, whose top edge drags
 * (or ArrowUp and ArrowDown on the focused handle) up to the whole of main, the rows above stay live and
 * scroll clear of it; and `corner`, a small panel 26rem wide at the bottom end corner of main, as tall
 * as its record up to 60% of main and never over the page bar, the page behind live. A page that
 * scrolls gets room to scroll its last rows clear of the drawer or the corner panel; a `fill` page keeps
 * its geometry under a corner panel. Without a shell it is a block in flow. On a phone it is a bottom
 * `Sheet`: the scrim and one rest at its content's height, or, as a `drawer` or a `corner`, no scrim, a
 * first rest at a third of the screen and a drag to full for a record taller than that.
 *
 * Unsaved edits are guarded: while a basalt form in the body (`useAppForm`, `FormFooter`) differs
 * from its defaults, close, Escape, previous and next, the pin, `Open as` and minimise first ask
 * `Discard unsaved changes?`, and so do `usePeek`'s own Escape and a link to another record. After
 * Discard the body mounts anew, so one without a `key` drops the text too. A link or Back that leaves
 * the page is the router's to block: a body that also holds `useUnsavedGuard` (`basalt-ui/router`) is
 * asked once.
 *
 * The header is the one panel anatomy `Dock`, `PageAside` and a right `Sheet` share: `icon` or
 * `avatar`, `tag` and `title`, previous and next from `records`, the record's typed `actions`,
 * the full-page link, the pin, `Open as` and close; `footer` adds a band under the body. One peek
 * at a time: a peek covers a docked `Dock` and `PageAside`, a window floats above them. It draws
 * no address and binds no window keys: `usePeek` from `basalt-ui/router` owns the `?peek=`
 * address, the click handler, history and Escape outside the panel, and hands it `onClose`.
 *
 * @useWhen a plain click on a record link or a table row should show the record beside a list or a graph without leaving it (master-detail with the list kept live)
 * @neverWhen the choice is a yes or no (a `Dialog`), a form edited beside the page that should block it (a `Sheet`), or a page's own inspector docked beside its content (`PageAside`)
 * @instead PageAside, Dock, Dialog
 *
 * @example
 * const peek = usePeek({ field: globals.field.peek, kinds: { issue: '/issues/$id' } })
 * {peek.open && (
 *   <Peek
 *     kind="issue"
 *     title={`Issue ${peek.open.id}`}
 *     fullPage={peek.fullPage ?? undefined}
 *     records={{ ids: issueIds, id: peek.open.id, onStep: peek.go }}
 *     onClose={peek.close}
 *   >
 *     <IssueView id={peek.open.id} />
 *   </Peek>
 * )}
 */
export function Peek(props: PeekProps): ReactElement | null {
  const host = useContext(PageHostContext)
  const sizeClass = useSizeClass()
  // A table that asks before its row switches hands its guard down, so one question covers both.
  const { guard, owned } = useLeaveGuard({ share: true })
  usePanelGuard('peek', guard, owned)
  const { onClose, onPin, records, children } = props
  const discards = useDiscards(guard)
  const guarded: PeekProps = {
    ...props,
    children: <Fragment key={discards}>{children}</Fragment>,
    onClose: () => guard.request(onClose),
    ...(onPin !== undefined && { onPin: () => guard.request(onPin) }),
    ...(records !== undefined && {
      records: {
        ids: records.ids,
        id: records.id,
        onStep: (id: string) => guard.request(() => records.onStep(id)),
      },
    }),
  }
  return (
    <LeaveGuardContext value={guard}>
      {host !== null && sizeClass === 'compact' ? (
        <PeekSheet {...guarded} guard={guard} />
      ) : (
        <PeekPanel {...guarded} guard={guard} shelled={host !== null} />
      )}
      <LeaveConfirm guard={guard} />
    </LeaveGuardContext>
  )
}

/**
 * The phone's presentation: a bottom sheet, closing it is the peek's close. A kind the reader opens
 * as a `drawer` or a `corner` panel is a drawer instead: no scrim, the page behind stays live, it rests at a third of the
 * screen when its record is taller than that and drags to full.
 */
function PeekSheet({
  title,
  tag,
  kind = 'record',
  defaultPresent = 'peek',
  fullPage,
  records,
  actions,
  footer,
  onClose,
  children,
  guard,
}: PeekProps & { guard: LeaveGuard }): ReactElement {
  const [stored, setPresent] = presentationStore(kind, defaultPresent).useValue()
  const drawer = stored === 'drawer' || stored === 'corner'
  return (
    <Sheet
      open
      present="bottom"
      {...(drawer && { modeless: true, snapPoints: ['third', 'full'] as const })}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <SheetToolsContext
        value={
          <>
            {records !== undefined && <PanelSteps records={records} />}
            {actions !== undefined && <PanelActionBar actions={actions} />}
            {fullPage !== undefined && <FullPageLink href={fullPage} />}
            <PresentMenu
              sheet
              options={['peek', 'drawer']}
              value={drawer ? 'drawer' : 'peek'}
              onChange={(next) => {
                if (next !== (drawer ? 'drawer' : 'peek')) guard.request(() => setPresent(next))
              }}
            />
          </>
        }
      >
        <SheetContent
          title={title}
          tag={tag}
          footer={footer}
          data-present={drawer ? 'drawer' : 'sheet'}
        >
          {children}
        </SheetContent>
      </SheetToolsContext>
    </Sheet>
  )
}

/**
 * Keeps the foot of main clear of a panel lying over it: its height (plus `gap`, the room it floats
 * above the edge) as `--basalt-shell-drawer-h` on the surface, which `ShellMain` pads its scrollport by, so
 * the last row scrolls above the panel.
 */
function DrawerReserve({
  surface,
  panel,
  gap = 0,
}: {
  surface: HTMLElement
  panel: { current: HTMLElement | null }
  gap?: number
}): null {
  useEffect(() => {
    const el = panel.current
    if (el === null) return undefined
    const write = (): void =>
      surface.style.setProperty('--basalt-shell-drawer-h', `${el.offsetHeight + gap}px`)
    write()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(write)
    observer?.observe(el)
    return () => {
      observer?.disconnect()
      surface.style.removeProperty('--basalt-shell-drawer-h')
    }
  }, [surface, panel, gap])
  return null
}

/** The room a drawer may grow into: the whole of main, what the shell calls the work area. */
function drawerRoom(surface: HTMLElement): number {
  return (
    surface.querySelector<HTMLElement>('[data-slot="shell-main"]')?.clientHeight ??
    window.innerHeight
  )
}

function PeekPanel({
  title,
  tag,
  icon,
  avatar,
  kind = 'record',
  defaultPresent = 'peek',
  fullPage,
  favorite,
  onClose,
  onPin,
  actions,
  records,
  footer,
  defaultWidth,
  onWidthChange,
  children,
  shelled,
  guard,
}: PeekProps & { shelled: boolean; guard: LeaveGuard }): ReactElement | null {
  const labels = usePanelLabels()
  const t = useMessages(page)
  const slot = useContext(ShellOverlayContext)
  const dock = useContext(ShellDockContext)
  const sizeClass = useSizeClass()
  const dockId = useId()
  const node = useRef<HTMLElement | null>(null)
  const [stored, setPresent] = presentationStore(kind, defaultPresent).useValue()
  const [minimised, setMinimised] = useState(false)
  // Where the window was dragged to, so a restore from the chip brings it back there.
  const [placedAt, setPlacedAt] = useState<WindowRect | null>(null)
  const width = usePanelWidth({
    store: widthStore(`peek:${kind}`),
    name: `peek:${kind}`,
    min: PEEK_MIN,
    saved: defaultWidth,
    onWidthChange,
  })
  // The drawer's height is the same kind of value as a width: dragged, then remembered per kind.
  const height = usePanelWidth({
    store: drawerStore(kind),
    name: `peek-drawer:${kind}`,
    min: DRAWER_MIN,
  })
  // Under a shell the panel waits for the region to mount: a frame later than the first commit.
  const ready = !shelled || slot !== null
  const surface = slot?.closest<HTMLElement>('[data-slot="shell-surface"]') ?? null
  const present: Presentation = !shelled
    ? 'peek'
    : (stored === 'page' || stored === 'drawer' || stored === 'corner') && surface === null
      ? 'peek'
      : stored
  const shown = present === 'window' && minimised ? 'chip' : present
  // The side panel claims the shell's dock region: with room for the page beside it (the shell's
  // dock rule) it docks at the end edge and narrows main instead of covering it; without, it
  // overlays main from the same region. It sits in the region either way, so crossing the width
  // never remounts the record.
  const dockRegion = dock?.slot ?? null
  const dockable = shelled && present === 'peek' && sizeClass !== 'compact' && dockRegion !== null
  const dockedPx = width.width ?? DOCK_WIDTH
  const claimDock = dock?.claim
  const setDockWidth = dock?.setWidth
  useIsomorphicLayoutEffect(
    () => (dockable ? claimDock?.(dockId) : undefined),
    [dockable, claimDock, dockId],
  )
  useIsomorphicLayoutEffect(
    () => (dockable ? setDockWidth?.(dockedPx) : undefined),
    [dockable, setDockWidth, dockedPx],
  )
  const docked = dockable && dock?.docked === true
  useFocusIn(node, ready, shown)
  if (!ready) return null

  const attach = (el: HTMLElement | null): void => {
    node.current = el
  }
  const keys = (event: KeyboardEvent<HTMLElement>): void => panelKeys(event, { onClose, records })
  const menu = shelled ? (
    <PresentMenu
      value={present}
      onChange={(next) => {
        const pick = (): void => {
          setMinimised(false)
          setPresent(next)
        }
        if (next === present) pick()
        else guard.request(pick)
      }}
      onMinimise={present === 'window' ? () => guard.request(() => setMinimised(true)) : undefined}
    />
  ) : undefined
  const header = (extra?: { onPointerDown?: (event: PointerEvent<HTMLElement>) => void }) => (
    <PanelHeader
      title={title}
      tag={tag}
      icon={icon}
      avatar={avatar}
      records={records}
      actions={actions}
      fullPage={fullPage}
      favorite={favorite}
      onPin={onPin}
      menu={menu}
      onClose={onClose}
      closeLabel={labels.close}
      onPointerDown={extra?.onPointerDown}
    />
  )
  const body = (
    <>
      <PanelBody>{children}</PanelBody>
      <PanelFooter>{footer}</PanelFooter>
    </>
  )

  if (shown === 'chip') {
    return createPortal(
      <PeekChip
        title={title}
        tag={tag}
        chipRef={attach}
        onKeyDown={keys}
        onRestore={() => setMinimised(false)}
        onClose={onClose}
      />,
      document.body,
    )
  }

  if (present === 'window') {
    return createPortal(
      <PeekWindow
        kind={kind}
        title={title}
        panelRef={attach}
        onKeyDown={keys}
        header={(drag) => header({ onPointerDown: drag })}
        from={placedAt}
        onPlaced={setPlacedAt}
      >
        {body}
      </PeekWindow>,
      document.body,
    )
  }

  if (present === 'page' && surface !== null) {
    return createPortal(
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape and the step keys bubble from the controls inside; the panel itself takes no input
      <dialog
        ref={attach}
        open
        aria-label={title}
        tabIndex={-1}
        data-slot="peek"
        data-present="page"
        onKeyDown={keys}
        // The surface is a grid: an absolute child placed on its main and aside tracks is sized by them.
        style={{ gridColumn: 'main-start / aside-end', gridRow: 'main' }}
        className={cn(
          'absolute inset-0 z-panel m-0 flex h-auto max-h-none w-auto max-w-none flex-col border-0 bg-card p-0 text-foreground outline-none',
          'transition-opacity duration-slow ease-standard starting:opacity-0 motion-reduce:transition-none',
        )}
      >
        {header()}
        {body}
      </dialog>,
      surface,
    )
  }

  if (present === 'drawer' && surface !== null) {
    const drawerStyle: CSSProperties & { '--peek-drawer-h': string } = {
      // The surface is a grid: an absolute child placed on its main track sits on the foot of it.
      gridColumn: 'main-start / main-end',
      gridRow: 'main',
      '--peek-drawer-h': height.width !== null ? `${height.width}px` : DRAWER_REST,
    }
    return createPortal(
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape and the step keys bubble from the controls inside; the panel itself takes no input
      <dialog
        ref={attach}
        open
        aria-label={title}
        tabIndex={-1}
        data-slot="peek"
        data-present="drawer"
        onKeyDown={keys}
        style={drawerStyle}
        className={cn(
          'absolute inset-x-0 bottom-0 z-panel m-0 flex h-(--peek-drawer-h) max-h-full w-auto max-w-none min-w-0 flex-col border-0 border-t border-border bg-popover p-0 text-popover-foreground shadow-overlay outline-none',
          'transition-[translate,opacity] duration-slow ease-standard starting:translate-y-8 starting:opacity-0 motion-reduce:transition-none',
        )}
      >
        <PanelHandle
          edge="top"
          panel={node}
          min={DRAWER_MIN}
          slot="peek-handle"
          label={t('page.resizeDrawer')}
          limit={() => drawerRoom(surface)}
          onResize={height.resize}
          onCommit={height.commit}
        />
        <DrawerReserve surface={surface} panel={node} />
        {header()}
        {body}
      </dialog>,
      surface,
    )
  }

  if (present === 'corner' && surface !== null) {
    return createPortal(
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape and the step keys bubble from the controls inside; the panel itself takes no input
      <dialog
        ref={attach}
        open
        aria-label={title}
        tabIndex={-1}
        data-slot="peek"
        data-present="corner"
        onKeyDown={keys}
        // Placed against main's track: the bottom end corner of the content area, clear of the aside.
        style={{ gridColumn: 'main-start / main-end', gridRow: 'main' }}
        className={cn(
          'absolute start-auto end-3 top-auto bottom-3 z-panel m-0 flex h-auto max-h-[min(60%,calc(100%-6rem))] w-104 max-w-[calc(100%-1.5rem)] min-w-0 flex-col overflow-hidden rounded-card border border-border bg-popover p-0 text-popover-foreground shadow-overlay outline-none',
          'transition-[translate,opacity] duration-slow ease-standard starting:translate-y-4 starting:opacity-0 motion-reduce:transition-none',
        )}
      >
        {/* A fill page's table keeps its height: the panel floats over its corner. */}
        {surface.querySelector('[data-slot="page"][data-fill]') === null && (
          <DrawerReserve surface={surface} panel={node} gap={CORNER_GAP} />
        )}
        {header()}
        {body}
      </dialog>,
      surface,
    )
  }

  const style: PeekStyle = {
    '--peek-w': docked ? `${dockedPx}px` : peekWidth(shelled, width.width),
    ...(shelled && { maxWidth: PANEL_MAX }),
  }
  const side = (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape and the step keys bubble from the controls inside; the panel itself takes no input
    <dialog
      ref={attach}
      open
      aria-label={title}
      tabIndex={-1}
      data-slot="peek"
      data-present="peek"
      data-state={dockable ? (docked ? 'docked' : 'overlay') : undefined}
      onKeyDown={keys}
      style={style}
      className={cn(
        'm-0 flex h-full max-h-none w-(--peek-w) min-w-0 flex-col border-0 bg-popover p-0 text-popover-foreground outline-none',
        'transition-[translate,opacity] duration-slow ease-standard starting:translate-x-8 starting:opacity-0 motion-reduce:transition-none',
        // In the shell the region is zero wide, so a percentage cap would cap the panel at nothing, and the
        // dialog's own `inset-inline-start: 0` must give way to the end edge. It meets the surface's end
        // edge, whose corners clip it, and draws a hairline and a shadow on its free side.
        shelled
          ? cn(
              'absolute inset-y-0 start-auto end-0 z-panel border-s border-border',
              docked ? 'bg-surface' : 'shadow-overlay',
            )
          : 'max-w-full',
      )}
    >
      {shelled && (
        <PanelHandle
          panel={node}
          min={PEEK_MIN}
          slot="peek-handle"
          label={labels.resize}
          onResize={width.resize}
          onCommit={width.commit}
        />
      )}
      {header()}
      {body}
    </dialog>
  )
  if (dockable) return createPortal(side, dockRegion)
  return shelled && slot !== null ? createPortal(side, slot) : side
}
