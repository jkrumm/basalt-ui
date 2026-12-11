import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { BLOCK_FRAME, BlockHead } from './blocks'
import type { Slot } from './types'

export type SiteSectionProps = {
  /** The section's `h2`: the claim. */
  title: Slot
  /** The paragraph under the title. */
  description?: Slot
  /** The section's anchor, for a link from the header or the hero. */
  id?: string
  /** The body, at the frame's full width: a table island, a tab set, a code block, your own markup. */
  children: Slot
  className?: string
}

/**
 * A section of your own under the shared heading: the `h2` and standfirst the landing blocks use, then
 * the body at the page frame's full width. The block is its own container, so `@` variants inside it
 * resolve against it.
 *
 * @useWhen a landing page needs a section no pattern part draws (a full-width table, a tour, an agent setup, a close)
 * @neverWhen one of the pattern parts draws it (`SiteSplit` for a claim and a picture, `SiteBento` for tiles)
 * @instead SiteSplit, SiteBento
 *
 * @example
 * <SiteSection id="start" title="Start with one prompt" description="Paste it into your agent.">
 *   <SiteCodeBlock copyLabel="Copy" copiedLabel="Copied"><pre>Set up basalt-ui here</pre></SiteCodeBlock>
 * </SiteSection>
 */
export function SiteSection({
  title,
  description,
  id,
  children,
  className,
}: SiteSectionProps): ReactElement {
  return (
    <section data-slot="site-section" id={id} className={cn('@container', className)}>
      <div className={cn(BLOCK_FRAME, 'flex flex-col gap-8 py-12 @[64rem]:py-16')}>
        <BlockHead title={title} description={description} />
        {children}
      </div>
    </section>
  )
}
