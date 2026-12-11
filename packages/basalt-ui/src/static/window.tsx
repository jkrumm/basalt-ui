import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import type { Slot } from './types'

export type SiteWindowProps = {
  /** The product: a picture or an island, as wide as the frame. */
  children: Slot
  /** `app` (default): the title at the start of the bar. `browser`: the title in an address field. */
  variant?: 'app' | 'browser'
  /** The bar's text: a view's name, or the address of a `browser` frame. */
  title?: Slot
  /** The bar's end: a segmented switch, a link, a status. */
  toolbar?: Slot
  /** Fades the bottom edge out, for a shot that goes on below what the page shows. */
  crop?: boolean
  /** On the frame: a width, margins, a grid area. */
  className?: string
}

/**
 * A flat, frontal window around a product shot: the card surface with its hairline and, with a
 * `title` or a `toolbar`, a bar above the content. No drop shadow, no tilt and no drawn hardware.
 *
 * @useWhen a landing page or a guide shows the product as it looks on a desktop
 * @neverWhen the shot is of a phone (use `SitePhoneFrame`)
 * @instead SitePhoneFrame
 *
 * @example
 * <SiteWindow variant="browser" title="example.com/dashboard" crop>
 *   <img src="/dashboard.png" alt="The dashboard" />
 * </SiteWindow>
 */
export function SiteWindow({
  children,
  variant = 'app',
  title,
  toolbar,
  crop = false,
  className,
}: SiteWindowProps): ReactElement {
  const browser = variant === 'browser'
  return (
    <div
      data-slot="site-window"
      className={cn(
        'overflow-clip rounded-[0.875rem] border border-border bg-card',
        crop && 'mask-[linear-gradient(to_bottom,black_60%,transparent)]',
        className,
      )}
    >
      {(title !== undefined || toolbar !== undefined) && (
        // The bar is its own container, so it follows the window's width, not an ancestor's.
        <div className="@container border-b border-border">
          <div
            className={cn(
              'flex min-h-11 flex-wrap items-center gap-3 px-3 py-2',
              // Equal side columns centre the address; a wide toolbar widens its own, never overlaps.
              browser && '@regular:grid @regular:grid-cols-[1fr_minmax(0,auto)_1fr]',
            )}
          >
            {title !== undefined && (
              <span
                className={cn(
                  'min-w-0 truncate',
                  browser
                    ? 'rounded-ctrl bg-inset px-3 py-1 text-center font-mono text-xs text-muted-foreground @regular:col-start-2 @wide:min-w-64'
                    : 'text-sm font-medium text-foreground',
                )}
              >
                {title}
              </span>
            )}
            {toolbar !== undefined && (
              <div
                className={cn(
                  'ms-auto flex flex-wrap justify-end gap-2',
                  browser && '@regular:col-start-3',
                )}
              >
                {toolbar}
              </div>
            )}
          </div>
        </div>
      )}
      {children}
    </div>
  )
}
