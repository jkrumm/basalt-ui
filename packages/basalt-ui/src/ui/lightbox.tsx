import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { cva } from 'class-variance-authority'
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent, ReactElement, ReactNode } from 'react'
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
}

export type LightboxProps = {
  /** The pictures, in order. With none, nothing renders. */
  items: readonly LightboxItem[]
  /** The picture shown. Held by the caller, so the page can open the viewer on the one that was tapped. */
  index: number
  onIndexChange: (index: number) => void
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The viewer's accessible name and its visible title: "Step photos". */
  label: string
  /** The strip of thumbnails under the picture. On by default when there is more than one picture. */
  thumbnails?: boolean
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

/**
 * A full-screen picture viewer: one picture at a time with its caption, a "3 of 12" counter,
 * previous and next buttons, a strip of thumbnails, and Escape or the corner close to leave. It
 * pages by the arrow keys (Home and End jump to the ends) and by a sideways swipe, in reading
 * direction, and it stops at the first and last picture. The caller holds `open` and `index`, so
 * a grid of thumbnails opens it on the one that was tapped. Built on `Dialog`: focus is trapped,
 * the page behind is inert, and the neighbours of the shown picture are fetched ahead.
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
}: LightboxProps): ReactElement | null {
  const t = useMessages(lightbox, common)
  const start = useRef<{ x: number; y: number; id: number } | null>(null)
  // A state, not a ref: the strip mounts inside the portal, and its arrival must run the scroll effect.
  const [strip, setStrip] = useState<HTMLUListElement | null>(null)
  const last = items.length - 1
  const at = clamp(index, last)
  const item = items[at]

  // Fetch the neighbours ahead, so a page turn shows a picture instead of waiting for one.
  useEffect(() => {
    if (!open) return
    for (const near of [items[at - 1], items[at + 1]]) {
      if (near !== undefined) new Image().src = near.src
    }
  }, [open, items, at])

  // Keep the shown thumbnail in view of the strip it scrolls in.
  useEffect(() => {
    if (!open) return
    strip?.children[at]?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
  }, [open, at, strip])

  if (item === undefined) return null

  const go = (to: number): void => {
    const next = clamp(to, last)
    if (next !== at) onIndexChange(next)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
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
    const step = swipeStep(event.clientX - from.x, event.clientY - from.y)
    go(at + (rtl(event.currentTarget) ? -step : step))
  }

  const showStrip = (thumbnails ?? items.length > 1) && items.length > 1
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <ControlScopeProvider value={null}>
        <BaseDialog.Portal>
          <BaseDialog.Popup
            data-slot="lightbox"
            className={lightboxVariants()}
            onKeyDown={onKeyDown}
          >
            <header className="flex items-center gap-3">
              <DialogTitle className="min-w-0 flex-1 truncate">{label}</DialogTitle>
              <span
                aria-live="polite"
                className="shrink-0 text-xs text-muted-foreground tabular-nums"
              >
                {t('lightbox.position', at + 1, items.length)}
              </span>
              <DialogClose />
            </header>
            <div className="grid min-h-0 flex-1 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
              <Button
                variant="ghost"
                shape="icon"
                aria-label={t('common.previous')}
                disabled={at === 0}
                onClick={() => go(at - 1)}
              >
                <Chevron turn="start" />
              </Button>
              <figure
                className="m-0 flex h-full min-h-0 touch-pan-y flex-col items-center justify-center gap-2"
                onPointerDown={onPointerDown}
                onPointerUp={onPointerUp}
                onPointerCancel={() => {
                  start.current = null
                }}
              >
                <img
                  key={item.src}
                  src={item.src}
                  alt={item.alt}
                  draggable={false}
                  className="min-h-0 w-full flex-1 object-contain select-none"
                />
                {item.caption === undefined ? null : (
                  <figcaption className="shrink-0 text-center text-sm text-muted-foreground">
                    {item.caption}
                  </figcaption>
                )}
              </figure>
              <Button
                variant="ghost"
                shape="icon"
                aria-label={t('common.next')}
                disabled={at === last}
                onClick={() => go(at + 1)}
              >
                <Chevron turn="end" />
              </Button>
            </div>
            {showStrip && (
              <ul
                ref={setStrip}
                aria-label={t('lightbox.pictures')}
                className="m-0 flex shrink-0 list-none gap-2 overflow-x-auto p-1"
              >
                {items.map((thumb, i) => (
                  <li key={`${i}-${thumb.src}`} className="shrink-0">
                    <button
                      type="button"
                      aria-label={thumb.alt}
                      aria-current={i === at}
                      onClick={() => go(i)}
                      className={cn(
                        'block size-14 overflow-hidden rounded-ctrl border border-border focus-ring pointer-coarse:size-16',
                        i === at ? 'ring-2 ring-primary' : 'opacity-70 hover:opacity-100',
                      )}
                    >
                      <img
                        src={thumb.thumb ?? thumb.src}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        className="size-full object-cover"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </BaseDialog.Popup>
        </BaseDialog.Portal>
      </ControlScopeProvider>
    </BaseDialog.Root>
  )
}
