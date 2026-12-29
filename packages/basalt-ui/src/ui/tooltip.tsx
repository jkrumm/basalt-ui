import {
  Tooltip as SdkTooltip,
  TooltipContent as SdkTooltipContent,
  TooltipTrigger as SdkTooltipTrigger,
} from '@ui-sdk/react/tooltip'
import { cva } from 'class-variance-authority'
import { useContext, useEffect, useRef, useState } from 'react'
import type { ComponentProps, MouseEvent, PointerEvent, ReactElement } from 'react'
import { cn } from '../core/cn'
import { CONTEXT_OPEN, POPUP_GUTTER, TOP_LAYER, useShownWhile } from '../core/popup-place'
import { TipClockContext } from '../core/rich-tooltip'
import { inheritPopupSizes } from './popup-size-vars'

// Before the first UI SDK popup of the page registers them.
inheritPopupSizes()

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

export { RichTooltip, preloadRichTooltip } from '../core/rich-tooltip'
export type { RichTooltipProps } from '../core/rich-tooltip'

/**
 * Each part's `data-name` to the `data-slot` of its element. Read by the generator for `SLOTS` and
 * `UI_SDK_PARTS`.
 */
export const tooltipParts = {
  tooltip: 'tooltip-content',
  'rich-tooltip': 'rich-tooltip',
} as const

/** How long a touch holds before the label of an icon-only control shows, in ms. */
const LONG_PRESS_MS = 500
/** How long that label stays up after it opened, in ms. */
const TOUCH_SHOW_MS = 2500
/** A touch that travels further than this is a scroll, not a press. */
const LONG_PRESS_SLOP = 10

type SdkRootProps = ComponentProps<typeof SdkTooltip>
type SdkContentProps = ComponentProps<typeof SdkTooltipContent>

export type TooltipProps = Pick<SdkRootProps, 'defaultOpen' | 'onOpenChange' | 'disabled'> &
  Pick<SdkContentProps, 'side' | 'align' | 'sideOffset'> & {
    /** Holds it open or closed; `undefined` leaves it to hover, focus and touch. */
    open?: boolean | undefined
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
 * A short label on a trigger, on UI SDK: it opens on hover after `delay` and on keyboard focus at
 * once, closes on Escape, blur, press or leave, and opens in the top layer above the page. A context
 * menu opened on the trigger closes it until the pointer leaves or focus returns. While
 * another tooltip is open, or was a moment ago, the next opens at once. The label is a string and a
 * visual aid: an icon-only button keeps its own `aria-label` as its name, and the open label
 * describes a trigger named otherwise. Works with no provider.
 *
 * On touch there is no hover. A trigger that draws its own text (a button with a visible label)
 * does nothing; one that carries the only name of an icon shows the label on a long press (half a
 * second), for a few seconds, and that press does not click the control. Explanatory text is not
 * a tooltip: on a phone it has no way in, so it belongs to `InfoHint`.
 *
 * Which job, which part: name an icon, `Tooltip`; a title, line, key and rows of facts on hover
 * or focus, `RichTooltip`; rich or interactive content on hover or press, `Popover` (`PopoverTrigger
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
  // A tip inside a TooltipGroup opens at once and records its close for the group's rich tips.
  const clock = useContext(TipClockContext)
  const press = useLongPress(() => setPressed(true))
  useEffect(() => {
    if (!pressed) return undefined
    const timer = setTimeout(() => setPressed(false), TOUCH_SHOW_MS)
    return () => clearTimeout(timer)
  }, [pressed])
  const [trigger, setTrigger] = useState<Element | null>(null)
  // A context menu opened on the trigger: a hover delay still running must not open over it.
  const held = useRef(false)
  useEffect(() => {
    const hold = (): void => {
      held.current = true
      setHovered(false)
      setPressed(false)
    }
    trigger?.addEventListener(CONTEXT_OPEN, hold)
    return () => trigger?.removeEventListener(CONTEXT_OPEN, hold)
  }, [trigger])
  const release = (): void => {
    held.current = false
  }
  const open = controlled ?? (hovered || pressed)
  const [shown, closed] = useShownWhile(open)
  // The same words as the trigger's own name would be read twice as its description.
  const sameName = (children.props as { 'aria-label'?: string })['aria-label'] === label
  return (
    <SdkTooltip
      {...root}
      {...(sameName && { type: 'label' as const })}
      open={open}
      delay={clock ? 0 : delay}
      {...(closeDelay !== undefined && { closeDelay })}
      onOpenChange={(next, details) => {
        if (next && held.current) return
        setHovered(next)
        if (!next) clock?.closed()
        if (!next) setPressed(false)
        onOpenChange?.(next, details)
      }}
      onOpenChangeComplete={closed}
    >
      <SdkTooltipTrigger
        ref={setTrigger}
        render={children}
        {...press}
        onPointerLeave={release}
        onFocus={release}
      />
      {shown && (
        <SdkTooltipContent
          {...(side !== undefined && { side })}
          {...(align !== undefined && { align })}
          sideOffset={sideOffset}
          collisionPadding={POPUP_GUTTER}
          data-name="tooltip"
          className={cn(TOP_LAYER, tooltipVariants(), className)}
        >
          {label}
        </SdkTooltipContent>
      )}
    </SdkTooltip>
  )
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
