import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { ActionRow, BLOCK_FRAME, BlockHead } from './blocks'
import { Glyph } from './glyphs'
import type { SiteAction, Slot } from './types'

export type SiteSplitProps = {
  /** The section's `h2`: the claim. */
  title: Slot
  /** The paragraph under the title. */
  text: Slot
  /** Short lines under the text, each behind a check mark. */
  points?: readonly Slot[]
  /** One link under the points; `primary` fills it. */
  action?: SiteAction
  /**
   * The picture of the claim: an image, a static part or an island. It takes the wider column. In an
   * Astro page pass it as `<Fragment slot="media">`, which is why the prop is optional in the type.
   */
  media?: Slot
  /** The side of the media from 64rem; below that the media follows the text. */
  side?: 'start' | 'end'
  /** How the text column sits beside the media from 64rem: `center` (default) or `start`, its top level with the picture's. */
  align?: 'center' | 'start'
  /** The media runs off the section's edge on its side, from 64rem. */
  bleed?: boolean
  className?: string
}

/** The media's outer margin when it bleeds: the frame's gutter plus what is left beside the frame. */
const BLEED = {
  start: '@[64rem]:-ms-[calc(max(0px,(100cqw-80rem)/2)+--spacing(6))]',
  end: '@[64rem]:-me-[calc(max(0px,(100cqw-80rem)/2)+--spacing(6))]',
} as const

/**
 * One claim beside one large picture: title, text, points and an optional action in the narrower
 * column, the media in the wider one. The block is its own container: two columns from 64rem,
 * stacked below with the text first. Alternate `side` down a page so the pictures zigzag.
 *
 * @useWhen a landing page makes one claim that needs a large picture to be believed
 * @neverWhen the claim is one of many small ones (use `SiteBento`), or it opens the page
 * @instead SiteBento, SiteHero
 *
 * @example
 * <SiteSplit
 *   title="Votes stay hidden until everyone is in"
 *   text="Nobody anchors the room."
 *   points={['No account', 'No install']}
 *   action={{ href: '/room', label: 'Start a room' }}
 *   media={<img src="/votes.png" alt="Five hidden votes" />}
 *   bleed
 * />
 */
export function SiteSplit({
  title,
  text,
  points = [],
  action,
  media,
  side = 'end',
  align = 'center',
  bleed = false,
  className,
}: SiteSplitProps): ReactElement {
  return (
    <section data-slot="site-split" className={cn('@container', className)}>
      <div
        className={cn(
          BLOCK_FRAME,
          'grid grid-cols-[minmax(0,1fr)] items-center gap-8 py-12 @[64rem]:gap-16 @[64rem]:py-16',
          side === 'end'
            ? '@[64rem]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]'
            : '@[64rem]:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]',
          align === 'start' && '@[64rem]:items-start',
        )}
      >
        <div className="flex min-w-0 flex-col gap-6">
          <BlockHead title={title} description={text} />
          {points.length > 0 && (
            <ul className="flex max-w-[60ch] flex-col gap-3">
              {points.map((point, index) => (
                // oxlint-disable-next-line react/no-array-index-key -- a static list of nodes: it never reorders
                <li key={index} className="flex items-start gap-3 text-foreground">
                  <Glyph name="check" className="mt-1 size-4 shrink-0 text-brand" />
                  <span className="min-w-0">{point}</span>
                </li>
              ))}
            </ul>
          )}
          {action !== undefined && <ActionRow actions={[action]} />}
        </div>
        <div
          className={cn(
            'min-w-0',
            side === 'start' && '@[64rem]:order-first',
            bleed && BLEED[side],
          )}
        >
          {media}
        </div>
      </div>
    </section>
  )
}
