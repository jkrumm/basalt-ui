import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import type { Slot } from './types'

export type SitePhoneFrameProps = {
  /** The screen's content: a picture or an island of the product, laid out 390px wide. */
  children: Slot
  /** On the body: another width (`w-fit` hugs content that has its own), margins, a grid area. */
  className?: string
}

/**
 * A flat phone around a product shot: a body on the card surface and a screen on the canvas, each with
 * the hairline. The screen is 390px wide, narrower where its box is, and as tall as its content, with a
 * band above and below that keeps the content clear of the round corners. No hardware is drawn.
 *
 * @useWhen a landing page or a guide shows the product as it looks on a phone
 * @neverWhen the content is a part of the page itself, not a picture of the product (use `SiteFeature`)
 * @instead SiteFeature
 *
 * @example
 * <SitePhoneFrame><img src="/room-phone.png" alt="A planning room on a phone" /></SitePhoneFrame>
 */
export function SitePhoneFrame({ children, className }: SitePhoneFrameProps): ReactElement {
  return (
    <div
      data-slot="site-phone-frame"
      className={cn(
        'mx-auto w-full max-w-[25.625rem] rounded-[2.75rem] border border-border bg-card p-2',
        className,
      )}
    >
      <div className="overflow-hidden rounded-[2.25rem] border border-border bg-background py-6">
        {children}
      </div>
    </div>
  )
}
