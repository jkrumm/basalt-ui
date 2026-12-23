import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent, ReactElement, ReactNode, RefObject } from 'react'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import type { DataAttributes } from '../common/props'
import { cn, vars } from '../core/cn'
import type { IconComponent } from '../core/ports'
import { chunk, useChunk } from '../core/use-chunk'
import { useControl } from '../core/use-control'
import type { ValueHandle } from '../core/use-control'
import type { OverlayPresent } from '../ui/overlay-presenter'
import { MAIN_MIN_WIDTH, resolveAsideDocking } from './core/docking'
import { useSizeClass } from './use-size-class'

/**
 * What the frame draws after the first paint, each a chunk of its own: the strip and the open panel
 * above the medium size class, the sheet below it. Exported for this part's tests, not from the barrel.
 */
export const RAIL_CHROME = chunk(() => import('./panel-rail-chrome'))
export const RAIL_SHEET = chunk(() => import('./panel-rail-sheet'))

/** The rail's own column (`w-14`), the widths a panel opens at and may take, and the room that docks it. */
const RAIL = 56
const WIDTH = 400
const MIN = 320
const MAX = 560
const DOCKS_FROM = 1280
const never = (): (() => void) => () => {}
const unread = (): null => null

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
  /** The button's `data-*` attributes, for a test or an app's own selector. */
  buttonAttributes?: DataAttributes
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
  /**
   * A chunk the rail needs did not arrive (the strip's buttons, the panel's content or the phone's
   * sheet), so its place stays empty: say so and offer a reload, which a browser may need before it
   * fetches the file again. Given this, the rejection is handled: report `error` here. It can run
   * again when the rail changes between strip and sheet.
   */
  onPartFailure?: (error: unknown) => void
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
 * What loads before the first paint is the frame: the bar, the screen, the strip's column and the
 * panel's box. The buttons, the panel's header, handle and body and the phone's sheet are chunks that
 * follow it, so `panels` may be `[]` first: a remembered panel does not slide in when the list
 * arrives. A chunk that does not arrive leaves its place empty and reaches `onPartFailure`. The row around the screen sets `--basalt-rail-top` (the bar's height) and
 * `--basalt-rail-h` (the window less the bar), so `children` never measures the bar again. Stable
 * hooks: `RailPanel.buttonAttributes` and the `data-slot`s `panel-rail-strip`, `panel-rail-panel`,
 * `panel-rail-title`, `panel-rail-close` and `panel-rail-badge`.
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
  onPartFailure,
  'aria-label': name,
}: PanelRailProps): ReactElement {
  const [value, set] = useControl(state)
  const sizeClass = useSizeClass()
  const sheet = present === 'sheet' || (present !== 'popup' && sizeClass === 'compact')
  const active = panels.find((panel) => panel.id === value)
  const open = active?.id ?? ''
  const chrome = useChunk(RAIL_CHROME, !sheet)
  const bottom = useChunk(RAIL_SHEET, sheet)
  // The handler of the moment the fetch fails; with none the rejection stays unhandled.
  const fail = useEffectEvent((error: unknown): void => {
    if (onPartFailure === undefined) throw error
    onPartFailure(error)
  })
  // `load` hands back the ask `useChunk` just made, so this adds no request. A handler wired after a
  // failure asks once more, so it hears of it.
  const listening = onPartFailure !== undefined
  useEffect(() => {
    let mounted = true
    ;(sheet ? RAIL_SHEET : RAIL_CHROME).load().catch((error: unknown) => {
      if (mounted) fail(error)
    })
    return () => {
      mounted = false
    }
  }, [sheet, listening])

  const bar = useRef<HTMLDivElement>(null)
  const row = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLElement>(null)
  const buttons = useRef(new Map<string, HTMLElement>())
  const opener = useRef<Element | null>(null)
  const barHeight = useMeasure(bar, 'offsetHeight')
  const container = useMeasure(row, 'clientWidth')

  // `core/panel`'s `usePanelWidth`, spelled here: its store comes with the chrome, so the frame draws
  // the default width until then. The width being dragged wins over the one this device remembers.
  const store = chrome?.RAIL_WIDTH
  const stored = useSyncExternalStore(store?.subscribe ?? never, store?.get ?? unread, unread)
  const [live, setLive] = useState<{ px: number | null }>()
  const chosen = live === undefined ? stored : live.px
  const width = {
    resize: (next: number | null): void => setLive({ px: next }),
    commit: (next: number | null): void => {
      setLive({ px: next })
      store?.set(next)
    },
  }
  // A room not measured yet counts as wide.
  const widest =
    container === 0 ? MAX : Math.min(Math.max(container - RAIL - MAIN_MIN_WIDTH, MIN), MAX)
  const px = Math.min(Math.max(chosen ?? WIDTH, MIN), widest)
  const { docks } = resolveAsideDocking({
    claimed: true,
    folded: open === '',
    sizeClass,
    roomToDock: container === 0 || container >= DOCKS_FROM,
    asideWidth: px,
    asideRailWidth: RAIL,
  })
  const pushed = open !== '' && docks && !sheet ? px : 0

  const close = (): void => {
    if (box.current?.contains(document.activeElement) === true) {
      const back = buttons.current.get(open) ?? opener.current
      if (back instanceof HTMLElement) back.focus()
    }
    set('')
  }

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
          <nav
            aria-label={name}
            data-slot="panel-rail-strip"
            className="relative z-chrome order-last w-14 shrink-0 border-s border-border bg-background"
          >
            <div className="sticky top-(--basalt-rail-top) flex justify-center py-2">
              {chrome !== undefined && (
                <chrome.RailStrip
                  name={name}
                  panels={panels}
                  open={open}
                  buttons={buttons}
                  onPick={set}
                />
              )}
            </div>
          </nav>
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
            onKeyDown={(event: KeyboardEvent<HTMLElement>) =>
              chrome?.railKeys(event, { onClose: close, onEscape })
            }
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
              {chrome !== undefined && (
                <chrome.RailPanelContent
                  panels={panels}
                  active={active}
                  box={box}
                  min={MIN}
                  widest={widest}
                  width={width}
                  onClose={close}
                />
              )}
            </div>
          </aside>
        )}
      </div>
      {/* After the row, so the row, the screen and the panel are in their refs when it runs. */}
      {!sheet && chrome !== undefined && (
        <chrome.RailMotion
          open={open}
          pushed={pushed}
          value={value}
          listed={panels.length > 0}
          row={row}
          surface={surface}
          box={box}
          openerRef={opener}
        />
      )}
      {sheet && bottom !== undefined && (
        <bottom.RailSheet panels={panels} open={open} onClose={() => set('')} />
      )}
    </div>
  )
}
