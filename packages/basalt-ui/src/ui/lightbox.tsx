import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { cva } from 'class-variance-authority'
import { Fragment, useEffect, useRef, useState } from 'react'
import type {
  ImgHTMLAttributes,
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  ReactElement,
  ReactNode,
  UIEvent,
} from 'react'
import { cn } from '../core/cn'
import { ControlScopeProvider } from '../core/control-scope'
import { common } from '../core/messages/common'
import { lightbox } from '../core/messages/lightbox'
import { useMessages } from '../core/messages/use-messages'
import { Button } from './button'
import { DialogClose, DialogTitle } from './dialog'

/**
 * The `Lightbox` cva table: the viewer fills the screen on every device and pointer, on the popup
 * surface, with the notch and home-bar insets on its padding. No axes.
 *
 * @example
 * lightboxVariants() // class string for a hand-built viewer popup
 */
export const lightboxVariants = cva(
  'fixed inset-0 z-overlay flex flex-col gap-3 bg-popover p-3 pt-[calc(0.75rem+env(safe-area-inset-top))] pr-[calc(0.75rem+env(safe-area-inset-right))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] pl-[calc(0.75rem+env(safe-area-inset-left))] text-foreground outline-none transition-opacity duration-fast ease-enter data-ending-style:ease-exit data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none',
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const lightboxParts = ['lightbox'] as const

/** How far a horizontal drag must travel, in px, before it pages. */
const SWIPE = 48
/** A swipe is mostly sideways: the horizontal travel must beat the vertical by this factor. */
const SWIPE_SLOPE = 1.5
/** How far a downward drag must travel, in px, before `swipeDownToClose` closes the viewer. */
const SWIPE_CLOSE = 96
/** A touch that moves less than this, in px, is a tap. */
const TAP = 10
/** The stage fills the screen, so a candidate list without `sizes` is judged against the viewport. */
const STAGE_SIZES = '100vw'
/** The thumbnail box, 4 rem on a coarse pointer: what `thumbSrcSet` candidates are judged against. */
const THUMB_SIZES = '64px'
/** Thumbnails the strip draws on each side of the one in its middle. */
const THUMB_WINDOW = 60
/** One thumbnail plus its gap, in px, where nothing is measured (no layout). */
const THUMB_PITCH = 64
/** The width `n` thumbnails and the gaps between them would take, for the spacers of the window. */
const thumbRun = (n: number): string =>
  `calc(${n} * (var(--basalt-lightbox-thumb) + 0.5rem) - 0.5rem)`

/** One picture of a `Lightbox`. */
export type LightboxItem = {
  /** The full-size picture. */
  src: string
  /** What the picture shows: its accessible name, and the thumbnail's. */
  alt: string
  /** A line under the picture. */
  caption?: ReactNode
  /** A small version for the thumbnail strip; `src` when absent. */
  thumb?: string
  /** Responsive candidates for the stage (`srcset`); `src` stays the fallback. The neighbour fetch reads the same list. */
  srcSet?: string
  /** What the stage's width is, for `srcSet` to choose by; `100vw` when absent. */
  sizes?: string
  /** Responsive candidates for the thumbnail (`srcset`); `thumb` or `src` stays the fallback. */
  thumbSrcSet?: string
}

/** The attributes of one `<img>` the viewer draws, for `renderImage` to put on its own element. */
export type LightboxImageProps = ImgHTMLAttributes<HTMLImageElement>

/**
 * Why the viewer asks to change `open`: Base UI's reasons (`escape-key`, `close-press`, `outside-press`,
 * `focus-out`, ...) and `swipe-down` from `swipeDownToClose`. Ignoring the call, or `cancel()`, keeps it open.
 */
export type LightboxOpenChangeDetails = {
  reason: BaseDialog.Root.ChangeEventReason | 'swipe-down'
  event: Event
  cancel: () => void
}

export type LightboxProps = {
  /** The pictures, in order. With none, nothing renders. */
  items: readonly LightboxItem[]
  /** The picture shown. Held by the caller, so the page can open the viewer on the one that was tapped. */
  index: number
  onIndexChange: (index: number) => void
  open: boolean
  /** Asked on every close. The caller owns `open`: to keep it open (Escape closes a help panel first), do not set it. */
  onOpenChange: (open: boolean, details: LightboxOpenChangeDetails) => void
  /** The viewer's accessible name and its visible title: "Step photos". */
  label: string
  /** The strip of thumbnails under the picture. On by default when there is more than one picture. Toggle it at runtime. */
  thumbnails?: boolean
  /** Buttons for the picture shown (a like, a download menu, a strip toggle), between the counter and the close. */
  actions?: ReactNode
  /** Drawn inside the viewer after the strip, for a panel the viewer does not own (a shortcut help). */
  children?: ReactNode
  /**
   * Called first on every key inside the viewer. `preventDefault()` stops the built-in paging, so a
   * caller can take a key (`L` likes, `F` toggles the strip) or hold an arrow for its own panel.
   */
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void
  /**
   * Draws every picture itself, the stage and each thumbnail, so an app can use its own `<img>`
   * (one that refetches a signed URL when a load fails). Spread `props` on the element it returns.
   * The stage's element is remounted per picture, so its state starts over.
   */
  renderImage?: (props: LightboxImageProps, role: 'stage' | 'thumb') => ReactNode
  /** Whether the header, buttons, strip and caption show. Held here when absent. */
  chrome?: boolean
  onChromeChange?: (chrome: boolean) => void
  /** A touch tap on the picture hides and shows the chrome. Off by default. */
  tapTogglesChrome?: boolean
  /** A downward touch drag on the picture closes the viewer. Off by default; it takes the picture's vertical pan. */
  swipeDownToClose?: boolean
}

function Chevron({ turn }: { turn: 'start' | 'end' }): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      className={cn('size-icon', turn === 'start' ? 'rtl:rotate-180' : 'rotate-180 rtl:rotate-0')}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M10 3 5 8l5 5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** The drag that pages: down and up within one pointer, mostly sideways. Returns the step, or 0. */
function swipeStep(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(dy) * SWIPE_SLOPE) return 0
  return dx < 0 ? 1 : -1
}

/** "Previous" is the reading start: the left of a left-to-right page, the right of a right-to-left one. */
const rtl = (node: HTMLElement): boolean => getComputedStyle(node).direction === 'rtl'

const clamp = (n: number, last: number): number => Math.min(Math.max(n, 0), last)

/** From one thumbnail's start to the next one's, as laid out. */
function thumbPitch(strip: HTMLElement): number {
  const width = strip.querySelector('button')?.offsetWidth ?? 0
  return width > 0 ? width + (parseFloat(getComputedStyle(strip).columnGap) || 0) : THUMB_PITCH
}

/**
 * A full-screen picture viewer: one picture at a time with its caption, a "3 of 12" counter,
 * previous and next buttons, a strip of thumbnails, and Escape or the corner close to leave. It
 * pages by the arrow keys (Home and End jump to the ends), by a sideways swipe and by a drag along
 * the strip (one picture per thumbnail travelled), in reading direction, and it stops at the first
 * and last picture. The caller holds `open` and `index`, so a grid of thumbnails opens it on the
 * one that was tapped. Built on `Dialog`: focus is trapped,
 * the page behind is inert, and the neighbours of the shown picture are fetched ahead. The strip
 * draws only the thumbnails around its middle, so a gallery of thousands opens like a small one.
 *
 * A public photo viewer adds to it: `actions` for per-picture buttons, `srcSet` and `sizes` on an
 * item, `renderImage` for the app's own retrying `<img>`, `onKeyDown` to take a key and
 * `onOpenChange` to keep it open, `tapTogglesChrome` and `swipeDownToClose` on touch, and
 * `children` for a panel of the app's own.
 *
 * @useWhen a picture, a step photo or a gallery opens full size and pages by key, button, swipe or thumbnail
 * @neverWhen the content is not pictures (use `Dialog`) or the pictures sit in the page and need no full-screen (use a `CardGrid`)
 * @instead Dialog, CardGrid
 * @example
 * const [shown, setShown] = useState<number | null>(null)
 * <Lightbox
 *   label="Step photos"
 *   items={photos}
 *   open={shown !== null}
 *   index={shown ?? 0}
 *   onIndexChange={setShown}
 *   onOpenChange={(open) => !open && setShown(null)}
 * />
 */
export function Lightbox({
  items,
  index,
  onIndexChange,
  open,
  onOpenChange,
  label,
  thumbnails,
  actions,
  children,
  onKeyDown: onCallerKeyDown,
  renderImage,
  chrome,
  onChromeChange,
  tapTogglesChrome = false,
  swipeDownToClose = false,
}: LightboxProps): ReactElement | null {
  const t = useMessages(lightbox, common)
  const start = useRef<{ x: number; y: number; id: number } | null>(null)
  const popupRef = useRef<HTMLDivElement | null>(null)
  const [heldChrome, setHeldChrome] = useState(true)
  const chromeShown = chrome ?? heldChrome
  // A state, not a ref: the strip mounts inside the portal, and its arrival must run the scroll effect.
  const [strip, setStrip] = useState<HTMLUListElement | null>(null)
  const last = items.length - 1
  const at = clamp(index, last)
  const item = items[at]
  const showStrip = (thumbnails ?? items.length > 1) && items.length > 1
  // One picture has no neighbour to page to: no arrows and no "1 of 1" counter.
  const lone = items.length === 1
  // The thumbnail in the middle of the drawn window: the shown one, until the strip is scrolled away.
  const [scrolled, setScrolled] = useState({ at, middle: at })
  if (scrolled.at !== at || (!(open && showStrip) && scrolled.middle !== at)) {
    setScrolled({ at, middle: at })
  }
  // Clamped, as the list may have shrunk under a window that was scrolled away.
  const middle = scrolled.at === at ? clamp(scrolled.middle, last) : at
  // A thumbnail that leaves the window while focused hands the focus to the viewer, so its keys still page.
  const [keepFocus] = useState(() => (node: HTMLButtonElement) => () => {
    if (node === document.activeElement) popupRef.current?.focus()
  })
  const scrub = useRef<{ x: number; id: number; from: number; moved: boolean } | null>(null)

  // Fetch the neighbours ahead, so a page turn shows a picture instead of waiting for one.
  useEffect(() => {
    if (!open) return
    for (const near of [items[at - 1], items[at + 1]]) {
      if (near === undefined) continue
      const image = new Image()
      // sizes and srcset before src, so the candidate fetched is the one the stage will pick
      if (near.srcSet !== undefined) {
        image.sizes = near.sizes ?? STAGE_SIZES
        image.srcset = near.srcSet
      }
      image.src = near.src
    }
  }, [open, items, at])

  // Keep the shown thumbnail in view of the strip it scrolls in.
  useEffect(() => {
    if (!open) return
    strip
      ?.querySelector(`[aria-posinset="${at + 1}"]`)
      ?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
  }, [open, at, strip])

  // Hidden chrome is inert, so focus inside it goes back to the popup rather than stranding on nothing.
  useEffect(() => {
    if (chromeShown) return
    const popup = popupRef.current
    const active = document.activeElement
    if (popup !== null && active !== popup && active?.closest('[inert]')) popup.focus()
  }, [chromeShown])

  if (item === undefined) return null

  const setChrome = (next: boolean): void => {
    if (chrome === undefined) setHeldChrome(next)
    onChromeChange?.(next)
  }

  const go = (to: number): void => {
    const next = clamp(to, last)
    if (next !== at) onIndexChange(next)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    onCallerKeyDown?.(event)
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
    const step = rtl(event.currentTarget) ? -1 : 1
    const target =
      event.key === 'ArrowRight'
        ? at + step
        : event.key === 'ArrowLeft'
          ? at - step
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null
    if (target === null) return
    event.preventDefault()
    go(target)
  }

  const onPointerDown = (event: PointerEvent<HTMLElement>): void => {
    if (!event.isPrimary) return
    start.current = { x: event.clientX, y: event.clientY, id: event.pointerId }
  }
  const onPointerUp = (event: PointerEvent<HTMLElement>): void => {
    const from = start.current
    start.current = null
    if (from === null || from.id !== event.pointerId) return
    const dx = event.clientX - from.x
    const dy = event.clientY - from.y
    if (
      swipeDownToClose &&
      event.pointerType !== 'mouse' &&
      dy > SWIPE_CLOSE &&
      dy > Math.abs(dx) * SWIPE_SLOPE
    ) {
      onOpenChange(false, {
        reason: 'swipe-down',
        event: event.nativeEvent,
        cancel: () => undefined,
      })
      return
    }
    const step = swipeStep(dx, dy)
    if (step !== 0) {
      go(at + (rtl(event.currentTarget) ? -step : step))
      return
    }
    if (tapTogglesChrome && event.pointerType !== 'mouse' && Math.hypot(dx, dy) < TAP) {
      setChrome(!chromeShown)
    }
  }

  // A scroll of the strip moves the window with it, in steps of half its margin.
  const onStripScroll = (event: UIEvent<HTMLUListElement>): void => {
    const node = event.currentTarget
    if (node.clientWidth === 0) return
    const centre = Math.abs(node.scrollLeft) + node.clientWidth / 2
    const next = clamp(Math.floor(centre / thumbPitch(node)), last)
    if (Math.abs(next - middle) > THUMB_WINDOW / 2) setScrolled({ at, middle: next })
  }
  const onStripDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (!event.isPrimary || event.button > 0) return
    scrub.current = { x: event.clientX, id: event.pointerId, from: at, moved: false }
  }
  // The strip is pulled like the picture: toward the reading start brings the later ones.
  const onStripMove = (event: PointerEvent<HTMLDivElement>): void => {
    const drag = scrub.current
    if (drag === null || drag.id !== event.pointerId) return
    // Released outside the strip before the drag took the pointer.
    if (event.buttons === 0) {
      scrub.current = null
      return
    }
    const dx = event.clientX - drag.x
    if (!drag.moved) {
      if (Math.abs(dx) < TAP) return
      drag.moved = true
      // Only now: a capture from the start would take the click away from the thumbnail.
      event.currentTarget.setPointerCapture?.(event.pointerId)
    }
    const steps = Math.round(dx / (strip === null ? THUMB_PITCH : thumbPitch(strip)))
    go(drag.from + (rtl(event.currentTarget) ? steps : -steps))
  }
  // The click that ends a drag must not jump to the thumbnail under the pointer.
  const onStripClick = (event: MouseEvent): void => {
    if (scrub.current?.moved === true) event.stopPropagation()
    scrub.current = null
  }
  const from = Math.max(middle - THUMB_WINDOW, 0)
  const to = Math.min(middle + THUMB_WINDOW + 1, items.length)
  // Hidden chrome keeps its place, so the picture does not jump; inert takes it out of the tab order.
  const chromeClass = chromeShown ? '' : 'pointer-events-none opacity-0'
  const stage: LightboxImageProps = {
    src: item.src,
    alt: item.alt,
    ...(item.srcSet === undefined ? {} : { srcSet: item.srcSet, sizes: item.sizes ?? STAGE_SIZES }),
    draggable: false,
    className: 'min-h-0 w-full flex-1 object-contain select-none',
  }
  const drawn = renderImage?.(stage, 'stage')
  const renderThumb = (thumb: LightboxItem): ReactNode => {
    const props: LightboxImageProps = {
      src: thumb.thumb ?? thumb.src,
      alt: '',
      ...(thumb.thumbSrcSet === undefined ? {} : { srcSet: thumb.thumbSrcSet, sizes: THUMB_SIZES }),
      loading: 'lazy',
      decoding: 'async',
      draggable: false,
      className: 'size-full object-cover',
    }
    return renderImage === undefined ? <img {...props} alt="" /> : renderImage(props, 'thumb')
  }
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <ControlScopeProvider value={null}>
        <BaseDialog.Portal>
          <BaseDialog.Popup
            ref={popupRef}
            data-slot="lightbox"
            data-chrome={chromeShown ? 'shown' : 'hidden'}
            className={lightboxVariants()}
            onKeyDown={onKeyDown}
          >
            <header
              inert={!chromeShown}
              className={cn(
                'flex items-center gap-3 transition-opacity duration-fast',
                chromeClass,
              )}
            >
              <DialogTitle className="min-w-0 flex-1 truncate">{label}</DialogTitle>
              {lone ? null : (
                <span
                  aria-live="polite"
                  className="shrink-0 text-xs text-muted-foreground tabular-nums"
                >
                  {t('lightbox.position', at + 1, items.length)}
                </span>
              )}
              {actions === undefined ? null : (
                <div className="flex shrink-0 items-center gap-1">{actions}</div>
              )}
              <DialogClose />
            </header>
            <div
              className={cn(
                'grid min-h-0 flex-1 items-center gap-2',
                lone ? 'grid-cols-1' : 'grid-cols-[auto_minmax(0,1fr)_auto]',
              )}
            >
              {lone ? null : (
                <Button
                  variant="ghost"
                  shape="icon"
                  aria-label={t('common.previous')}
                  disabled={at === 0}
                  onClick={() => go(at - 1)}
                  inert={!chromeShown}
                  className={cn('transition-opacity duration-fast', chromeClass)}
                >
                  <Chevron turn="start" />
                </Button>
              )}
              <figure
                className={cn(
                  'm-0 flex h-full min-h-0 flex-col items-center justify-center gap-2',
                  swipeDownToClose ? 'touch-none' : 'touch-pan-y',
                )}
                onPointerDown={onPointerDown}
                onPointerUp={onPointerUp}
                onPointerCancel={() => {
                  start.current = null
                }}
              >
                {renderImage === undefined ? (
                  <img key={item.src} {...stage} alt={item.alt} />
                ) : (
                  <Fragment key={item.src}>{drawn}</Fragment>
                )}
                {item.caption === undefined ? null : (
                  <figcaption
                    className={cn(
                      'shrink-0 text-center text-sm text-muted-foreground transition-opacity duration-fast',
                      chromeClass,
                    )}
                  >
                    {item.caption}
                  </figcaption>
                )}
              </figure>
              {lone ? null : (
                <Button
                  variant="ghost"
                  shape="icon"
                  aria-label={t('common.next')}
                  disabled={at === last}
                  onClick={() => go(at + 1)}
                  inert={!chromeShown}
                  className={cn('transition-opacity duration-fast', chromeClass)}
                >
                  <Chevron turn="end" />
                </Button>
              )}
            </div>
            {showStrip && (
              // The drag is heard here, around the list, as its thumbnails' events pass through.
              <div
                role="presentation"
                className="shrink-0"
                // A drag with no click of its own (touch) must not eat the next key press on a thumbnail.
                onKeyDown={() => {
                  scrub.current = null
                }}
                onPointerDown={onStripDown}
                onPointerMove={onStripMove}
                onPointerCancel={() => {
                  scrub.current = null
                }}
                onClickCapture={onStripClick}
              >
                <ul
                  ref={setStrip}
                  aria-label={t('lightbox.pictures')}
                  inert={!chromeShown}
                  className={cn(
                    'm-0 flex shrink-0 touch-pan-y list-none gap-2 overflow-x-auto p-1 transition-opacity duration-fast select-none [--basalt-lightbox-thumb:--spacing(14)] pointer-coarse:[--basalt-lightbox-thumb:--spacing(16)]',
                    chromeClass,
                  )}
                  onScroll={onStripScroll}
                >
                  {from > 0 && (
                    <li aria-hidden="true" className="shrink-0" style={{ width: thumbRun(from) }} />
                  )}
                  {items.slice(from, to).map((thumb, offset) => {
                    const i = from + offset
                    return (
                      <li
                        key={`${i}-${thumb.src}`}
                        aria-setsize={items.length}
                        aria-posinset={i + 1}
                        className="shrink-0"
                      >
                        <button
                          ref={keepFocus}
                          type="button"
                          aria-label={thumb.alt}
                          aria-current={i === at}
                          onClick={() => go(i)}
                          className={cn(
                            'block size-14 overflow-hidden rounded-ctrl border border-border focus-ring pointer-coarse:size-16',
                            i === at ? 'ring-2 ring-primary' : 'opacity-70 hover:opacity-100',
                          )}
                        >
                          {renderThumb(thumb)}
                        </button>
                      </li>
                    )
                  })}
                  {to < items.length && (
                    <li
                      aria-hidden="true"
                      className="shrink-0"
                      style={{ width: thumbRun(items.length - to) }}
                    />
                  )}
                </ul>
              </div>
            )}
            {children}
          </BaseDialog.Popup>
        </BaseDialog.Portal>
      </ControlScopeProvider>
    </BaseDialog.Root>
  )
}
