import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'
import { cva } from 'class-variance-authority'
import { useEffect, useRef, useState } from 'react'
import type { FocusEvent, MouseEvent, PointerEvent, ReactElement } from 'react'
import { ChordKeys } from '../core/chord-keys'
import { cn } from '../core/cn'
import { POPUP_POSITIONER, POPUP_POSITIONER_CLASS } from '../core/popup-position'

/**
 * The `Tooltip` cva table: a one-line label on the popup surface, never wider than 20 rem. It is
 * not hoverable and never takes pointer events, so it cannot cover what it names.
 *
 * @example
 * tooltipVariants() // class string for a hand-built popup
 */
export const tooltipVariants = cva(
  'pointer-events-none max-w-[min(20rem,var(--available-width))] origin-(--transform-origin) rounded-chip break-words border border-border bg-popover px-2 py-1 text-xs shadow-overlay transition-[opacity,scale] duration-fast ease-enter data-ending-style:ease-exit data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 data-instant:transition-none motion-reduce:transition-none',
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const tooltipParts = ['tooltip', 'rich-tooltip'] as const

/** How long a touch holds before the label of an icon-only control shows, in ms. */
const LONG_PRESS_MS = 500
/** How long that label stays up after it opened, in ms. */
const TOUCH_SHOW_MS = 2500
/** A touch that travels further than this is a scroll, not a press. */
const LONG_PRESS_SLOP = 10

export type TooltipProps = Pick<
  BaseTooltip.Root.Props,
  'open' | 'defaultOpen' | 'onOpenChange' | 'disabled'
> &
  Pick<BaseTooltip.Positioner.Props, 'side' | 'align' | 'sideOffset'> & {
    /** The text. A string, so it can never hold anything a touch or screen-reader user cannot reach. */
    label: string
    /** The element the label names; it receives the hover and focus handlers. Give it a visible focus. */
    children: ReactElement
    /** Milliseconds of hover before it opens. Default 600. */
    delay?: number
    /** Milliseconds before it closes once the pointer leaves. Default 0. */
    closeDelay?: number
    /** Layout only (`max-w-sm`). Display and stacking belong to the part. */
    className?: string
  }

/**
 * A short label on a trigger, on Base UI: it opens on hover after `delay` and on keyboard focus at
 * once, closes on Escape, blur or leave, and is always portalled above the page. The label is a
 * string and a visual aid only: it is not the trigger's accessible name, so an icon-only button
 * keeps its own `aria-label`. Works with no provider.
 *
 * On touch there is no hover. A trigger that draws its own text (a button with a visible label)
 * does nothing; one that carries the only name of an icon shows the label on a long press (half a
 * second), for a few seconds, and that press does not click the control. Explanatory text is not
 * a tooltip: on a phone it has no way in, so it belongs to `InfoHint`.
 *
 * Which job, which part: name an icon, `Tooltip`; a title, line and key on hover or focus,
 * `RichTooltip`; rich or interactive content on hover or press, `Popover` (`PopoverTrigger
 * openOnHover`); a list of actions, `Menu`; explain a frame, its `info` prop.
 *
 * @useWhen an icon or a clipped value needs a one-line name on hover, focus or a long press
 * @neverWhen the content is interactive, longer than a line, or the only place a fact lives (use `Popover`)
 * @instead Popover, InfoHint
 *
 * @example
 * <Tooltip label="Copy link"><Button shape="icon" aria-label="Copy link"><LinkIcon /></Button></Tooltip>
 */
export function Tooltip({
  label,
  children,
  delay = 600,
  closeDelay,
  side,
  align,
  sideOffset = 6,
  className,
  open: controlled,
  onOpenChange,
  ...root
}: TooltipProps): ReactElement {
  const [hovered, setHovered] = useState(root.defaultOpen ?? false)
  const [pressed, setPressed] = useState(false)
  const press = useLongPress(() => setPressed(true))
  useEffect(() => {
    if (!pressed) return undefined
    const timer = setTimeout(() => setPressed(false), TOUCH_SHOW_MS)
    return () => clearTimeout(timer)
  }, [pressed])
  return (
    <BaseTooltip.Root
      {...root}
      open={controlled ?? (hovered || pressed)}
      onOpenChange={(next, details) => {
        setHovered(next)
        if (!next) setPressed(false)
        onOpenChange?.(next, details)
      }}
    >
      <BaseTooltip.Trigger
        render={children}
        delay={delay}
        {...(closeDelay !== undefined && { closeDelay })}
        {...press}
      />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner
          {...(side !== undefined && { side })}
          {...(align !== undefined && { align })}
          {...POPUP_POSITIONER}
          sideOffset={sideOffset}
          className={POPUP_POSITIONER_CLASS}
        >
          <BaseTooltip.Popup
            data-slot="tooltip"
            role="tooltip"
            className={cn(tooltipVariants(), className)}
          >
            {label}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  )
}

export type RichTooltipProps = Pick<
  BaseTooltip.Positioner.Props,
  'side' | 'align' | 'sideOffset'
> & {
  /** What the control is, in a few words. */
  title: string
  /** One line on what it does. */
  description?: string
  /** The shortcut as a chord, drawn in the platform's order and glyphs: `I`, `Mod+Shift+P`, `g i`. */
  shortcut?: string
  /** The control, or anything that renders it: another overlay's root with its trigger is fine. */
  children: ReactElement
  /** Milliseconds of hover before it opens. Default 600. */
  delay?: number
  /** Never opens while set. */
  disabled?: boolean
  /** Layout only (`max-w-sm`), on the popup. */
  className?: string
}

/**
 * A title, one line and a shortcut on hover or keyboard focus, around a control that may own an
 * overlay of its own (a `Popover`, `Menu` or `Dialog` trigger). It takes no trigger role and adds no
 * control: it listens around its child and anchors to the element under the pointer or focus.
 * It opens after `delay` on hover and at once when Tab or an arrow brings focus; press, Escape, blur and leave
 * close it, and it stays closed while the child's panel is open or focus returns from it. Like
 * `Tooltip` it is a visual aid: never the control's accessible name (an icon-only button keeps its
 * own `aria-label`), never interactive, and nothing on touch, so no fact may live only there.
 *
 * @useWhen a control, often one with its own panel or menu, needs more than a name on hover and focus: a line and its key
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
  shortcut,
  children,
  delay = 600,
  disabled,
  side,
  align,
  sideOffset = 6,
  className,
}: RichTooltipProps): ReactElement {
  const tip = useAnchoredTip(delay)
  return (
    <>
      <span data-slot="rich-tooltip" className="contents" {...tip.handlers}>
        {children}
      </span>
      <BaseTooltip.Root
        {...(disabled !== undefined && { disabled })}
        open={tip.anchor !== null && disabled !== true}
        onOpenChange={(next) => {
          if (!next) tip.close()
        }}
      >
        <BaseTooltip.Portal>
          <BaseTooltip.Positioner
            anchor={tip.anchor}
            {...(side !== undefined && { side })}
            {...(align !== undefined && { align })}
            {...POPUP_POSITIONER}
            sideOffset={sideOffset}
            className={POPUP_POSITIONER_CLASS}
          >
            <BaseTooltip.Popup
              data-slot="tooltip"
              role="tooltip"
              className={cn(tooltipVariants(), 'flex flex-col gap-0.5 py-1.5', className)}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="font-medium">{title}</span>
                {shortcut !== undefined && shortcut !== '' && <ChordKeys chord={shortcut} />}
              </span>
              {description !== undefined && (
                <span className="text-muted-foreground">{description}</span>
              )}
            </BaseTooltip.Popup>
          </BaseTooltip.Positioner>
        </BaseTooltip.Portal>
      </BaseTooltip.Root>
    </>
  )
}

/** The keys that move focus onto a control. */
const NAVIGATION_KEY = /^(Tab|Home|End|Arrow(Up|Down|Left|Right))$/

/** What a trigger carries while its panel is open. */
const PANEL_ATTRIBUTES = ['aria-expanded', 'data-popup-open']

/** Whether a control inside `wrapper` has its panel open. A portalled panel is not inside it. */
const panelOpen = (wrapper: Element): boolean =>
  wrapper.querySelector('[aria-expanded="true"], [data-popup-open]') !== null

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
function useAnchoredTip(delay: number): {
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
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // Whether the last key moved focus, as opposed to closing or using a panel.
  const navigating = useRef(false)
  const close = (): void => {
    clearTimeout(timer.current)
    setAnchor(null)
  }
  const open = (wrapper: Element, target: Element): void => {
    if (!panelOpen(wrapper)) setAnchor(childHolding(wrapper, target))
  }
  const press = (event: { currentTarget: Element; target: EventTarget }): void => {
    if (within(event.currentTarget, event.target)) close()
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  // The key that brings focus here is pressed on another element, so the document records it.
  useEffect(() => {
    const record = (event: KeyboardEvent): void => {
      navigating.current = NAVIGATION_KEY.test(event.key)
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
    anchor,
    close,
    handlers: {
      onPointerOver({ currentTarget, target, relatedTarget, pointerType }) {
        if (pointerType === 'touch') return
        if (!within(currentTarget, target) || within(currentTarget, relatedTarget)) return
        clearTimeout(timer.current)
        timer.current = setTimeout(() => open(currentTarget, target), delay)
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
        if (target.matches(':focus-visible')) open(currentTarget, target)
      },
      onBlur({ currentTarget, target, relatedTarget }) {
        if (!within(currentTarget, target) || within(currentTarget, relatedTarget)) return
        close()
      },
    },
  }
}

/** Whether `el` draws text a reader sees: not inside an `aria-hidden` glyph, not a screen-reader-only span. */
function hasVisibleText(el: Element): boolean {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if ((node.textContent ?? '').trim() === '') continue
    const hidden = node.parentElement?.closest('[aria-hidden="true"], .sr-only')
    if (hidden === null || hidden === undefined || !el.contains(hidden)) return true
  }
  return false
}

/**
 * The touch path of a tooltip: a held touch calls `onLong`, unless the element draws its own text
 * (that text names it already) or the finger moves (a scroll). The release after a long press must not
 * click the control, and the touch callout must not open over the label.
 */
function useLongPress(onLong: () => void): {
  onPointerDown: (event: PointerEvent<Element>) => void
  onPointerMove: (event: PointerEvent<Element>) => void
  onPointerUp: () => void
  onPointerCancel: () => void
  onClickCapture: (event: MouseEvent<Element>) => void
  onContextMenu: (event: MouseEvent<Element>) => void
} {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const origin = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)
  const stop = (): void => {
    clearTimeout(timer.current)
    origin.current = null
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  return {
    onPointerDown(event) {
      fired.current = false
      if (event.pointerType !== 'touch') return
      if (hasVisibleText(event.currentTarget)) return
      origin.current = { x: event.clientX, y: event.clientY }
      timer.current = setTimeout(() => {
        origin.current = null
        fired.current = true
        onLong()
      }, LONG_PRESS_MS)
    },
    onPointerMove(event) {
      const from = origin.current
      if (from === null) return
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > LONG_PRESS_SLOP) stop()
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onClickCapture(event) {
      if (!fired.current) return
      fired.current = false
      event.preventDefault()
      event.stopPropagation()
    },
    onContextMenu(event) {
      if (origin.current !== null || fired.current) event.preventDefault()
    },
  }
}
