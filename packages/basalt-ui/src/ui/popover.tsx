import {
  Popover as SdkPopover,
  PopoverContent as SdkPopoverContent,
  PopoverTrigger as SdkPopoverTrigger,
} from '@ui-sdk/react/popover'
import { cva } from 'class-variance-authority'
import { createContext, use, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ComponentProps, ReactElement, RefObject } from 'react'
import { cn } from '../core/cn'
import { EscapeThroughContext } from '../core/layer-context'
import { ControlScopeProvider } from '../core/control-scope'
import { inFlow } from '../core/in-flow'
import { POPUP_GUTTER, stopEscape, TOP_LAYER } from '../core/popup-place'
import { ListSheet } from './list-sheet'
import {
  OverlayProvider,
  SHEET_LIST_CLASS,
  useHeldForAFrame,
  useOverlay,
  useOverlayRoot,
  useSheetPresent,
} from './overlay-presenter'
import type { OverlayPresent } from './overlay-presenter'
import { anchorFrom, focusFrom } from './popup-anchor'
import { inheritPopupSizes } from './popup-size-vars'

// Before the first UI SDK popup of the page registers them.
inheritPopupSizes()

/**
 * The `PopoverContent` cva table: a floating panel on the popup surface, 288 px wide unless a width
 * class on `className` says otherwise, never wider or taller than the room the browser leaves
 * (`--available-width`, `--available-height`). It grows from the trigger.
 *
 * @example
 * popoverContentVariants() // class string for a hand-built popup
 */
export const popoverContentVariants = cva(
  'max-h-(--available-height) w-72 max-w-(--available-width) origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-ctrl border border-border bg-popover p-3 text-sm shadow-overlay outline-none transition-[opacity,scale] duration-fast ease-enter data-ending-style:ease-exit data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 motion-reduce:transition-none',
)

/**
 * Each part's `data-name` to the `data-slot` UI SDK gives its element. Read by the generator for
 * `SLOTS` and `UI_SDK_PARTS`.
 */
export const popoverParts = {
  'popover-trigger': 'popover-trigger',
  'popover-content': 'popover-content',
} as const

type Layout<P> = Omit<P, 'className'> & {
  /** Layout only (`w-96`, `mt-2`). Height, display and stacking belong to the part. */
  className?: string
}

/** The accessible name a popover panel must carry: a label, or the id of one. */
export type PopoverName = { 'aria-label': string } | { 'aria-labelledby': string }

type SdkRootProps = ComponentProps<typeof SdkPopover>
type SdkContentProps = ComponentProps<typeof SdkPopoverContent>
type SdkAnchor = NonNullable<SdkContentProps['anchor']>
type SdkFinalFocus = NonNullable<SdkContentProps['finalFocus']>
type SdkInitialFocus = NonNullable<SdkContentProps['initialFocus']>

/** Where the panel sits against its anchor. Collisions flip and shift it; it never leaves the screen. */
export type PopoverPlacement = Pick<
  SdkContentProps,
  'side' | 'align' | 'sideOffset' | 'alignOffset'
> & {
  /** An element, a selector, a point, a virtual rect, or a ref to an element. */
  anchor?: SdkAnchor | RefObject<Element | null> | null | undefined
}

export type PopoverProps = Pick<
  SdkRootProps,
  | 'children'
  | 'open'
  | 'defaultOpen'
  | 'onOpenChange'
  | 'onOpenChangeComplete'
  | 'controller'
  | 'modal'
> & {
  /**
   * How the panel opens: `auto` keeps it anchored, and on a phone (compact width, coarse pointer)
   * lifts it into a bottom sheet only when it would not fit the viewport; `popup` and `sheet` force one.
   */
  present?: OverlayPresent
}
/** UI SDK reads hover opening on the root; basalt takes it on the trigger. */
type Hover = Pick<SdkRootProps, 'openOnHover' | 'delay' | 'closeDelay'>
export type PopoverTriggerProps = Layout<ComponentProps<typeof SdkPopoverTrigger>> & Hover
export type PopoverContentProps = Layout<
  Omit<
    SdkContentProps,
    | 'anchor'
    | 'initialFocus'
    | 'finalFocus'
    | 'side'
    | 'align'
    | 'sideOffset'
    | 'alignOffset'
    | 'ref'
  >
> &
  PopoverPlacement &
  PopoverName & {
    /** Where focus goes when it opens: a ref, an element, a selector, a function, or `false`. */
    initialFocus?: SdkInitialFocus | RefObject<HTMLElement | null> | boolean | undefined
    /** Where focus goes when it closes. The default is the trigger. */
    finalFocus?: SdkFinalFocus | RefObject<HTMLElement | null> | boolean | undefined
  }

const HoverContext = createContext<((hover: Hover) => void) | null>(null)

/** True until a panel that was open from the first render has had its focus, or closes. */
const MountedOpenContext = createContext<RefObject<boolean> | null>(null)

/**
 * UI SDK moves no focus into a popup that is open as it mounts, so a named `initialFocus` is
 * focused here, a frame on: after the panel is shown and after a dialog around it took its own.
 */
function useFocusOnMount(target: unknown, panel: RefObject<HTMLElement | null>): void {
  const mountedOpen = use(MountedOpenContext)
  useEffect(() => {
    if (mountedOpen?.current !== true) return undefined
    const frame = requestAnimationFrame(() => {
      // once, with or without a panel or a target: a later render never takes the focus back
      mountedOpen.current = false
      const el = panel.current
      if (el === null || target === undefined || target === 'none') return
      let found: unknown = target
      if (typeof target === 'function') found = (target as () => unknown)()
      else if (typeof target === 'string') {
        found = target === 'content' ? el : el.querySelector(target)
      }
      if (found instanceof HTMLElement) found.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [mountedOpen, target, panel])
}

/**
 * The page focused one of its own fields out of nowhere, as after it rebuilt the one that had the
 * focus: the reader has not left the panel.
 */
function focusedFromNowhere(details: { reason: string; event?: Event | undefined }): boolean {
  const { reason, event } = details
  return (
    reason === 'focus-out' &&
    event?.type === 'focusin' &&
    (event as FocusEvent).relatedTarget === null
  )
}

/**
 * A floating panel anchored to its trigger on UI SDK: click or Enter opens it, Escape and an
 * outside click close it, focus moves in and returns, and it opens in the top layer above the page.
 * Open state stays with the caller (`open`/`onOpenChange`) or the trigger. Works with no provider.
 *
 * Which job, which part: a modal decision, `Dialog`; edit beside the page, `Sheet`; name an icon,
 * `Tooltip`; a list of actions, `Menu`; anywhere else, `Popover`. Rich content on hover is
 * `PopoverTrigger openOnHover`: it opens after 300 ms on the trigger (`delay`) and on press or
 * touch, so nothing hides from a phone. Hover never takes the focus; a press on the trigger keeps a
 * hovered panel open, and Escape or a press outside closes it. The page is the app's: close it on a
 * route change through `open`. A panel is right when the reader travels into it; a
 * read-only title, line, key and rows of facts on hover or focus, around a control with a panel of its own, is
 * `RichTooltip`.
 *
 * @useWhen a panel of any content hangs off one trigger, is not a decision and the reader travels into it (a filter pill, a rich hover panel, a small form)
 * @neverWhen the content is a list of actions (use `Menu`), a one-line hint on an icon (use `Tooltip`) or a card that is only read (use `RichTooltip`)
 * @instead Tooltip, Dialog, Sheet, Peek
 *
 * @example
 * <Popover>
 *   <PopoverTrigger render={<Button />}>Filters</PopoverTrigger>
 *   <PopoverContent aria-label="Filters">...</PopoverContent>
 * </Popover>
 */
export function Popover({
  present = 'auto',
  open,
  defaultOpen,
  onOpenChange,
  ...props
}: PopoverProps): ReactElement {
  const phone = useSheetPresent('auto')
  // `auto` on a phone starts anchored and escalates when the panel does not fit; it resets on close.
  const [grown, setGrown] = useState(false)
  const [hover, setHover] = useState<Hover>({})
  const presenter = useOverlayRoot<Parameters<NonNullable<SdkRootProps['onOpenChange']>>[1]>({
    present: present === 'auto' ? (phone && grown ? 'sheet' : 'popup') : present,
    open,
    defaultOpen,
    onOpenChange,
  })
  const isOpen = presenter.overlay.open
  const inLayer = use(EscapeThroughContext) !== null
  const held = useHeldForAFrame(inLayer && isOpen)
  const mountedOpen = useRef(isOpen)
  useEffect(() => {
    if (!isOpen) mountedOpen.current = false
  }, [isOpen])
  if (!isOpen && grown) setGrown(false)
  const root = held ? { ...presenter.root, open: false } : presenter.root
  const overlay = {
    ...presenter.overlay,
    ...(held && { open: false }),
    ...(present === 'auto' && phone && !grown && { escalate: () => setGrown(true) }),
  }
  return (
    <OverlayProvider value={overlay}>
      <MountedOpenContext value={mountedOpen}>
        <HoverContext value={setHover}>
          <EscapeThroughContext
            value={(details) => presenter.root.onOpenChange(false, details as never)}
          >
            <SdkPopover
              {...props}
              {...hover}
              {...root}
              onOpenChange={(next, details) => {
                // In a sheet the sheet dismisses: it takes the focus and draws the backdrop, both of
                // which the popover inside it reads as the reader having left.
                const left = details.reason === 'focus-out' || details.reason === 'outside-press'
                if (!next && left && presenter.overlay.sheet) return details.cancel()
                // A controlled popover stays; one the caller does not steer closes as before.
                if (!next && open !== undefined && focusedFromNowhere(details)) {
                  return details.cancel()
                }
                presenter.root.onOpenChange(next, details)
              }}
            />
          </EscapeThroughContext>
        </HoverContext>
      </MountedOpenContext>
    </OverlayProvider>
  )
}

/**
 * On a phone a panel that scrolls inside its anchored room asks for a sheet: its content is taller
 * than the viewport leaves it. Measured once the popup is positioned.
 */
function escalateWhenClipped(escalate: (() => void) | undefined): (el: HTMLElement | null) => void {
  return (el) => {
    if (el === null || escalate === undefined) return
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (el.scrollHeight > el.clientHeight + 1) escalate()
      }),
    )
  }
}

/**
 * The element that opens a `Popover`. It carries no look of its own: pass `render={<Button />}`, or
 * `render={<SwatchButton />}` (`basalt-ui/ui/status`) for a round color dot in a line of text.
 * `openOnHover` (with `delay` and `closeDelay`) opens the panel on hover as well as on press.
 *
 * @example
 * <PopoverTrigger render={<Button />} openOnHover>Details</PopoverTrigger>
 */
export function PopoverTrigger({
  openOnHover,
  delay,
  closeDelay,
  className,
  ...props
}: PopoverTriggerProps): ReactElement {
  const register = use(HoverContext)
  useLayoutEffect(() => {
    if (openOnHover !== true) return undefined
    register?.({
      openOnHover,
      ...(delay !== undefined && { delay }),
      ...(closeDelay !== undefined && { closeDelay }),
    })
    return () => register?.({})
  }, [register, openOnHover, delay, closeDelay])
  return (
    <SdkPopoverTrigger
      {...props}
      data-name="popover-trigger"
      className={cn('focus-ring', className)}
    />
  )
}

const nameOf = (props: PopoverName): { 'aria-label': string } | { 'aria-labelledby': string } =>
  'aria-label' in props
    ? { 'aria-label': props['aria-label'] }
    : { 'aria-labelledby': props['aria-labelledby'] }

/**
 * The panel, drawn in the top layer and positioned by UI SDK. It must be named: pass `aria-label` or
 * `aria-labelledby`, or a missing name fails to type-check. `finalFocus` and `initialFocus` name
 * where focus goes when it closes and opens.
 *
 * @example
 * <PopoverContent aria-label="Filters" side="bottom" align="start">...</PopoverContent>
 */
export function PopoverContent({
  anchor,
  side,
  align,
  sideOffset = 4,
  alignOffset,
  initialFocus,
  finalFocus,
  onKeyDown,
  className,
  children,
  ...props
}: PopoverContentProps): ReactElement {
  const overlay = useOverlay()
  const first = initialFocus === undefined ? undefined : focusFrom<SdkInitialFocus>(initialFocus)
  const last = finalFocus === undefined ? undefined : focusFrom<SdkFinalFocus>(finalFocus)
  const panel = useRef<HTMLElement | null>(null)
  useFocusOnMount(first, panel)
  const shared = {
    ref: (el: HTMLElement | null) => {
      panel.current = el
      if (overlay?.sheet !== true) escalateWhenClipped(overlay?.escalate)(el)
    },
    ...(first !== undefined && { initialFocus: first as SdkInitialFocus }),
    ...(last !== undefined && { finalFocus: last as SdkFinalFocus }),
    onKeyDown: (event: Parameters<NonNullable<SdkContentProps['onKeyDown']>>[0]): void => {
      onKeyDown?.(event)
      if (overlay?.sheet !== true) stopEscape(event)
    },
  }
  if (overlay?.sheet === true) {
    return (
      <ListSheet name={nameOf(props)}>
        <SdkPopoverContent
          {...props}
          {...shared}
          data-name="popover-content"
          // it is the sheet's scrollport, so the keyboard reaches it when nothing inside takes focus;
          // UI SDK writes its own `tabindex` over a passed one
          render={(popup) => inFlow({ ...popup, tabIndex: 0 })}
          // oxlint-disable-next-line basalt/tw-off-law -- UI SDK writes the position inline, which only !important outranks; no basalt-ui gap
          className={cn(SHEET_LIST_CLASS, 'static! m-0 p-3 text-sm')}
        >
          {children}
        </SdkPopoverContent>
      </ListSheet>
    )
  }
  const at = anchor === undefined || anchor === null ? undefined : anchorFrom<SdkAnchor>(anchor)
  return (
    <ControlScopeProvider value={null}>
      <SdkPopoverContent
        {...props}
        {...shared}
        {...(at !== undefined && { anchor: at })}
        {...(side !== undefined && { side })}
        {...(align !== undefined && { align })}
        {...(alignOffset !== undefined && { alignOffset })}
        sideOffset={sideOffset}
        collisionPadding={POPUP_GUTTER}
        data-name="popover-content"
        className={cn(TOP_LAYER, popoverContentVariants(), className)}
      >
        {children}
      </SdkPopoverContent>
    </ControlScopeProvider>
  )
}
