import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import type { Slot } from './types'

export type SitePhoneFrameProps = {
  /** The screen's content: a picture or an island of the product, laid out 390px wide. */
  children: Slot
  /**
   * The child is the screen: no inner frame and no band above or below, so a child that draws its own edge
   * (a border and a radius, 2.25rem sits concentric with the body) shows in one bezel. Default false: the
   * frame draws the screen and keeps the content clear of its corners.
   */
  flush?: boolean
  /** On the body: another width (`w-fit` hugs content that has its own), margins, a grid area. */
  className?: string
}

/**
 * A flat phone around a product shot: a body on the card surface and a screen on the canvas, each with
 * the hairline. The screen is 390px wide, narrower where its box is, and as tall as its content, with a
 * band above and below that keeps the content clear of the round corners. `flush` leaves the screen to
 * the child, which draws its own edge inside the one bezel. No hardware is drawn.
 *
 * @useWhen a landing page or a guide shows the product as it looks on a phone
 * @neverWhen the content is a part of the page itself, not a picture of the product (use `SiteFeature`)
 * @instead SiteFeature
 *
 * @example
 * <SitePhoneFrame><img src="/room-phone.png" alt="A planning room on a phone" /></SitePhoneFrame>
 *
 * @example
 * <SitePhoneFrame flush><img className="rounded-[2.25rem] border" src="/room-phone.png" alt="A planning room on a phone" /></SitePhoneFrame>
 */
export function SitePhoneFrame({ children, flush, className }: SitePhoneFrameProps): ReactElement {
  return (
    <div
      data-slot="site-phone-frame"
      data-flush={flush ? '' : undefined}
      className={cn(
        'mx-auto w-full max-w-[25.625rem] rounded-[2.75rem] border border-border bg-card p-2',
        className,
      )}
    >
      {flush ? (
        children
      ) : (
        <div className="overflow-hidden rounded-[2.25rem] border border-border bg-background py-6">
          {children}
        </div>
      )}
    </div>
  )
}
