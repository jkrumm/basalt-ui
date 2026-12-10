import { Fragment, useId, useRef, useState } from 'react'
import type { KeyboardEvent, ReactElement, ReactNode, RefObject } from 'react'
import { focusLost } from '../common/focus'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import { cn, vars } from '../core/cn'
import { PANEL_BODY, PanelHandle, usePanelWidth } from '../core/panel'
import type { IconComponent } from '../core/ports'
import { useControl } from '../core/use-control'
import type { ValueHandle } from '../core/use-control'
import { useFormat } from '../core/format'
import { cubicBezier, MOTION_DURATION_MS, MOTION_EASE_STANDARD } from '../tokens/motion'
import { CountBadge } from '../ui/badge'
import type { OverlayPresent } from '../ui/overlay-presenter'
import { ScrollArea } from '../ui/scroll-area'
import { Sheet, SheetContent } from '../ui/sheet'
import { Toolbar, ToolbarButton } from '../ui/toolbar'
import { RichTooltip } from '../ui/tooltip'
import { MAIN_MIN_WIDTH, resolveAsideDocking } from './core/docking'
import { widthStore } from './core/panel-store'
import { PanelHeader, panelKeys, usePanelLabels } from './record-panel'
import { useSizeClass } from './use-size-class'

/** The rail's own column (`w-14`), the widths a panel opens at and may take, and the room that docks it. */
const RAIL = 56
const WIDTH = 400
const MIN = 320
const MAX = 560
const DOCKS_FROM = 1280

/** A count, a count or a dot with its own words; `0` and `dot: false` draw nothing. */
export type PanelRailBadge =
  | number
  | { count: number; label: string }
  | { dot: boolean; label: string }

export type RailPanel = {
  /** What the handle holds while the panel is open. `''` is none, so never an id. */
  id: string
  /** The button's accessible name, its tip and the panel's heading. */
  label: string
  /** One line in the button's tip. */
  description?: string
  /** The rail button's glyph. A panel without one has no button: the app opens it (a help button). */
  icon?: IconComponent
  /** What the button has to count; its words describe the button. */
  badge?: PanelRailBadge
  /** The key in the tip (`P`). The app binds it (`defineCommands`) and sets the handle. */
  shortcut?: string
  render: () => ReactNode
}

/** The open panel's id, `''` for none: a string `field`, a `persisted` store or `useRailLink`'s handle. */
export type PanelRailState = ValueHandle<readonly [string, (next: string) => void]>

export type PanelRailProps = {
  panels: readonly RailPanel[]
  state: PanelRailState
  /** The rail's accessible name. */
  'aria-label': string
  /**
   * The screen's own top bar. It sticks to the top of the window and is measured, and the rail and
   * the panel are the window's height less it. A bar that scrolls away belongs in `children`.
   */
  header?: ReactNode
  /** The screen beside the rail: a centred surface (a table, a canvas), which slides as a panel pushes it. */
  children: ReactNode
  /**
   * `auto` draws no rail below the `medium` size class and hands the open panel to a bottom sheet
   * (the app brings the phone's own controls); `popup` (the rail) and `sheet` force one, for an app
   * with its own break.
   */
  present?: OverlayPresent
  /** Escape inside the panel calls this and the panel stays; without it Escape closes the panel. */
  onEscape?: () => void
}

/** Runs `keyframes` on the standard spring, as `--basalt-spring` says it; `false` under reduced motion. */
function spring(element: Element | null, keyframes: Keyframe[]): boolean {
  if (element === null || typeof element.animate !== 'function') return false
  const value = getComputedStyle(element).getPropertyValue('--basalt-spring').trim()
  // A minifier or an app's own sheet may write the duration in seconds.
  const duration = Number.parseFloat(value) * (/^[\d.]+ms/.test(value) ? 1 : 1000)
  if (!(duration > 0)) return false
  element.animate(keyframes, { duration, easing: value.slice(value.indexOf(' ') + 1) })
  return true
}

/** A fade, which moves nothing and so stays under reduced motion. `undefined` where nothing animates. */
function fade(element: Element | null, from: 0 | 1): Animation | undefined {
  if (element === null || typeof element.animate !== 'function') return undefined
  return element.animate([{ opacity: from }, { opacity: 1 - from }], {
    duration: MOTION_DURATION_MS.fast,
    easing: cubicBezier(MOTION_EASE_STANDARD),
    fill: 'forwards',
  })
}

/** `element`'s measure, again whenever its box changes; `0` before it is measured. */
function useMeasure(
  ref: RefObject<HTMLElement | null>,
  side: 'clientWidth' | 'offsetHeight',
): number {
  const [size, setSize] = useState(0)
  useIsomorphicLayoutEffect(() => {
    const element = ref.current
    if (element === null) return undefined
    const read = (): void => setSize(element[side])
    read()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(read)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, side])
  return size
}

/**
 * A rail's handle with a route's `?panel=` over it: the link opens its panel for this visit and
 * stores nothing, until the reader picks one or the link changes; a link that names no panel is
 * none.
 *
 * @useWhen a `PanelRail` that remembers its panel on the device also opens from a link
 * @neverWhen the open panel lives in the address itself: pass the URL `field` as `state`
 * @instead PanelRail
 *
 * @example
 * const state = useRailLink(prefs.field.panel, search.panel, panels)
 * return <PanelRail aria-label="Panels" panels={panels} state={state}>{table}</PanelRail>
 */
export function useRailLink(
  state: PanelRailState,
  link: string | null | undefined,
  panels: readonly RailPanel[],
): PanelRailState {
  const [stored, setStored] = useControl(state)
  const [pick, setPick] = useState({ link, made: false })
  if (pick.link !== link) setPick({ link, made: false })
  const picked = pick.made && pick.link === link
  const linked = picked ? undefined : panels.find((panel) => panel.id === link)?.id
  const open = linked ?? stored
  const set = (next: string): void => {
    setPick({ link, made: true })
    setStored(next)
  }
  return { useValue: () => [open, set] }
}

function RailBadge({ id, badge }: { id: string; badge: PanelRailBadge }): ReactElement {
  const format = useFormat()
  const dot = typeof badge === 'object' && 'dot' in badge
  const count = typeof badge === 'number' ? badge : 'count' in badge ? badge.count : 0
  const label = typeof badge === 'number' ? format.number(badge) : badge.label
  return (
    <span data-slot="panel-rail-badge" className="pointer-events-none">
      {dot ? (
        <span
          aria-hidden="true"
          className="absolute end-0 top-0 size-2 rounded-full bg-brand animate-enter-item"
        />
      ) : (
        // Off the glyph's corner, on the rail's ground: the chip's own fill is see-through.
        <span
          key={count}
          className="absolute -end-2 -top-1.5 rounded-full bg-background animate-enter-item"
        >
          <CountBadge count={count} aria-hidden="true" />
        </span>
      )}
      <span id={id} className="sr-only">
        {label}
      </span>
    </span>
  )
}

const counts = (badge: PanelRailBadge | undefined): badge is PanelRailBadge => {
  if (badge === undefined) return false
  if (typeof badge === 'number') return badge > 0
  return 'dot' in badge ? badge.dot : badge.count > 0
}

/** One button: its tip, the marker while its panel is open, and its badge beside it. */
function RailButton({
  panel: { id, label, description, shortcut, icon: Icon, badge },
  pressed,
  marker,
  register,
  onPress,
}: {
  panel: RailPanel & { icon: IconComponent }
  pressed: boolean
  marker: RefObject<HTMLSpanElement | null>
  register: (element: HTMLElement | null) => void
  onPress: () => void
}): ReactElement {
  const described = useId()
  const counted = counts(badge)
  return (
    <span className="relative flex justify-center">
      <RichTooltip
        title={label}
        side="inline-start"
        {...(description !== undefined && { description })}
        {...(shortcut !== undefined && { shortcut })}
      >
        <ToolbarButton
          ref={register}
          shape="icon"
          variant="ghost"
          aria-label={label}
          aria-pressed={pressed}
          {...(shortcut !== undefined && { 'aria-keyshortcuts': shortcut })}
          {...(counted && { 'aria-describedby': described })}
          data-panel={id}
          className="relative"
          onClick={onPress}
        >
          {pressed && (
            <span
              ref={marker}
              aria-hidden="true"
              data-slot="panel-rail-marker"
              className="absolute inset-0 rounded-ctrl bg-selected"
            />
          )}
          <Icon className="relative size-icon" aria-hidden="true" />
        </ToolbarButton>
      </RichTooltip>
      {counted && <RailBadge id={described} badge={badge} />}
    </span>
  )
}

/**
 * The frame of a screen with a rail: an icon strip at the end edge, one panel at a time beside it,
 * and the screen between. A panel is 400 px wide; a handle on its start edge takes it from 320 to
 * 560 px (arrows, Home, End; Enter or a double click resets), always leaving the screen 720 px, and
 * the device remembers the width. From a room of 1280 px the panel pushes the screen, which is laid
 * out once at its new width and slides there on the standard spring while the panel slides in from
 * the rail; below it the panel floats over the screen. Under reduced motion the panel only fades.
 * The marker slides between the buttons, a switch cross-fades the content and starts it at its top,
 * and Escape inside the panel closes it, back to its button (in a field the first Escape only leaves
 * the field). Below the `medium` size class there is no rail and the open panel is a bottom sheet.
 * The page scrolls; the rail and the panel stay in the window. The screen's bar goes in `header`,
 * which sticks: the panel is the window less the bar, so its body ends at the window's edge and
 * never lies under it. Open panels from elsewhere through the same handle (`useControl(state)`).
 * Its named consumer is the free-planning-poker room.
 *
 * @useWhen a screen with its own frame keeps several tools one at a time beside a centred surface (a room's table, a canvas), each behind an icon
 * @neverWhen the screen sits in `AppShell` or a page has one inspector (`PageAside`), the panel shows a record (`Peek`, `Dock`)
 * @instead PageAside, Dock, Peek
 *
 * @example
 * const state = prefs.field.panel // field.string('', { url: false, persist: true })
 *
 * <PanelRail
 *   aria-label="Panels"
 *   header={<RoomBar />}
 *   state={state}
 *   panels={[
 *     { id: 'people', label: 'People', icon: Users, shortcut: 'P', badge: 3, render: () => <People /> },
 *     { id: 'topics', label: 'Topics', icon: ListTodo, render: () => <Topics /> },
 *   ]}
 * >
 *   <Table />
 * </PanelRail>
 */
export function PanelRail({
  panels,
  state,
  header,
  children,
  present,
  onEscape,
  'aria-label': name,
}: PanelRailProps): ReactElement {
  const [value, set] = useControl(state)
  const labels = usePanelLabels()
  const sizeClass = useSizeClass()
  const sheet = present === 'sheet' || (present !== 'popup' && sizeClass === 'compact')
  const active = panels.find((panel) => panel.id === value)
  const open = active?.id ?? ''

  const bar = useRef<HTMLDivElement>(null)
  const row = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const entering = useRef<HTMLDivElement>(null)
  const exiting = useRef<HTMLDivElement>(null)
  const marker = useRef<HTMLSpanElement>(null)
  const buttons = useRef(new Map<string, HTMLElement>())
  const opener = useRef<Element | null>(null)
  const barHeight = useMeasure(bar, 'offsetHeight')
  const container = useMeasure(row, 'clientWidth')

  const width = usePanelWidth({ store: widthStore('rail'), name: 'rail', min: MIN })
  // A room not measured yet counts as wide.
  const widest =
    container === 0 ? MAX : Math.min(Math.max(container - RAIL - MAIN_MIN_WIDTH, MIN), MAX)
  const px = Math.min(width.width ?? WIDTH, widest)
  const { docks } = resolveAsideDocking({
    claimed: true,
    folded: open === '',
    sizeClass,
    roomToDock: container === 0 || container >= DOCKS_FROM,
    asideWidth: px,
    asideRailWidth: RAIL,
  })
  const pushed = open !== '' && docks && !sheet ? px : 0

  // The content a switch fades out stays mounted under its key until it has faded; a sheet keeps
  // the panel it is closing.
  const [held, setHeld] = useState({ id: open, leaving: '' })
  if (open !== held.id) {
    const switched = open !== '' && held.id !== ''
    setHeld({ id: open, leaving: switched && !sheet ? held.id : '' })
  }
  const [last, setLast] = useState(open)
  if (open !== '' && open !== last) setLast(open)

  // An opening or a close: the screen moves from where its centre stood and the panel in from the
  // rail. A switch moves neither: only the marker slides, from the button it stood on.
  const was = useRef({ open, pushed })
  useIsomorphicLayoutEffect(() => {
    const before = was.current
    was.current = { open, pushed }
    const from = buttons.current.get(before.open)
    const to = buttons.current.get(open)
    if (from !== undefined && to !== undefined && from !== to) {
      const dy = from.getBoundingClientRect().top - to.getBoundingClientRect().top
      spring(marker.current, [{ translate: `0 ${dy}px` }, { translate: '0 0' }])
    }
    if ((before.open === '') === (open === '')) return
    if (open !== '') opener.current = document.activeElement
    const side = row.current !== null && getComputedStyle(row.current).direction === 'rtl' ? -1 : 1
    const delta = (pushed - before.pushed) / 2
    if (delta !== 0)
      spring(surface.current, [{ translate: `${side * delta}px 0` }, { translate: '0 0' }])
    if (open === '') return
    const slid = spring(box.current, [{ translate: `${side * 100}% 0` }, { translate: '0 0' }])
    if (!slid) fade(box.current, 0)
  }, [open, pushed])

  // Another panel starts at its top, and the two contents cross-fade.
  useIsomorphicLayoutEffect(() => {
    if (scroll.current !== null) scroll.current.scrollTop = 0
    if (held.leaving === '') return
    fade(entering.current, 0)
    const out = fade(exiting.current, 1)
    const drop = (): void => setHeld((now) => ({ ...now, leaving: '' }))
    if (out === undefined) drop()
    else out.onfinish = drop
  }, [held.id, held.leaving])

  const close = (): void => {
    if (box.current?.contains(document.activeElement) === true) {
      const back = buttons.current.get(open) ?? opener.current
      if (back instanceof HTMLElement) back.focus()
    }
    set('')
  }

  const keys = (event: KeyboardEvent<HTMLElement>): void => {
    // A popup the panel opened bubbles here from its portal: its keys are its own.
    if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return
    if (onEscape === undefined) {
      panelKeys(event, { onClose: close })
      // Out of a field, focus stays in the panel, so the next Escape closes it.
      if (event.key === 'Escape' && focusLost()) event.currentTarget.focus()
      return
    }
    if (event.key !== 'Escape' || event.defaultPrevented) return
    event.preventDefault()
    event.stopPropagation()
    onEscape()
  }

  const closing = panels.find((panel) => panel.id === last)
  const leaving = panels.find((panel) => panel.id === held.leaving)

  return (
    <div data-slot="panel-rail" className="flex min-h-dvh flex-col">
      <div ref={bar} className="sticky top-0 z-bar">
        {header}
      </div>
      {/* Isolated, so the panel's and the rail's layers stay under the bar's; clipped, so a panel that
          slides in from the rail never widens the page. */}
      <div
        ref={row}
        className="relative isolate flex flex-1 overflow-x-clip"
        style={vars({
          '--basalt-rail-top': `${barHeight}px`,
          '--basalt-rail-h': `calc(100dvh - ${barHeight}px)`,
        })}
      >
        <div className="relative flex min-w-0 flex-1 flex-col">
          <div ref={surface} className="flex flex-1 flex-col">
            {children}
          </div>
        </div>
        {!sheet && (
          // Before the panel in the page, so Tab goes from a button into the panel it opened, and
          // drawn after it, at the edge.
          <div
            data-slot="panel-rail-strip"
            className="relative z-chrome order-last w-14 shrink-0 border-s border-border bg-background"
          >
            <div className="sticky top-(--basalt-rail-top) flex justify-center py-2">
              <Toolbar aria-label={name} orientation="vertical">
                {panels.map((panel) => {
                  const { icon } = panel
                  if (icon === undefined) return null
                  return (
                    <RailButton
                      key={panel.id}
                      panel={{ ...panel, icon }}
                      pressed={panel.id === open}
                      marker={marker}
                      register={(element) => {
                        if (element === null) buttons.current.delete(panel.id)
                        else buttons.current.set(panel.id, element)
                      }}
                      onPress={() => set(panel.id === open ? '' : panel.id)}
                    />
                  )
                })}
              </Toolbar>
            </div>
          </div>
        )}
        {!sheet && active !== undefined && (
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape bubbles from the controls inside; the landmark itself takes no input
          <aside
            ref={box}
            tabIndex={-1}
            aria-label={active.label}
            data-slot="panel-rail-panel"
            data-panel={active.id}
            data-state={docks ? 'docked' : 'overlay'}
            onKeyDown={keys}
            style={vars({
              '--basalt-rail-panel-w': `${px}px`,
              '--basalt-rail-panel-max': `${widest}px`,
            })}
            className={cn(
              'w-(--basalt-rail-panel-w) max-w-(--basalt-rail-panel-max) border-s border-border bg-background text-foreground outline-none',
              docks ? 'shrink-0' : 'absolute inset-y-0 end-14 z-panel shadow-overlay',
            )}
          >
            <div className="sticky top-(--basalt-rail-top) flex h-(--basalt-rail-h) flex-col">
              {/* A room with nothing to resize has no handle: its one width is the room's, not the
                  reader's, so no key or double click there touches the remembered one. */}
              {widest > MIN && (
                <PanelHandle
                  panel={box}
                  min={MIN}
                  label={labels.resize}
                  onResize={width.resize}
                  onCommit={width.commit}
                />
              )}
              <PanelHeader title={active.label} onClose={close} closeLabel={labels.close} />
              <ScrollArea ref={scroll} className={PANEL_BODY}>
                <div className="relative">
                  {leaving !== undefined && (
                    <div
                      key={leaving.id}
                      ref={exiting}
                      inert
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0"
                    >
                      {leaving.render()}
                    </div>
                  )}
                  <div key={active.id} ref={entering}>
                    {active.render()}
                  </div>
                </div>
              </ScrollArea>
            </div>
          </aside>
        )}
      </div>
      {sheet && (
        <Sheet
          open={active !== undefined}
          present="bottom"
          snapPoints={['half', 'full']}
          onOpenChange={(next) => {
            if (!next) set('')
          }}
        >
          {closing !== undefined && (
            <SheetContent title={closing.label}>
              <Fragment key={closing.id}>{closing.render()}</Fragment>
            </SheetContent>
          )}
        </Sheet>
      )}
    </div>
  )
}
