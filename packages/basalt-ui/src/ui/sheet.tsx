import {
  Drawer as SdkDrawer,
  DrawerBackdrop as SdkDrawerBackdrop,
  DrawerClose as SdkDrawerClose,
  DrawerContent as SdkDrawerContent,
  DrawerTitle as SdkDrawerTitle,
  DrawerTrigger as SdkDrawerTrigger,
} from '@ui-sdk/react/drawer'
import { isFocusFromKeyboard } from '@ui-sdk/core'
import { cva } from 'class-variance-authority'
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { ComponentProps, CSSProperties, ReactElement, ReactNode, RefObject } from 'react'
import {
  PANEL_BODY,
  PANEL_DIVIDER,
  PANEL_FOOTER,
  PANEL_HEADER,
  PANEL_TAG,
  PANEL_TITLE,
  PanelHandle,
  usePanelWidth,
} from '../core/panel'
import { cn } from '../core/cn'
import { ControlScopeProvider } from '../core/control-scope'
import { EscapeThroughContext } from '../core/layer-context'
import { LeaveGuardContext, useGuardedOpen, useLeaveGuard } from '../core/leave-guard'
import { useInBody } from '../core/in-body'
import { dialogs } from '../core/messages/dialogs'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { persisted } from '../core/persisted'
import { SheetToolsContext } from '../core/sheet-tools'
import type { ControlHandle } from '../core/ports'
import { buttonVariants } from './button'
import type { DialogAction } from './dialog'
import { headerActions } from './header-actions'
import { LeaveConfirm } from './leave-confirm'
import { focusFrom } from './popup-anchor'

/** A layout effect where there is a layout (the browser), a plain effect on the server: a primitive imports nothing from `common/`, so `eject` can seed it alone. */
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

type Present = 'bottom' | 'right' | 'auto'

/**
 * A height a bottom sheet rests at besides its content height: `peek` is a fifth of the viewport (a
 * result over a page that stays in view), `third` is a third (a record drawer), `half` is 50 %,
 * `full` is 90 % (the sheet never covers the status bar). Above a `bottomInset` the viewport is
 * what is left over the bar.
 */
export type SheetSnap = 'peek' | 'third' | 'half' | 'full'

/** The viewport fractions UI SDK's `snapPoints` takes (a number up to 1 is a fraction of the height). */
const SNAP_FRACTION: Record<SheetSnap, number> = {
  peek: 0.2,
  third: 1 / 3,
  half: 0.5,
  full: 0.9,
}

/** The `auto` flip: bottom below this width, right from it (the `md` breakpoint, 840 px; pinned to `SIZE_CLASSES.medium` by sheet.test.tsx). */
const WIDE = '(min-width: 840px)'

/** Whether a sheet that asks for snap points has content taller than its first one: unknown until measured. */
type Fit = 'unknown' | 'fits' | 'taller'

/**
 * What the content part reads from `Sheet`: the resolved edge, whether it rests at snap points now,
 * whether it takes its full height whatever it holds, the CSS length it leaves free below, the first
 * snap's viewport fraction when it asked for them (`null` otherwise), whether it leaves the
 * page live, and where the content reports whether it is taller than that first snap.
 */
type SheetFrame = {
  present: Present
  snapped: boolean
  first: number | null
  fill: boolean
  inset: string | null
  modeless: boolean
  report: (fit: Fit) => void
}

const FrameContext = createContext<SheetFrame>({
  present: 'auto',
  snapped: false,
  first: null,
  fill: false,
  inset: null,
  modeless: false,
  report: () => {},
})

/** The narrowest a right sheet goes: a form's label and field side by side. */
const SHEET_MIN = 320
/** The widest: never closer than 3rem to the viewport's start edge. */
const SHEET_MAX = 'calc(100vw - 3rem)'

/** The width a right sheet was dragged to, on the device; `null` is the class's width. */
const sheetWidth = (): ReturnType<typeof persisted<number | null>> =>
  persisted<number | null>('panel:sheet:width', {
    version: 1,
    initial: null,
    schema: {
      '~standard': {
        validate: (value) =>
          value === null || (typeof value === 'number' && Number.isFinite(value) && value > 0)
            ? { value: value as number | null }
            : { issues: [{ message: 'rejected' }] },
      },
    },
  })

/** The device's safe areas stay clear of the panel: the home indicator under a bottom sheet, the notch beside it. */
const BOTTOM_INSET =
  'pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]'
const RIGHT_INSET =
  'pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)]'

/**
 * A bottom sheet hugs its content up to 90 % of the viewport; with `snapPoints` and content taller
 * than the first one it is that tall and rests lower. While it leaves it keeps the height it had
 * (`--sheet-rest-h`, written by `PopupWatch`), so a list that unmounts first never shrinks it mid-slide.
 */
const BOTTOM = `max-h-[90dvh] w-full max-w-full rounded-t-card ${BOTTOM_INSET} data-ending-style:h-(--sheet-rest-h,auto)`

/**
 * The `SheetContent` cva table: a panel on an edge, its header, body and footer drawn inside it
 * (no padding of its own). UI SDK slides it, so no class here moves it. `bottom` hugs its content
 * up to 90dvh, `right` is a full-height column 360 px wide (a `w-80`, `w-90`, `w-120` or
 * `w-160` class in `className` picks 320, 360, 480 or 640; a bottom sheet given one never gets wider
 * than the viewport), and `auto` is the `bottom` table: `Sheet`
 * resolves `auto` to `bottom` below the `md` breakpoint and `right` from it, and hands `SheetContent`
 * the result. The axis is set on `Sheet`, not on the content.
 *
 * @example
 * sheetContentVariants({ present: 'right' }) // class string for a hand-built popup
 */
export const sheetContentVariants = cva(
  'relative flex flex-col overflow-hidden bg-popover text-foreground shadow-overlay outline-none',
  {
    variants: {
      present: {
        bottom: BOTTOM,
        right: `h-full w-90 max-w-full ${RIGHT_INSET}`,
        auto: BOTTOM,
      },
    },
    defaultVariants: { present: 'auto' },
  },
)

/** The pill on a bottom sheet's top edge: it says the panel drags, and it is a drag handle in itself. */
const GRABBER = (
  <div
    data-panel="grabber"
    aria-hidden="true"
    className="flex h-6 shrink-0 touch-none items-end justify-center pb-1"
  >
    <span className="h-1 w-9 rounded-full bg-line" />
  </div>
)

/**
 * Each part's `data-name` to the `data-slot` UI SDK gives its element. Read by the generator for
 * `SLOTS` and `UI_SDK_PARTS`.
 */
export const sheetParts = {
  'sheet-trigger': 'drawer-trigger',
  'sheet-content': 'drawer-content',
  'sheet-title': 'drawer-title',
  'sheet-close': 'drawer-close',
} as const

type Layout<P> = Omit<P, 'className'> & {
  /** Layout only (`w-120`, `mt-2`). Display and height belong to the part. */
  className?: string
}

type SdkRootProps = ComponentProps<typeof SdkDrawer>
type SdkContentProps = ComponentProps<typeof SdkDrawerContent>
type SdkInitialFocus = NonNullable<SdkContentProps['initialFocus']>
type SdkFinalFocus = NonNullable<SdkContentProps['finalFocus']>

type SheetBase = Pick<
  SdkRootProps,
  | 'children'
  | 'open'
  | 'defaultOpen'
  | 'onOpenChange'
  | 'onOpenChangeComplete'
  | 'controller'
  | 'modal'
> & {
  /** A press outside leaves it open: only Escape, a swipe and the close button dismiss it. */
  disablePointerDismissal?: boolean
  /** The edge it opens from. `auto` is the bottom on a phone and the right edge from 840 px. */
  present?: Present
  /**
   * Where a bottom sheet rests besides its content height (`peek` 20 %, `third`, `half`, `full`
   * 90 %), smallest first: `['half', 'full']` opens
   * at half the viewport and drags to 90 %; a drag down from the lowest point dismisses. Content that
   * fits the first point opens at its own height with no drag stops; the points apply only to content
   * taller than the first, or to any content with `fill`. Unset, the sheet has one rest, at its
   * content height capped at 90dvh. A right sheet ignores it.
   */
  snapPoints?: readonly SheetSnap[]
  /** The rest it opens at, one of `snapPoints`; unset, the first. */
  defaultSnapPoint?: SheetSnap
  /**
   * The rest it stands at, for a caller that holds it: a drag reports through `onSnapPointChange`
   * and moves the sheet only once this changes. It stays what the caller holds across a close.
   */
  snapPoint?: SheetSnap
  /** Called with the rest a drag settles on. A close is not a rest: `onOpenChange` reports it. */
  onSnapPointChange?: (snapPoint: SheetSnap) => void
  /** A fling moves one rest at a time; by default its speed may carry it past rests. */
  snapToSequentialPoints?: boolean
  /**
   * A bottom sheet is as tall as its highest rest (90 % with no `snapPoints`) whatever it holds, so
   * short content has the same rests as long content.
   */
  fill?: boolean
  /**
   * The height of a pinned bottom bar the sheet stands on, as pixels or a CSS length
   * (`'var(--bar-h, 0px)'`): the sheet and its scrim end above it. The shell's own phone section bar is
   * `'var(--basalt-phone-bar-h, 0px)'`. The bar takes taps under a `modeless` sheet; a modal one keeps
   * it in view, and a tap on it dismisses. A right sheet ignores it.
   */
  bottomInset?: number | string
  /**
   * A drawer over a page that stays live: no scrim, nothing inert, a tap on the page behind passes
   * through, and only Escape or the close button dismisses it. A record drawer under a table.
   */
  modeless?: boolean
}

/** A boolean handle is open while `true`; a string handle (a URL field naming a record) while non-empty. */
export type SheetState = ControlHandle<boolean> | ControlHandle<string>

export type SheetProps =
  | (SheetBase & { state?: undefined })
  | (Omit<SheetBase, 'open' | 'defaultOpen' | 'onOpenChange'> & {
      /** Open while the handle is `true` (boolean) or non-empty (string); closing calls `clear()`. */
      state: SheetState
      open?: never
      defaultOpen?: never
      onOpenChange?: never
    })
export type SheetTriggerProps = Layout<ComponentProps<typeof SdkDrawerTrigger>>
export type SheetContentProps = Layout<
  Omit<SdkContentProps, 'title' | 'initialFocus' | 'finalFocus' | 'ref' | 'container' | 'children'>
> & {
  children?: ReactNode
  /** The accessible name and the visible heading. Required. */
  title: ReactNode
  /** A short mono tag before the title (`#12`). */
  tag?: string | undefined
  /** Icon actions in the header between the title and the close, at most four. Not rendered with `plain`. */
  actions?: readonly DialogAction[]
  /** A band under the scrolling body for a form's actions. */
  footer?: ReactNode
  /**
   * No header and no close button: the children fill the sheet, and `title` only names it for
   * assistive tech. A picker's list (`Select`, `Menu`, `Combobox`) opens in a plain sheet on a
   * phone.
   */
  plain?: boolean
  /**
   * Where focus goes when it opens: a ref, an element, a selector, a function, or `false`. Left
   * out, a keyboard gets the first control, and a pointer or a finger the sheet itself.
   */
  initialFocus?: SdkInitialFocus | RefObject<HTMLElement | null> | boolean | undefined
  /** Where focus goes when it closes. The default is what had it before. */
  finalFocus?: SdkFinalFocus | RefObject<HTMLElement | null> | boolean | undefined
  ref?: ((el: HTMLDivElement | null) => void) | RefObject<HTMLDivElement | null> | undefined
}
type SheetFrameProps = Layout<Omit<SdkContentProps, 'title' | 'children'>> & {
  children?: ReactNode
  ref?: (el: HTMLDivElement | null) => void
  /** Drawn after the children: a right sheet's resize handle. */
  handle?: ReactNode
}
export type SheetTitleProps = Layout<ComponentProps<typeof SdkDrawerTitle>>
export type SheetCloseProps = Layout<ComponentProps<typeof SdkDrawerClose>>

/** The `auto` width flip as an external store: the server and the hydration pass read `false`. */
const subscribeWide = (notify: () => void): (() => void) => {
  // the one viewport read a primitive makes: the swipe axis
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}
// the same swipe-axis read
const readWide = (): boolean => window.matchMedia(WIDE).matches
const serverWide = (): boolean => false

/**
 * A panel beside the page on UI SDK's drawer: edit a record without leaving it. `present="auto"`
 * moves it with the width: one media query read picks the edge and the swipe-to-dismiss axis, and
 * it reads as narrow on the server and during hydration, so server and client markup never differ.
 * Open state stays with the caller or the trigger, or binds to a handle: `state` is a boolean field
 * (open while true) or a string field (open while non-empty, the record a URL names), and closing
 * calls its `clear()`, as `PageAside`'s `state` does. A string-bound sheet opens by writing the
 * field (a `SheetTrigger` cannot name a record), a boolean-bound one also by its trigger. Works with no provider.
 *
 * Unsaved edits are guarded: while a basalt form inside (`useAppForm`, `FormFooter`) differs from its
 * defaults, Escape, an outside press, a swipe and every close button first ask `Discard unsaved
 * changes?`, and the caller's `onOpenChange(false)` (or the bound handle's `clear()`) runs only once the
 * reader discards. A sheet with no dirty form closes at once.
 *
 * A bottom sheet opens in one motion from the edge, at its content's height, and leaves at the same
 * height: nothing resizes after it is on screen. `snapPoints` (`peek`, `third`, `half`, `full`) apply
 * only to content taller than the first point; shorter content has no drag stops, unless `fill` makes
 * the sheet as tall as its highest rest. `defaultSnapPoint` names the rest it opens at,
 * `onSnapPointChange` reports the one a drag settles on and `snapPoint` holds it. `modeless` makes it a
 * drawer over a live page: no scrim, nothing inert, a record's short drawer under a table
 * (`snapPoints={['third', 'full']}`). `bottomInset` stands a bottom sheet on a pinned bottom bar.
 *
 * @useWhen a record is edited or inspected beside the page and the page behind stays in view (modal decision: `Dialog`)
 * @neverWhen the question is a yes or no (use `Dialog`, or `AlertDialog` for a destructive confirm)
 * @instead Dialog, Dock, Peek
 *
 * @example
 * <Sheet>
 *   <SheetTrigger render={<Button />}>Edit</SheetTrigger>
 *   <SheetContent title="Edit record">Form</SheetContent>
 * </Sheet>
 *
 * @example
 * // The open record is the URL field `edit`: open while it is set, Close clears it.
 * <Sheet state={store.field.edit}>
 *   <SheetContent title="Edit order">Form</SheetContent>
 * </Sheet>
 *
 * @example
 * // One set of rests whatever opened it, standing on the page's bottom bar, which stays live.
 * <Sheet open={open} modeless fill bottomInset={barHeight} snapPoints={['peek', 'half', 'full']}
 *   defaultSnapPoint="half" onSnapPointChange={setRest}>
 *   <SheetContent title="People">List</SheetContent>
 * </Sheet>
 */
export function Sheet(props: SheetProps): ReactElement {
  const { state, ...rest } = props
  return state === undefined ? <PlainSheet {...rest} /> : <BoundSheet {...rest} state={state} />
}

/** Reads the handle by its value's type: a hook cannot be conditional, so the bound form is its own component. */
function BoundSheet({
  state,
  ...props
}: Omit<SheetBase, 'open' | 'defaultOpen' | 'onOpenChange'> & { state: SheetState }): ReactElement {
  const [value, set] = (state as ControlHandle<boolean | string>).useValue()
  const open = typeof value === 'string' ? value !== '' : value
  return (
    <PlainSheet
      {...props}
      open={open}
      onOpenChange={(next) => {
        if (next) {
          if (typeof value === 'boolean') set(true)
        } else {
          state.clear()
        }
      }}
    />
  )
}

/**
 * A drawer that mounts open skips its entrance. A sheet mounted open (a record panel, a list sheet
 * whose chunk loaded after the tap) mounts closed and opens in the layout pass, before paint.
 */
function useOpensFromClosed(open: boolean): boolean {
  const [armed, setArmed] = useState(!open)
  useIsomorphicLayoutEffect(() => setArmed(true), [])
  return armed && open
}

function PlainSheet({
  present = 'auto',
  snapPoints,
  defaultSnapPoint,
  snapPoint,
  onSnapPointChange,
  fill = false,
  bottomInset,
  modeless = false,
  disablePointerDismissal = false,
  snapToSequentialPoints = false,
  modal,
  open,
  defaultOpen,
  onOpenChange,
  ...props
}: SheetBase): ReactElement {
  const { guard, owned } = useLeaveGuard()
  const guarded = useGuardedOpen({ guard, open, defaultOpen, onOpenChange })
  const wide = useSyncExternalStore(subscribeWide, readWide, serverWide)
  const resolved: Present = present === 'auto' ? (wide ? 'right' : 'bottom') : present
  const bottom = resolved !== 'right'
  const wanted = bottom && snapPoints !== undefined && snapPoints.length > 0
  const shown = useOpensFromClosed(guarded.open)
  const [fit, setFit] = useState<Fit>('unknown')
  // Without `fill`, snap points come only with content taller than the first one: content that fits
  // opens at its own height.
  const snapped = wanted && (fill || fit === 'taller')
  const frame: SheetFrame = {
    present: resolved,
    snapped,
    first: wanted ? SNAP_FRACTION[snapPoints[0]!] : null,
    fill: bottom && fill,
    inset:
      !bottom || bottomInset === undefined
        ? null
        : typeof bottomInset === 'number'
          ? `${bottomInset}px`
          : bottomInset,
    modeless,
    report: setFit,
  }
  return (
    <LeaveGuardContext value={guard}>
      <FrameContext value={frame}>
        <EscapeThroughContext value={(details) => guarded.onOpenChange(false, details as never)}>
          <SdkDrawer
            {...props}
            open={shown}
            onOpenChange={guarded.onOpenChange}
            side={resolved === 'right' ? 'right' : 'bottom'}
            // one motion for touch, pen and mouse, and the sheet's own box stays what CSS says
            driver="pointer"
            {...(modeless ? { modal: false } : modal !== undefined && { modal })}
            {...((modeless || disablePointerDismissal) && { closeOnOutsidePress: false })}
            {...(snapToSequentialPoints && { physics: { skipSnapPoints: false } })}
            {...(snapped && {
              snapPoints: snapPoints.map((snap) => SNAP_FRACTION[snap]),
              defaultSnapPoint: SNAP_FRACTION[defaultSnapPoint ?? snapPoints[0]!],
              ...(snapPoint !== undefined && { snapPoint: SNAP_FRACTION[snapPoint] }),
              onSnapPointChange: (point) => {
                const next = snapPoints.find((snap) => SNAP_FRACTION[snap] === point)
                if (next !== undefined) onSnapPointChange?.(next)
              },
            })}
          />
        </EscapeThroughContext>
      </FrameContext>
      {owned && <LeaveConfirm guard={guard} />}
    </LeaveGuardContext>
  )
}

/**
 * Sits in the popup and watches it, before paint. It stands the viewport on `bottomInset`, keeps the
 * part of a lower rest that hangs below the edge clear (`--sheet-offset`), keeps the height the popup rests at
 * (`--sheet-rest-h`), frozen once the popup starts to leave, and, for a sheet that asked for snap
 * points, reports whether the content is taller than the first one. It measures the popup hugging its
 * content, so a fit decided here costs no second resize after the sheet is on screen; a sheet that
 * snapped stays snapped until it closes.
 */
function PopupWatch({
  first,
  snapped,
  inset,
  report,
}: {
  first: number | null
  snapped: boolean
  inset: string | null
  report: (fit: Fit) => void
}): ReactElement {
  const mark = useRef<HTMLSpanElement | null>(null)
  useIsomorphicLayoutEffect(() => {
    const popup = mark.current?.closest<HTMLElement>('[data-name="sheet-content"]')
    if (popup === null || popup === undefined) return undefined
    if (inset !== null) popup.parentElement?.style.setProperty('--sheet-inset', inset)
    const note = (): void => {
      if (popup.hasAttribute('data-ending-style')) return
      popup.style.setProperty('--sheet-rest-h', `${popup.offsetHeight}px`)
      const room = popup.parentElement?.clientHeight ?? 0
      // UI SDK shows its full-screen viewport a step after the popup mounts: nothing is measured
      // against a box that still hugs the popup.
      if (room === 0 || popup.parentElement?.style.position !== 'fixed') return
      const rest = Number(popup.getAttribute('data-snap-point') ?? Number.NaN)
      // `offsetHeight` is whole and a rest is not (90% of 844 is 759.6): under a pixel nothing hangs,
      // and a fraction of one is a padding off the spacing scale.
      const hang = snapped && rest <= 1 ? popup.offsetHeight - rest * room : 0
      popup.style.setProperty('--sheet-offset', `${hang >= 1 ? hang : 0}px`)
      if (first === null || snapped) return
      report(popup.offsetHeight > first * room + 1 ? 'taller' : 'fits')
    }
    note()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(note)
    observer.observe(popup)
    if (popup.parentElement !== null) observer.observe(popup.parentElement)
    const rests = new MutationObserver(note)
    rests.observe(popup, { attributeFilter: ['data-snap-point'] })
    return () => {
      observer.disconnect()
      rests.disconnect()
    }
  }, [first, snapped, inset, report])
  // A closed sheet forgets it: the next open measures its content again.
  useIsomorphicLayoutEffect(() => () => report('unknown'), [report])
  return <span ref={mark} hidden />
}

/**
 * The element that opens a `Sheet`. It carries no look of its own: pass `render={<Button />}`.
 *
 * @example
 * <SheetTrigger render={<Button />}>Edit</SheetTrigger>
 */
export function SheetTrigger({ className, ...props }: SheetTriggerProps): ReactElement {
  return (
    <SdkDrawerTrigger
      {...props}
      data-name="sheet-trigger"
      className={cn('focus-ring', className)}
    />
  )
}

// The first call starts UI SDK's key and press tracking: made as this module loads, so the key that
// opens a sheet mounted on demand is already counted.
isFocusFromKeyboard()

const TABBABLE =
  'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]:not([contenteditable="false"])'

/**
 * Where an opening sheet puts focus: what took it already (an autofocused field), the first control
 * for a keyboard, else the sheet itself (`null`), so a pointer draws no ring and raises no
 * on-screen keyboard.
 */
function openingFocus(popup: HTMLElement | null): HTMLElement | null {
  if (popup === null) return null
  const active = popup.ownerDocument.activeElement
  if (active instanceof HTMLElement && active !== popup && popup.contains(active)) return active
  if (!isFocusFromKeyboard()) return null
  const controls = [...popup.querySelectorAll<HTMLElement>(TABBABLE)]
  const tabbable = (el: HTMLElement): boolean =>
    el.tabIndex >= 0 &&
    !el.matches(':disabled, [type="hidden"]') &&
    el.closest('[inert], [hidden]') === null &&
    el.checkVisibility?.({ visibilityProperty: true }) !== false
  return controls.find(tabbable) ?? null
}

/** A mouse drag on the body selects text; touch and pen still drag the sheet from it. */
const keepSelection = (event: { pointerType: string; currentTarget: Element }): void => {
  event.currentTarget.toggleAttribute('data-drawer-no-drag', event.pointerType === 'mouse')
}

/**
 * The frame every sheet is drawn in: the scrim and the popup with its grabber and safe-area padding,
 * in UI SDK's viewport in the top layer. `SheetContent` fills it with the panel anatomy, or with the
 * bare children under `plain`.
 */
function SheetFrame({ className, handle, children, ...props }: SheetFrameProps): ReactElement {
  const { present, snapped, first, fill, inset, modeless, report } = useContext(FrameContext)
  const right = present === 'right'
  const inBody = useInBody()
  const drawn = (
    <>
      {!modeless && (
        <SdkDrawerBackdrop
          className="fixed inset-0 bg-scrim"
          {...(inset !== null && { style: { bottom: inset } })}
        />
      )}
      <SdkDrawerContent
        {...props}
        data-name="sheet-content"
        {...(inset !== null && { 'data-sheet-inset': '' })}
        className={cn(
          sheetContentVariants({ present }),
          fill && 'h-[90dvh]',
          snapped &&
            'h-[90dvh] max-h-none pb-[calc(env(safe-area-inset-bottom)+var(--sheet-offset,0px))]',
          // The bar below takes the home indicator, and the viewport ends at its top edge, so the
          // sheet's 90 % is a share of what is above it.
          inset !== null && 'max-h-[90%] pb-0',
          inset !== null && (fill || snapped) && 'h-[90%]',
          inset !== null && snapped && 'max-h-none pb-(--sheet-offset,0px)',
          className,
        )}
      >
        {!right && <PopupWatch first={first} snapped={snapped} inset={inset} report={report} />}
        {!right && GRABBER}
        <div className="flex min-h-0 flex-1 flex-col" onPointerDownCapture={keepSelection}>
          {children}
        </div>
        {/* Last in the tab order, so an opening sheet focuses its own controls, never the resize handle. */}
        {handle}
      </SdkDrawerContent>
    </>
  )
  return <ControlScopeProvider value={null}>{inBody(drawn)}</ControlScopeProvider>
}

/**
 * The sheet panel with its backdrop, drawn in the one panel anatomy `Peek`, `Dock` and
 * `PageAside` share: a header at the bar height (`tag`, `title`, `actions`, the close button), a
 * body that scrolls and an optional `footer` band for a form's actions. `title` is required and
 * names the sheet; the corner close button is named by the `common.close` message. On the right
 * edge a handle on its start edge resizes it (pointer, or ArrowLeft and ArrowRight on the focused
 * handle, Enter or a double click to reset), and the device remembers the width.
 *
 * @example
 * <SheetContent title="Edit record" footer={<Button type="submit">Save</Button>}>Form</SheetContent>
 */
export function SheetContent({
  title,
  tag,
  actions,
  footer,
  plain,
  className,
  style,
  ref,
  initialFocus,
  finalFocus,
  children,
  ...props
}: SheetContentProps): ReactElement {
  const { present } = useContext(FrameContext)
  const tools = useContext(SheetToolsContext)
  const t = useMessages(dialogs, common)
  const popup = useRef<HTMLDivElement | null>(null)
  const width = usePanelWidth({ store: sheetWidth(), name: 'sheet', min: SHEET_MIN })
  const right = present === 'right'
  const typed = actions === undefined || actions.length === 0 ? null : headerActions(actions)
  const extras = tools !== null && tools !== undefined && tools !== false
  const sized: CSSProperties | undefined = right
    ? { maxWidth: SHEET_MAX, ...(width.width !== null && { width: `${width.width}px` }) }
    : undefined
  const opening =
    initialFocus === undefined || initialFocus === true
      ? () => openingFocus(popup.current)
      : focusFrom<SdkInitialFocus>(initialFocus)
  const closing = finalFocus === undefined ? undefined : focusFrom<SdkFinalFocus>(finalFocus)
  return (
    <SheetFrame
      {...props}
      {...(opening !== undefined && { initialFocus: opening as SdkInitialFocus })}
      {...(closing !== undefined && { finalFocus: closing as SdkFinalFocus })}
      ref={(el: HTMLDivElement | null) => {
        popup.current = el
        if (typeof ref === 'function') ref(el)
        else if (ref) ref.current = el
      }}
      style={typeof style === 'function' ? style : { ...style, ...sized }}
      {...(className !== undefined && { className })}
      handle={
        right && (
          <PanelHandle
            panel={popup}
            min={SHEET_MIN}
            label={t('common.resizePanel')}
            onResize={width.resize}
            onCommit={width.commit}
          />
        )
      }
    >
      {/* The tools are this sheet's alone: a sheet or a menu inside it starts with none. */}
      <SheetToolsContext value={null}>
        {plain === true ? (
          <>
            <SheetTitle className="sr-only">{title}</SheetTitle>
            {children}
          </>
        ) : (
          <>
            {/* A div: in a portal a <header> is a second banner landmark beside the page's own. */}
            <div data-panel="header" className={PANEL_HEADER}>
              {tag !== undefined && <span className={PANEL_TAG}>{tag}</span>}
              <SheetTitle className={PANEL_TITLE}>{title}</SheetTitle>
              <div className="flex shrink-0 items-center gap-1">
                {tools}
                {typed}
                {(extras || typed !== null) && (
                  <span aria-hidden="true" className={PANEL_DIVIDER} />
                )}
                <SheetClose data-panel="close" />
              </div>
            </div>
            {/* A native scroll, so the sheet renders only its own slots. */}
            <div
              data-panel="body"
              className={cn(PANEL_BODY, 'flex flex-col gap-4 overflow-y-auto')}
            >
              {children}
            </div>
            {footer !== undefined && footer !== null && footer !== false && (
              <div data-panel="footer" className={PANEL_FOOTER}>
                {footer}
              </div>
            )}
          </>
        )}
      </SheetToolsContext>
    </SheetFrame>
  )
}

/**
 * The sheet's heading. `SheetContent` renders it from its `title`.
 *
 * @example
 * <SheetTitle>Edit record</SheetTitle>
 */
export function SheetTitle({ className, ...props }: SheetTitleProps): ReactElement {
  return (
    <SdkDrawerTitle
      {...props}
      data-name="sheet-title"
      className={cn('text-base font-medium text-foreground', className)}
    />
  )
}

/**
 * Closes the sheet. With no children it is the corner glyph, named by the `common.close` message;
 * with children it is a bare close trigger: pass `render={<Button />}` for a Cancel button.
 *
 * @example
 * <SheetClose render={<Button variant="ghost" />}>Cancel</SheetClose>
 */
export function SheetClose({ className, children, ...props }: SheetCloseProps): ReactElement {
  const t = useMessages(dialogs, common)
  if (children !== undefined) {
    return (
      <SdkDrawerClose {...props} data-name="sheet-close" className={cn('focus-ring', className)}>
        {children}
      </SdkDrawerClose>
    )
  }
  return (
    <SdkDrawerClose
      aria-label={t('common.close')}
      {...props}
      data-name="sheet-close"
      className={cn(buttonVariants({ variant: 'ghost', size: 'sm', shape: 'icon' }), className)}
    >
      <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
        <path
          d="M4 4l8 8M12 4l-8 8"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </SdkDrawerClose>
  )
}
