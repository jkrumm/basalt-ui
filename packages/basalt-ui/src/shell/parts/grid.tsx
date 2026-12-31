/**
 * The frame: two planes, owned here and nowhere else (concept section 1, decision 1). The frame
 * (`canvas`) holds the top row (the brand zone over the rail, the header strip beside it) and the rail;
 * the work surface (`card`) holds main, the aside and the dock, and clips them to its corners:
 *
 *     brand   header            surface:  main  aside  dock
 *     rail    surface
 *     footer  footer
 *
 * The brand zone and the header are cells of one grid row, so they share its height and baseline at
 * every width. Under `chrome="native-overlay"` the header is the window's title bar, a full row above
 * the rail and the surface. `frame="panel"` insets the surface from `md` up (`--basalt-shell-inset`, on its
 * end and bottom: the rail side meets the rail and the top meets the strip), rounds it and draws its hairline; `flush` and every compact screen draw it
 * edge to edge with one hairline on the rail side. The prop is the app's default: `data-frame` on
 * `<html>` (the reader's choice, `setAppearance`) wins, in CSS, so server HTML paints it before hydration.
 *
 * The root is `h-dvh` and the document never scrolls: `Main` is the one scrollport and carries the
 * `<main>` landmark. These custom properties are the frame's whole public geometry, set on the root
 * and read by the parts and by a page:
 *
 * - `--basalt-shell-header-h`: one height at every width (48), shorter on a landscape phone.
 * - `--basalt-shell-inset`: the surface's margin from the window on its end and bottom; 6 for a panel from
 *   `md` up, else 0.
 * - `--basalt-shell-rail-w`: 0 compact, 48 medium, 240 expanded; `data-rail` overrides it once the user
 *   toggled the rail (`auto` is the CSS default, so server HTML is right for anyone who never did).
 *   The top layout (`data-layout="top"`) has no rail: 0 at every width, and the header row spans it.
 * - `--basalt-shell-column-w`: 0 unless an item on the active path has `sections`; then 224 from `md` up
 *   (the section column, between the rail and the surface, under the strip).
 * - `--basalt-shell-aside-w`: 0 while no `PageAside` is mounted, no 1 px ghost.
 * - `--basalt-shell-dock-w`: 0 while no `Dock` docks beside main (an overlaid one reserves nothing). It
 *   eases from 0 to the dock's width and back, and only while it changes: the rail and the aside
 *   keep their instant reflow.
 * - `--basalt-shell-gutter`: the page's inset on all four sides, 8, 12, 16 by size class; `Main` hands it
 *   to `Page` as `--basalt-page-gutter`, and the header strip starts its breadcrumb on it.
 *
 * Size classes are the Tailwind `md` (840) and `xl` (1200) breakpoints, which are the chrome axis
 * of `SIZE_CLASSES`. Rail and section bar both render on the server and CSS picks one (decision 7).
 */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { CSSProperties, ReactElement, ReactNode, RefObject } from 'react'
import { useIsomorphicLayoutEffect } from '../../common/isomorphic-layout-effect'
import { useMediaQuery } from '../../common/use-media-query'
import { cn } from '../../core/cn'
import { useKeyboardInset } from '../../core/keyboard'
import { persisted } from '../../core/persisted'
import type { RecordSequence } from '../../core/ports'
import { DOCK_WIDTH, asideDockQuery, resolveAsideDocking } from '../../page/core/docking'
import type { AsideDock, AsideSheetState } from '../../page/core/docking'
import type { ShellFrame, ShellLayout, ShellMaterial, SizeClass } from '../contract'
import { MOTION_DURATION_MS } from '../../tokens/motion'
import { SHELL_MAIN_ID } from './a11y'
import { GLASS_FRAME } from './glass'
import { SAFE } from './mobile/section-nav/safe'
import { PRINT_FRAME, PRINT_MAIN, PRINT_OFF, PRINT_SURFACE } from './print'

// ---- Rail state ---------------------------------------------------------------------------------

/** `auto` follows the size class; the two others are the user's explicit choice. */
export type RailState = 'auto' | 'expanded' | 'collapsed'

export type RailControl = {
  readonly state: RailState
  /** Whether the rail is collapsed at the current size class. */
  readonly collapsed: boolean
  setCollapsed(next: boolean): void
  toggle(): void
  /**
   * Where a rail part's tooltip and menu open: beside the rail (`right`, the default), or below it
   * where the part sits in the top layout's header (`bottom`), so it never lands on the next tool.
   */
  readonly popupSide?: 'right' | 'bottom'
  /** `railOpens="over"`: the column stays the icon rail and the open rail lies over the page. */
  readonly over?: boolean
  /** Whether a rail part is drawn in this shell: false in the top layout, which draws none. */
  readonly drawn?: boolean
}

export const RAIL_EXPANDED_PX = 240
export const RAIL_COLLAPSED_PX = 48
/** The open delay of a tip beside the collapsed rail, in ms: its name comes quickly. */
export const RAIL_TIP_DELAY = 100
/** The bounds of the width the reader drags the open rail to: Tailwind spacing 50 and 90. */
export const RAIL_MIN_PX = 200
export const RAIL_MAX_PX = 360

/** The default key; the stored value is the 2.x envelope `{ v: 1, value: boolean }`. */
export const DEFAULT_STORAGE_KEY = 'basalt-sidebar-collapsed'

/** The rail's width at a size class and state, in px: what the dock rule subtracts from the room. */
export function railWidth(
  sizeClass: SizeClass,
  state: RailState,
  openPx: number = RAIL_EXPANDED_PX,
): number {
  if (sizeClass === 'compact') return 0
  if (state === 'expanded') return openPx
  if (state === 'collapsed') return RAIL_COLLAPSED_PX
  return sizeClass === 'expanded' ? openPx : RAIL_COLLAPSED_PX
}

/** The open delay of a RichTooltip on a rail part: quick beside the collapsed rail, the default where it sits below (the top layout). */
export function railTipDelay(rail: Pick<RailControl, 'collapsed' | 'popupSide'>): {
  delay?: number
} {
  return rail.collapsed && (rail.popupSide ?? 'right') === 'right' ? { delay: RAIL_TIP_DELAY } : {}
}

const RailControlContext = createContext<RailControl | null>(null)

export const RailControlProvider = RailControlContext

/**
 * The rail's collapse, persisted under `basalt:<storageKey>`. While nothing is stored the state is
 * `auto` and CSS decides; any stored value, `false` included, wins. The server and the hydration
 * pass read the initial value, so the markup always matches.
 *
 * With `over` the column is always the icon rail and "expanded" is the rail opened over the page: it
 * starts closed and nothing is stored.
 *
 * While a mounted view claims the rail (`useRailView`), its own state is read and written instead,
 * under `basalt:<storageKey>-view-<id>`, so the reader's stays as it was. Not on a compact screen,
 * which draws no rail, nor with `over`.
 */
export function useRailState(
  storageKey: string,
  sizeClass: SizeClass,
  over = false,
  view?: RailView,
): RailControl {
  const claim = over || sizeClass === 'compact' ? undefined : view
  const key = claim === undefined ? storageKey : `${storageKey}-view-${claim.id}`
  const store = useMemo(() => persisted<boolean>(key, { version: 1, initial: false }), [key])
  const [stored, setStored] = store.useValue()
  const isSet = useSyncExternalStore(
    store.subscribe,
    () => store.isSet(),
    () => false,
  )
  const unset: RailState = claim === undefined ? 'auto' : claim.initial
  const state: RailState = isSet ? (stored ? 'collapsed' : 'expanded') : unset
  const collapsed = railWidth(sizeClass, state) === RAIL_COLLAPSED_PX
  const [open, setOpen] = useState(false)
  return useMemo(
    () =>
      over
        ? {
            state: 'collapsed' as const,
            collapsed: !open,
            over: true,
            setCollapsed: (next: boolean) => setOpen(!next),
            toggle: () => setOpen(!open),
          }
        : {
            state,
            collapsed,
            setCollapsed: setStored,
            toggle: () => setStored(!collapsed),
          },
    [over, open, state, collapsed, setStored],
  )
}

// ---- A view's own rail state ---------------------------------------------------------------------

/** A mounted view's claim on the rail's collapse. */
export type RailView = {
  /** Names the stored state: the same id is the same view. */
  readonly id: string
  /** The rail's state in this view until the reader toggles it. */
  readonly initial: 'collapsed' | 'expanded'
}

/** Puts a claim in; the cleanup takes it out. The newest claim holds the rail. */
type ClaimRailView = (view: RailView) => () => void

const RailViewContext = createContext<ClaimRailView | null>(null)

export const RailViewProvider = RailViewContext

/** The shell's side: the claim that holds the rail, and what `useRailView` calls. */
export function useRailViews(): { view: RailView | undefined; claim: ClaimRailView } {
  const [views, setViews] = useState<readonly RailView[]>([])
  const [claim] = useState<ClaimRailView>(() => (view: RailView) => {
    setViews((held) => [...held, view])
    return () => setViews((held) => held.filter((other) => other !== view))
  })
  return { view: views.at(-1), claim }
}

/**
 * Gives a view its own rail state: while the component is mounted, the rail is `initial` until the
 * reader toggles it, and the toggle and Mod+B write this view's state, stored under
 * `basalt:<storageKey>-view-<id>`. Unmounting returns the reader's own state, which the view never
 * writes. No effect on a compact screen, with `railOpens="over"` or outside `AppShell`.
 *
 * @useWhen one screen needs another rail state than the reader's own, such as a full-width editor
 * @neverWhen the reader should keep the choice on every screen (the shell's own toggle already does)
 * @instead AppShell
 * @example
 * useRailView({ id: 'editor', initial: 'collapsed' })
 */
export function useRailView({ id, initial }: RailView): void {
  const claim = useContext(RailViewContext)
  useIsomorphicLayoutEffect(() => claim?.({ id, initial }), [claim, id, initial])
}

// ---- Rail width ---------------------------------------------------------------------------------

/** The width of the open rail, and what changes it: the handle on the rail's inner edge. */
export type RailWidthControl = {
  /** The open rail's width in px, within `min` and `max`. */
  readonly width: number
  /** The app's default: what `reset` returns to. */
  readonly defaultWidth: number
  readonly min: number
  readonly max: number
  /** Clamps to the bounds and stores. */
  setWidth(px: number): void
  /** Back to the default width, and the stored value forgotten. */
  reset(): void
}

const RailWidthContext = createContext<RailWidthControl | null>(null)

export const RailWidthProvider = RailWidthContext

/** The width control, or `null` outside an `AppShell` (a rail drawn alone has no handle). */
export function useRailWidth(): RailWidthControl | null {
  return useContext(RailWidthContext)
}

export const clampRail = (px: number): number =>
  Math.min(RAIL_MAX_PX, Math.max(RAIL_MIN_PX, Math.round(px)))

/**
 * The open rail's width, persisted under `basalt:<storageKey>-width`. The server and the hydration
 * pass render the default (`initial`, the app's `railDefaultWidth`); a stored width applies once the client has read it. Anything stored that
 * is not a finite number is the default, and a number outside the bounds is brought inside them.
 */
export function useRailWidthState(
  storageKey: string,
  initial: number = RAIL_EXPANDED_PX,
): RailWidthControl {
  const defaultWidth = Number.isFinite(initial) ? clampRail(initial) : RAIL_EXPANDED_PX
  // A store is defined once per key, so it holds only the reader's own width: 0 is "none", and the
  // default stays the caller's.
  const store = useMemo(
    () => persisted<number>(`${storageKey}-width`, { version: 1, initial: 0 }),
    [storageKey],
  )
  const [stored, setStored] = store.useValue()
  const width = Number.isFinite(stored) && stored !== 0 ? clampRail(stored) : defaultWidth
  return useMemo(
    () => ({
      width,
      defaultWidth,
      min: RAIL_MIN_PX,
      max: RAIL_MAX_PX,
      setWidth: (px: number) => setStored(clampRail(px)),
      reset: () => store.reset(),
    }),
    [width, defaultWidth, setStored, store],
  )
}

/** Whether the open rail lies over the page (`railOpens="over"`); `false` for a rail drawn alone. */
export function useRailOver(): boolean {
  return useContext(RailControlContext)?.over === true
}

/** The rail control, for the rail's own toggle. Throws outside an `AppShell`. */
export function useRailControl(): RailControl {
  const control = useContext(RailControlContext)
  if (control === null) throw new Error('[basalt] useRailControl must be used inside an AppShell.')
  return control
}

// ---- Media -------------------------------------------------------------------------------------

/** The document never scrolls and never rubber-bands: `Main` is the scrollport. */
export function useDocumentFrame(): void {
  useEffect(() => {
    const els = [document.documentElement, document.body]
    const before = els.map((el) => el.style.overscrollBehavior)
    for (const el of els) el.style.overscrollBehavior = 'none'
    return () => {
      els.forEach((el, i) => {
        el.style.overscrollBehavior = before[i] ?? ''
      })
    }
  }, [])
}

// ---- The root -----------------------------------------------------------------------------------

type RootStyle = CSSProperties & {
  '--basalt-shell-aside-w': string
  '--basalt-shell-dock-w': string
  '--basalt-shell-rail-open-w': string
}

export type ShellGridProps = {
  rootRef: (el: HTMLDivElement | null) => void
  rail: RailState
  frame: ShellFrame
  material: ShellMaterial
  /** The header is the window's title bar, a row of the frame above the rail and the surface. */
  titlebar: boolean
  compactHeader: 'show' | 'hidden'
  /** The width the aside region reserves, in px. */
  asideWidth: number
  /** The width the dock region reserves, in px: 0 while the dock overlays main or is closed. */
  dockWidth: number
  /** The width of the open rail, in px: the default unless the reader dragged it. */
  railOpenWidth?: number
  /** `top`: the nav is the header's link row, and the rail column is 0 at every width. */
  layout?: ShellLayout
  /** An item's section column is open: its column is `COLUMN_PX` from `md` up. */
  column?: boolean
  /** More room: 32 px between a page's sections and in its split, 24 px at its edge from `md`. */
  roomy?: boolean
  children: ReactNode
}

/** The section column's width from `md` up: Tailwind spacing 56. */
export const COLUMN_PX = 224

/** How long the dock's width takes to ease, in ms: `duration-slow`, plus a frame of margin. */
const DOCK_SHIFT_MS = MOTION_DURATION_MS.slow + 50

/** What arms the dock's easing: a reader's own input. A dock present at load never eases. */
// key-listener: any key arms the dock's easing as reader input; no key is read, so no command
const INPUT_EVENTS = ['pointerdown', 'keydown', 'click'] as const

/**
 * Whether the dock's reserved width changed within the last `DOCK_SHIFT_MS` after the reader had
 * given input: the one window in which the grid eases its columns. Derived in render, so the class
 * that turns the transition on lands in the same commit as the new width. A route's content mounts
 * after the shell has painted, so "first render" cannot tell a dock restored from the address from
 * one the reader just opened; input can. Reduced motion is the stylesheet's (`motion-safe`).
 */
function useDockShift(dockWidth: number): boolean {
  const [seen, setSeen] = useState(dockWidth)
  const [armed, setArmed] = useState(false)
  const [shifting, setShifting] = useState(false)
  if (seen !== dockWidth) {
    setSeen(dockWidth)
    if (armed) setShifting(true)
  }
  useEffect(() => {
    if (armed) return undefined
    const arm = (): void => setArmed(true)
    for (const name of INPUT_EVENTS)
      window.addEventListener(name, arm, { capture: true, once: true })
    return () => {
      for (const name of INPUT_EVENTS) window.removeEventListener(name, arm, { capture: true })
    }
  }, [armed])
  useEffect(() => {
    if (!shifting) return undefined
    const timer = setTimeout(() => setShifting(false), DOCK_SHIFT_MS)
    return () => clearTimeout(timer)
  }, [shifting, dockWidth])
  return shifting
}

/** The root element: the frame's grid, its geometry properties and the print fallback. */
export function ShellGrid({
  rootRef,
  rail,
  frame,
  material,
  titlebar,
  compactHeader,
  asideWidth,
  dockWidth,
  railOpenWidth = RAIL_EXPANDED_PX,
  layout = 'rail',
  column = false,
  roomy = false,
  children,
}: ShellGridProps): ReactElement {
  const top = layout === 'top'
  const shifting = useDockShift(dockWidth)
  useKeyboardInset()
  const style: RootStyle = {
    '--basalt-shell-rail-open-w': `${railOpenWidth}px`,
    '--basalt-shell-aside-w': `${asideWidth}px`,
    '--basalt-shell-dock-w': `${dockWidth}px`,
  }
  return (
    <div
      ref={rootRef}
      data-slot="shell"
      data-dock-shift={shifting ? '' : undefined}
      data-rail={top ? undefined : rail}
      data-frame={frame}
      data-material={material}
      data-titlebar={titlebar ? '' : undefined}
      data-compact-header={compactHeader}
      data-layout={layout}
      data-column={column ? '' : undefined}
      data-roomy={roomy ? '' : undefined}
      style={style}
      className={cn(
        'group/shell grid h-dvh w-full grid-cols-[var(--basalt-shell-rail-w)_var(--basalt-shell-column-w)_minmax(0,1fr)] grid-rows-[var(--basalt-shell-top-h)_minmax(0,1fr)_auto] font-sans text-foreground',
        // The frame's one paint: under glass the parts over it paint nothing of their own.
        material === 'glass' ? GLASS_FRAME : 'bg-card md:bg-background',
        // The device's safe areas (`viewport-fit=cover`): the frame pads top, left and right. The bottom is the
        // section bar's on a phone and the root's from `md`.
        'pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-(--basalt-shell-safe-b) pl-[env(safe-area-inset-left)] [--basalt-shell-safe-b:0px] md:[--basalt-shell-safe-b:env(safe-area-inset-bottom)]',
        // One top row at every width: the brand zone over the rail and the header strip beside it (a
        // title bar or the top layout spans both). Compact has no rail column, so the strip is the
        // whole row there. The section column sits between the rail and the surface, under the strip.
        titlebar || top
          ? '[grid-template-areas:"header_header_header"_"rail_column_surface"_"footer_footer_footer"]'
          : '[grid-template-areas:"brand_header_header"_"rail_column_surface"_"footer_footer_footer"]',
        '[--basalt-shell-top-h:var(--basalt-shell-header-h)]',
        '[--basalt-shell-header-h:--spacing(12)] [--basalt-shell-rail-open-w:--spacing(60)] [--basalt-shell-rail-w:0px] [--basalt-shell-column-w:0px] [--basalt-shell-gutter:--spacing(2)] [--basalt-shell-inset:0px]',
        column && 'md:[--basalt-shell-column-w:--spacing(56)]',
        // The frame: `data-frame` on <html> (`setAppearance`, the boot script) wins over the prop on this root.
        '[:root:not([data-frame])_&[data-frame=panel]]:md:[--basalt-shell-inset:--spacing(1.5)] [:root[data-frame=panel]_&]:md:[--basalt-shell-inset:--spacing(1.5)]',
        'md:[--basalt-shell-gutter:--spacing(3)] xl:[--basalt-shell-gutter:--spacing(4)]',
        // The top layout has no rail: its column stays 0 at every width.
        !top && [
          'md:[--basalt-shell-rail-w:--spacing(12)] xl:[--basalt-shell-rail-w:var(--basalt-shell-rail-open-w)]',
          'data-[rail=expanded]:md:[--basalt-shell-rail-w:var(--basalt-shell-rail-open-w)] data-[rail=collapsed]:md:[--basalt-shell-rail-w:--spacing(12)] data-[rail=collapsed]:xl:[--basalt-shell-rail-w:--spacing(12)]',
        ],
        // `roomy`: after the gutter's own steps, so it wins from `md` up; a phone keeps 16 px.
        roomy &&
          '[--basalt-page-gap:--spacing(8)] [--basalt-page-split-gap:--spacing(8)] [--basalt-shell-gutter:--spacing(4)] md:[--basalt-shell-gutter:--spacing(6)] xl:[--basalt-shell-gutter:--spacing(6)]',
        '[@media(max-height:30rem)_and_(orientation:landscape)]:max-md:[--basalt-shell-header-h:clamp(2.25rem,9dvh,3rem)]',
        'data-[compact-header=hidden]:max-md:[--basalt-shell-header-h:0px]',
        // The section bar is the footer row, so main ends above it; the frame keeps off all four
        // safe-area insets; More slides the whole root right (`--basalt-phone-rail-x`) over the rail it
        // reveals, on the kit's spring.
        SAFE,
        'max-md:pt-(--basalt-phone-safe-t) max-md:ps-(--basalt-phone-safe-l) max-md:pe-(--basalt-phone-safe-r)',
        'max-md:relative max-md:z-1 max-md:translate-x-[var(--basalt-phone-rail-x,0px)] max-md:[transition:translate_var(--basalt-spring),box-shadow_var(--basalt-dur-base)_var(--basalt-ease)]',
        'data-phone-rail:shadow-overlay data-phone-dragging:[transition:none] motion-reduce:[transition:none]',
        PRINT_FRAME,
      )}
    >
      {children}
    </div>
  )
}

/**
 * The work surface: one plane in the card color holding main, the aside and the dock, a grid of its
 * own, under the header strip. As a rounded panel it clips, so an aside or a dock panel ends at its corners. Its columns
 * ease while a dock opens or closes (`data-dock-shift` on the root).
 */
export function ShellSurface({
  titlebar,
  children,
}: {
  /** The header is the window's title bar (`native-overlay`), so a flush surface draws its top edge under it on every screen. */
  titlebar: boolean
  children: ReactNode
}): ReactElement {
  return (
    <div
      data-slot="shell-surface"
      data-surface="shell"
      className={cn(
        'relative grid min-h-0 min-w-0 bg-card [grid-area:surface]',
        'grid-cols-[minmax(0,1fr)_var(--basalt-shell-aside-w)_var(--basalt-shell-dock-w)]',
        'grid-rows-[minmax(0,1fr)] [grid-template-areas:"main_aside_dock"]',
        'motion-safe:group-data-dock-shift/shell:transition-[grid-template-columns] motion-safe:group-data-dock-shift/shell:duration-slow motion-safe:group-data-dock-shift/shell:ease-standard',
        // Panel: inset on its end and bottom, rounded, one hairline drawn as an outset ring in the
        // inset, so the edge costs the rows inside no pixel. Flush: one hairline on the rail side and
        // one under the strip, where the frame's color meets the surface's.
        'border-border ring-border md:me-(--basalt-shell-inset) md:mb-(--basalt-shell-inset)',
        // Only a rounded panel clips: its corners cut what runs to them (a fill table, an aside, a dock).
        '[:root:not([data-frame])_[data-frame=panel]_&]:md:overflow-clip [:root:not([data-frame])_[data-frame=panel]_&]:md:rounded-card [:root:not([data-frame])_[data-frame=panel]_&]:md:ring-1',
        '[:root[data-frame=panel]_&]:md:overflow-clip [:root[data-frame=panel]_&]:md:rounded-card [:root[data-frame=panel]_&]:md:ring-1',
        '[:root:not([data-frame])_[data-frame=flush]_&]:md:border-s [:root[data-frame=flush]_&]:md:border-s',
        '[:root:not([data-frame])_[data-frame=flush]_&]:md:border-t [:root[data-frame=flush]_&]:md:border-t',
        // A title bar above: the surface draws its top edge under it on a phone too (the web phone
        // header draws its own rule).
        titlebar &&
          'max-md:border-t [:root:not([data-frame])_[data-frame=flush]_&]:border-t [:root[data-frame=flush]_&]:border-t',
        PRINT_SURFACE,
      )}
    >
      {children}
    </div>
  )
}

/**
 * Whether the element's content overflows it, re-measured when it or a direct child resizes and
 * when anything below it changes: a nested node can grow while every direct child keeps its box, so
 * DOM changes and the events that can move layout (a load, typing, a transition, a web font) count too.
 * `false` until measured, so server HTML carries no tab stop.
 */
function useScrolls(ref: RefObject<HTMLElement | null>): boolean {
  const [scrolls, setScrolls] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (el === null) return undefined
    const measure = (): void =>
      setScrolls(el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
    // One measure a frame, however many nodes changed in it.
    let frame = 0
    const schedule = (): void => {
      if (frame !== 0) return
      frame = requestAnimationFrame(() => {
        frame = 0
        measure()
      })
    }
    measure()
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
    const watch = (): void => {
      resize?.disconnect()
      resize?.observe(el)
      for (const child of el.children) resize?.observe(child)
    }
    watch()
    const mutation = new MutationObserver((records) => {
      if (records.some((record) => record.type === 'childList' && record.target === el)) watch()
      schedule()
    })
    mutation.observe(el, { childList: true, subtree: true, attributes: true, characterData: true })
    // Growth with no DOM change: a late resource, an ended motion, a field that sizes to its typing.
    // Heard on the way down, since a load does not bubble.
    const late = ['load', 'loadedmetadata', 'input', 'transitionend', 'animationend'] as const
    for (const type of late) el.addEventListener(type, schedule, true)
    document.fonts?.addEventListener('loadingdone', schedule)
    return () => {
      cancelAnimationFrame(frame)
      resize?.disconnect()
      mutation.disconnect()
      for (const type of late) el.removeEventListener(type, schedule, true)
      document.fonts?.removeEventListener('loadingdone', schedule)
    }
  }, [ref])
  return scrolls
}

/**
 * The one scrollport and the `<main>` landmark. It is always programmatically focusable
 * (`tabindex="-1"`) so the skip link can jump to it, and joins the tab order (`tabindex="0"`) only
 * while its content overflows, so a keyboard user can scroll it and a page that fits adds no tab
 * stop; `scroll-restoration` keys on its `data-scroll-restoration-id`. Horizontal overflow scrolls
 * (`auto`, never `hidden`) so a wide child is visible, not clipped.
 */
export function ShellMain({
  pending = false,
  children,
}: {
  /** A navigation has waited past the router's pending delay: main is busy and draws a bar. */
  pending?: boolean
  children?: ReactNode
}): ReactElement {
  const ref = useRef<HTMLElement>(null)
  const scrolls = useScrolls(ref)
  return (
    <main
      ref={ref}
      id={SHELL_MAIN_ID}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must be keyboard reachable (axe scrollable-region-focusable)
      tabIndex={scrolls ? 0 : -1}
      data-slot="shell-main"
      data-scroll-restoration-id={SHELL_MAIN_ID}
      aria-busy={pending ? true : undefined}
      data-pending={pending ? '' : undefined}
      className={cn(
        // The busy bar: a sticky hairline that takes no room, so the page under it does not move.
        'data-pending:before:sticky data-pending:before:top-0 data-pending:before:z-sticky data-pending:before:-mb-0.5 data-pending:before:block data-pending:before:h-0.5 data-pending:before:animate-pulse data-pending:before:bg-primary data-pending:before:content-[""] motion-reduce:data-pending:before:animate-none',
        'min-h-0 min-w-0 overflow-auto overscroll-contain [grid-area:main]',
        // A record drawer lies over the foot of main (`Peek`, present as `drawer`): its height is room the rows can scroll into.
        'pb-(--basalt-shell-drawer-h,0px)',
        // A sticky page bar covers the top of the scrollport: focus scrolled into view lands below it.
        'has-[[data-slot=page-bar][data-sticky]]:scroll-pt-(--basalt-page-bar-h)',
        // The ring is inset: a panel surface clips at its corners, so an outset ring would be cut off.
        // A hand-off after a tap or a click marks main (`focusMain`) and draws none.
        scrolls
          ? 'outline-none not-data-quiet-focus:focus-visible:outline-2 not-data-quiet-focus:focus-visible:-outline-offset-2 not-data-quiet-focus:focus-visible:outline-brand not-data-quiet-focus:focus-visible:outline-solid'
          : 'outline-none',
        // Under a shell the gutter is the shell's: `Page` declares its own default for use without one.
        '[&_[data-slot=page]]:[--basalt-page-gutter:var(--basalt-shell-gutter)]',
        PRINT_MAIN,
      )}
    >
      {children}
    </main>
  )
}

// ---- The aside region ---------------------------------------------------------------------------

/** What the region reads off a claimed panel element: it never renders the panel's own props. */
export type AsideClaim = {
  readonly node: ReactNode
  readonly title: string
  readonly width: number
  readonly dock: AsideDock
  readonly body: ReactNode
  /** Present when the aside is bound to a `state`: the page's open state and its setter. */
  readonly sheet?: AsideSheetState
  /** The shown detail's records, so the phone's sheet steps through them too. */
  readonly records?: RecordSequence
}

const DEFAULT_ASIDE_WIDTH = 360

/** Reads the claimed `PageAsidePanel` element's props. `undefined` when nothing is claimed. */
export function readAsideClaim(node: ReactNode | undefined): AsideClaim | undefined {
  if (node === undefined || node === null || typeof node !== 'object' || !('props' in node)) {
    return undefined
  }
  const props = node.props as {
    title?: unknown
    width?: unknown
    dock?: unknown
    sheet?: AsideSheetState
    records?: RecordSequence
    children?: ReactNode
  }
  return {
    node,
    title: typeof props.title === 'string' ? props.title : '',
    width: typeof props.width === 'number' ? props.width : DEFAULT_ASIDE_WIDTH,
    dock: props.dock === 'always' ? 'always' : 'auto',
    body: props.children,
    ...(props.sheet === undefined ? {} : { sheet: props.sheet }),
    ...(props.records === undefined ? {} : { records: props.records }),
  }
}

export type AsideModel = {
  readonly docks: boolean
  readonly overlay: boolean
  /** The width the grid reserves for the region, in px. */
  readonly width: number
}

/**
 * The region's docking decision. A claim exists only while its aside is open (a closed `PageAside`
 * releases it), so nothing here is ever folded. Compact never docks: the aside is a sheet there.
 */
export function useAsideModel(
  claim: AsideClaim | undefined,
  sizeClass: SizeClass,
  /** The width the nav takes off the window: the rail's (`railWidth`) plus an open section column. */
  navPx: number,
): AsideModel {
  const width = claim?.width ?? DEFAULT_ASIDE_WIDTH
  const room = useMediaQuery(asideDockQuery({ navbarWidth: navPx, asideWidth: width }), false)
  return resolveAsideDocking({
    claimed: claim !== undefined && sizeClass !== 'compact',
    folded: false,
    sizeClass,
    roomToDock: room,
    asideWidth: width,
    asideRailWidth: 0,
    dock: claim?.dock ?? 'auto',
  })
}

export type DockModel = {
  /** An open dock pushes main; else it overlays it (no room, or a phone). */
  readonly docks: boolean
  /** The width the grid reserves for the region, in px. */
  readonly width: number
}

/**
 * The dock region's docking decision, from the same room rule as the aside's: the rail and the
 * aside's reserved width come off the viewport, and main must keep its floor. The aside decides
 * first and is never pushed out by a dock; a compact screen never docks.
 */
export function useDockModel(
  open: boolean,
  sizeClass: SizeClass,
  /** The width the nav takes off the window, as `useAsideModel` reads it. */
  navPx: number,
  asideReserved: number,
  /** The width the open `Dock` draws at: the reader can drag it. */
  dockWidth: number = DOCK_WIDTH,
): DockModel {
  const room = useMediaQuery(
    asideDockQuery({ navbarWidth: navPx + asideReserved, asideWidth: dockWidth }),
    false,
  )
  const docks = open && sizeClass !== 'compact' && room
  return { docks, width: docks ? dockWidth : 0 }
}

/**
 * The dock region: zero wide while no dock is docked, the panel's column when one is. The panel
 * portals in and is pinned to the end edge, so an overlaid one needs no width here.
 */
export function DockRegion({
  model,
  regionRef,
}: {
  model: DockModel
  regionRef: (el: HTMLDivElement | null) => void
}): ReactElement {
  return (
    <div
      ref={regionRef}
      data-slot="shell-dock"
      data-state={model.docks ? 'docked' : 'overlay'}
      className={cn(
        // The docked panel paints the surface it sits on.
        'relative min-h-0 min-w-0 [grid-area:dock] [&_[data-slot=dock]]:bg-surface',
        // Docked, the column's growing edge reveals the panel; overlaid, the panel spills over main.
        model.docks && 'overflow-hidden',
        PRINT_OFF,
      )}
    />
  )
}

/**
 * The aside region: zero wide while unclaimed, the panel beside `Main` when it docks, over `Main`
 * when it does not. The claimed panel is a landmark itself, so this wrapper is not.
 */
export function AsideRegion({
  claim,
  model,
  regionRef,
}: {
  claim: AsideClaim | undefined
  model: AsideModel
  /** Hands the region element to the shell, which shares it with `Peek` through `ShellOverlayContext`. */
  regionRef?: (el: HTMLDivElement | null) => void
}): ReactElement {
  const shown = claim !== undefined && (model.docks || model.overlay)
  return (
    <div
      ref={regionRef}
      data-slot="shell-aside"
      data-state={model.docks ? 'docked' : model.overlay ? 'overlay' : 'none'}
      className={cn('relative min-h-0 min-w-0 [grid-area:aside]', PRINT_OFF)}
    >
      {shown && (
        <div
          className={cn(
            // The panel is `h-dvh` for use without a shell; in the region it is as tall as the row,
            // and its header meets the page-bar band's bottom edge.
            '[&>[data-slot=page-aside]]:h-full [&>[data-slot=page-aside]]:bg-surface [&>[data-slot=page-aside]>[data-panel=header]]:min-h-[var(--basalt-page-bar-h,0px)]',
            model.docks ? 'h-full' : 'absolute inset-y-0 end-0 z-bar shadow-overlay',
          )}
        >
          {claim.node}
        </div>
      )}
    </div>
  )
}
