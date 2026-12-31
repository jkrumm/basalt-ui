import type { TooltipContent } from '../ui/base-tooltip'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type {
  ComponentProps,
  FocusEvent,
  MouseEvent,
  PointerEvent,
  ReactElement,
  ReactNode,
  RefObject,
} from 'react'
import { CONTEXT_OPEN } from './popup-place'
import { chunk, useChunk } from './use-chunk'

/*
 * `RichTooltip`, a module of its own beside `Tooltip` (`ui/tooltip` re-exports it): a bundler splits
 * by module, so sharing one would load UI SDK's Tooltip with the first paint of any app that draws
 * `Tooltip` somewhere else.
 */

/** The popup as one chunk for every instance. A fetch that fails leaves the tip out until the next ask. */
const POPUP = chunk(() => import('./rich-tooltip-popup'))

/**
 * Asks for the popup chunk now and resolves once it is in memory. A test awaits it before it fakes
 * timers: a hover then mounts the popup on the next render, with no fetch left to wait on.
 */
export function preloadRichTooltip(): Promise<void> {
  return POPUP.load()
}

/** How long after a grouped tip closes the next rich one opens at once. */
export const GROUP_TIMEOUT_MS = 400

/** The open clock a group shares: a rich tip that opens within the timeout of a closed one waits no delay. */
export type TipClock = {
  /** The wait before a tip opens: none while a grouped tip closed within the timeout. */
  wait(delay: number): number
  /** Records that a grouped tip closed now. */
  closed(): void
}

export function createTipClock(timeout: number = GROUP_TIMEOUT_MS): TipClock {
  let closedAt = Number.NEGATIVE_INFINITY
  return {
    wait: (delay) => (Date.now() - closedAt < timeout ? 0 : delay),
    closed: () => {
      closedAt = Date.now()
    },
  }
}

/** The clock of the nearest `TooltipGroup`; outside one a tip keeps its own delay. */
export const TipClockContext = createContext<TipClock | null>(null)

/** One clock for every group: the rail is the only group, and a page has one rail. */
const GROUP_CLOCK = createTipClock()

/**
 * The tips of one group open at once after a neighbour closed. A `Tooltip` inside it opens at once and
 * records its close; a `RichTooltip` waits on the shared clock. `on` switches the group on: the rail is
 * one only while it is collapsed, so its expanded rows keep their own delay.
 */
export function TooltipGroup({ children, on }: { children: ReactNode; on: boolean }): ReactElement {
  return <TipClockContext value={on ? GROUP_CLOCK : null}>{children}</TipClockContext>
}

export type RichTooltipProps = Pick<
  ComponentProps<typeof TooltipContent>,
  'side' | 'align' | 'sideOffset'
> & {
  /** What the control is, in a few words. */
  title: string
  /** One line on what it does. */
  description?: string
  /**
   * Rows of facts under the title and line. Read-only: the popup takes no pointer events, so
   * nothing in it can be pressed or selected.
   */
  body?: ReactNode
  /** The shortcut as a chord, drawn in the platform's order and glyphs: `I`, `Mod+Shift+P`, `g i`. */
  shortcut?: string
  /** The control, or anything that renders it: another overlay's root with its trigger is fine. */
  children: ReactElement
  /** Milliseconds of hover before it opens. Default 600. */
  delay?: number
  /** Milliseconds after keyboard focus arrives before it opens. Default 0: at once. */
  focusDelay?: number
  /** Never opens while set. */
  disabled?: boolean
  /** Layout only (`max-w-sm`), on the popup. */
  className?: string
}

/**
 * A title, one line, a shortcut and an optional body of facts on hover or keyboard focus, around a control that may own an
 * overlay of its own (a `Popover`, `Menu` or `Dialog` trigger). It takes no trigger role and adds no
 * control: it listens around its child and anchors to the element under the pointer or focus.
 * It opens after `delay` on hover and at once (or after `focusDelay`) when Tab or an arrow brings focus; press,
 * Escape, blur, leave and a context menu opening on the child close it, and it stays closed while the child's panel is open or focus returns from it. Like
 * `Tooltip` it is a visual aid: never the control's accessible name (an icon-only button keeps its
 * own `aria-label`), never interactive, and nothing on touch, so no fact may live only there. The
 * popup is a chunk of its own, asked for on the first hover or focus, so a control drawn on first
 * paint does not load UI SDK's Tooltip with it. The `body` shows on hover and on keyboard focus and never on touch, and a screen reader does not
 * get it (the popup does not name or describe the control), so every fact in it also sits somewhere
 * a phone and a screen reader reach (a table, a card, a sheet). The child must be an HTML element a
 * pointer can rest on: one drawn inside an SVG is out of reach because the wrapper is a span, so
 * use a readout panel there. A child that is not a control takes `tabIndex={0}` and its own
 * `aria-label` for focus to reach it. The popup is 20 rem wide at most; `className="max-w-sm"`
 * (layout only) widens it for a table of rows.
 *
 * @useWhen a control or mark needs more than a name on hover and focus: a line and its key, or a few rows of facts
 * @neverWhen a one-line name is enough (use `Tooltip`), or the content is interactive or must be reachable on a phone (use `Popover`)
 * @instead Tooltip, Popover, InfoHint
 *
 * @example
 * <RichTooltip title="Invite" description="Share a link to this room" shortcut="I">
 *   <Popover>
 *     <PopoverTrigger render={<Button />}>Invite</PopoverTrigger>
 *     <PopoverContent aria-label="Invite">...</PopoverContent>
 *   </Popover>
 * </RichTooltip>
 */
export function RichTooltip({
  title,
  description,
  body,
  shortcut,
  children,
  delay = 600,
  focusDelay = 0,
  disabled,
  side,
  align,
  sideOffset = 6,
  className,
}: RichTooltipProps): ReactElement {
  const tip = useAnchoredTip(delay, focusDelay, disabled === true)
  const popup = useChunk(POPUP, false)
  return (
    <>
      <span
        ref={tip.wrapper}
        data-slot="rich-tooltip"
        {...(disabled === true && { 'data-disabled': '' })}
        className="contents"
        {...tip.handlers}
      >
        {children}
      </span>
      {popup !== undefined && (
        <popup.RichTooltipPopup
          anchor={tip.anchor}
          open={tip.anchor !== null && disabled !== true}
          disabled={disabled === true}
          onClose={tip.close}
          title={title}
          description={description}
          body={body}
          shortcut={shortcut}
          {...(side !== undefined && { side })}
          {...(align !== undefined && { align })}
          sideOffset={sideOffset}
          {...(className !== undefined && { className })}
        />
      )}
    </>
  )
}

/** The keys that move focus onto a control. */
const NAVIGATION_KEY = /^(Tab|Home|End|Arrow(Up|Down|Left|Right))$/

/** What a trigger carries while its panel is open. */
const PANEL_ATTRIBUTES = ['aria-expanded', 'data-popup-open', 'data-open']

/** Whether a control inside `wrapper` has its panel open. A context menu's area has no `aria-expanded`. */
const panelOpen = (wrapper: Element): boolean =>
  wrapper.querySelector(
    '[aria-expanded="true"], [data-popup-open], [data-slot="context-menu-trigger"][data-open]',
  ) !== null

/**
 * Whether `node` is in `wrapper`'s own DOM. React bubbles events out of the child's portals, so a
 * handler on the wrapper also hears the child's panel; this tells the two apart.
 */
const within = (wrapper: Element, node: EventTarget | null): node is Element =>
  node instanceof Node && wrapper !== node && wrapper.contains(node)

/** The child of `wrapper` that holds `node`: the wrapper has no box of its own to anchor to. */
function childHolding(wrapper: Element, node: Element): Element {
  let el = node
  while (el.parentElement !== null && el.parentElement !== wrapper) el = el.parentElement
  return el
}

/** The open state of a `RichTooltip`: the element it hangs on, or null while closed. */
function useAnchoredTip(
  delay: number,
  focusDelay: number,
  disabled: boolean,
): {
  wrapper: RefObject<HTMLSpanElement | null>
  anchor: Element | null
  close: () => void
  handlers: {
    onPointerOver: (event: PointerEvent<Element>) => void
    onPointerOut: (event: PointerEvent<Element>) => void
    onPointerDownCapture: (event: PointerEvent<Element>) => void
    onClickCapture: (event: MouseEvent<Element>) => void
    onFocus: (event: FocusEvent<Element>) => void
    onBlur: (event: FocusEvent<Element>) => void
  }
} {
  const [anchor, setAnchor] = useState<Element | null>(null)
  const clock = useContext(TipClockContext)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // Whether the last key moved focus, as opposed to closing or using a panel.
  const navigating = useRef(false)
  const close = (): void => {
    clearTimeout(timer.current)
    if (anchor !== null) clock?.closed()
    setAnchor(null)
  }
  const open = (wrapper: Element, target: Element): void => {
    if (!panelOpen(wrapper)) setAnchor(childHolding(wrapper, target))
  }
  const wrapperRef = useRef<HTMLSpanElement>(null)
  // A context menu opened on the child (right click, long press, Shift+F10) takes the tip's place:
  // the open tip closes and a delay still running never fires.
  useEffect(() => {
    const wrapper = wrapperRef.current
    const hold = (): void => {
      clearTimeout(timer.current)
      setAnchor(null)
    }
    wrapper?.addEventListener(CONTEXT_OPEN, hold)
    return () => wrapper?.removeEventListener(CONTEXT_OPEN, hold)
  }, [])
  const preload = (): void => {
    if (!disabled) void POPUP.load()
  }
  const press = (event: { currentTarget: Element; target: EventTarget }): void => {
    if (within(event.currentTarget, event.target)) close()
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  // The key that brings focus here is pressed on another element, so the document records it.
  useEffect(() => {
    const record = (event: KeyboardEvent): void => {
      navigating.current = NAVIGATION_KEY.test(event.key)
      if (event.key !== 'Escape') return
      // A delay still running is dropped. Until the popup is here nothing else hears Escape.
      clearTimeout(timer.current)
      if (POPUP.read() === undefined) setAnchor(null)
    }
    // A pointer press ends keyboard navigation.
    const forget = (): void => {
      navigating.current = false
    }
    document.addEventListener('pointerdown', forget, true)
    // key-listener: no shortcut; it only records whether the last key moved focus.
    document.addEventListener('keydown', record, true)
    return () => {
      document.removeEventListener('pointerdown', forget, true)
      document.removeEventListener('keydown', record, true)
    }
  }, [])
  // A panel can open under a resting pointer without a press (its shortcut, the app).
  useEffect(() => {
    const wrapper = anchor?.parentElement
    if (wrapper === null || wrapper === undefined) return undefined
    const observer = new MutationObserver(() => {
      if (panelOpen(wrapper)) setAnchor(null)
    })
    observer.observe(wrapper, { subtree: true, attributeFilter: PANEL_ATTRIBUTES })
    return () => observer.disconnect()
  }, [anchor])
  return {
    wrapper: wrapperRef,
    anchor,
    close,
    handlers: {
      onPointerOver({ currentTarget, target, relatedTarget, pointerType }) {
        if (pointerType === 'touch') return
        if (!within(currentTarget, target) || within(currentTarget, relatedTarget)) return
        preload()
        clearTimeout(timer.current)
        timer.current = setTimeout(
          () => open(currentTarget, target),
          clock ? clock.wait(delay) : delay,
        )
      },
      onPointerOut({ currentTarget, target, relatedTarget }) {
        if (!within(currentTarget, target) || within(currentTarget, relatedTarget)) return
        close()
      },
      onPointerDownCapture: press,
      // A key press clicks without a pointer.
      onClickCapture: press,
      onFocus({ currentTarget, target }) {
        // A closing panel hands focus back after Escape or Enter: that is not arriving here.
        if (!within(currentTarget, target) || !navigating.current) return
        if (!target.matches(':focus-visible')) return
        preload()
        clearTimeout(timer.current)
        if (focusDelay === 0) open(currentTarget, target)
        else timer.current = setTimeout(() => open(currentTarget, target), focusDelay)
      },
      onBlur({ currentTarget, target, relatedTarget }) {
        if (!within(currentTarget, target) || within(currentTarget, relatedTarget)) return
        close()
      },
    },
  }
}
