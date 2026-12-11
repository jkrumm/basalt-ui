import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { BLOCK_FRAME, BlockHead } from './blocks'
import type { Slot } from './types'

export type SiteStoryProps = {
  /** The section's `h2`. */
  title?: Slot
  description?: Slot
  /** Three to five `SiteStoryStep` elements, in the order they happen. */
  children: Slot
  className?: string
}

/**
 * One flow told in three to five steps: from 64rem the text scrolls while a sticky stage beside it
 * shows the picture of the step at the middle of the screen. CSS scroll timelines do it, with no
 * script. Without them, under reduced motion, on a screen under 36rem high, in print and with more
 * than five steps, every step shows as a row: from 64rem its text beside its picture, the sides
 * alternating, below 64rem the picture under the text.
 *
 * A stage fits 70 % of the screen's height (at most 40rem); a picture or video in it scales down.
 *
 * @useWhen a landing page walks through one flow whose picture changes at each step
 * @neverWhen the reader picks a view themselves (use `SiteTabs`), or there is one claim (use `SiteSplit`)
 * @instead SiteTabs, SiteSplit
 *
 * @example
 * <SiteStory title="From link to estimate">
 *   <SiteStoryStep title="Open a room" text="No account."><img src="/1.png" alt="An empty room" /></SiteStoryStep>
 *   <SiteStoryStep title="Vote" text="Votes stay hidden."><img src="/2.png" alt="Hidden votes" /></SiteStoryStep>
 *   <SiteStoryStep title="Reveal" text="Talk about it."><img src="/3.png" alt="The spread" /></SiteStoryStep>
 * </SiteStory>
 */
export function SiteStory({
  title,
  description,
  children,
  className,
}: SiteStoryProps): ReactElement {
  return (
    <section data-slot="site-story" className={cn('@container', className)}>
      <div className={cn(BLOCK_FRAME, 'flex flex-col gap-8 py-12 @[64rem]:py-16')}>
        <BlockHead title={title} description={description} />
        {/* `site-story` pairs its children by position: a step's text, then its stage. */}
        <div className="site-story">{children}</div>
      </div>
    </section>
  )
}

export type SiteStoryStepProps = {
  /** The step's `h3`. */
  title: Slot
  text: Slot
  /** The stage: the step's picture, an image, a static part or an island. It must also read stacked. */
  children: Slot
}

/**
 * One step of a `SiteStory`: a title, a text and the stage that shows while the step is read. It
 * renders those two as siblings, so it only belongs directly inside a `SiteStory`.
 *
 * @useWhen a `SiteStory` tells one step of its flow
 * @neverWhen the claim stands alone (use `SiteSplit`)
 * @instead SiteSplit
 *
 * @example
 * <SiteStoryStep title="Vote" text="Votes stay hidden."><img src="/2.png" alt="Hidden votes" /></SiteStoryStep>
 */
export function SiteStoryStep({ title, text, children }: SiteStoryStepProps): ReactElement {
  return (
    <>
      <div className="flex min-w-0 flex-col gap-2">
        <h3 className="font-head text-title font-semibold text-balance text-foreground">{title}</h3>
        <p className="max-w-[48ch] text-muted-foreground">{text}</p>
      </div>
      <div className="flex min-w-0 flex-col justify-center">
        {/* Auto height, so a card in the stage keeps its own instead of filling the stage. */}
        <div className="min-w-0">{children}</div>
      </div>
    </>
  )
}
