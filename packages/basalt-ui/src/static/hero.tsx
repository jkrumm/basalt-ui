import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { ActionRow, BLOCK_FRAME } from './blocks'
import { Glyph } from './glyphs'
import type { SiteAction, Slot } from './types'

export type SiteHeroProps = {
  /** The page's one `h1`. */
  title: Slot
  /** A short line above the title: a product name, a version. */
  eyebrow?: Slot
  /** The standfirst under the title. */
  description?: Slot
  /** The calls to action, as links; at most one `primary`. */
  actions?: readonly SiteAction[]
  /** Under the title and standfirst: an install command, a line of fine print. The actions sit above it unless `actionsAfter`. */
  children?: Slot
  /**
   * The picture: an image, a static part (a `SiteWindow` around a product shot), or an island. In
   * `split` it sits beside the text on a wide layout and under it on a narrow one.
   */
  media?: Slot
  /**
   * `split` (default): text beside the picture. `stacked`: the picture under the text at the block
   * frame's full width, for a product surface that needs the width. `centered`: `stacked` with the
   * text centered.
   */
  layout?: 'split' | 'stacked' | 'centered'
  /**
   * In `stacked` and `centered`: from a 50rem hero the picture runs off the section's end edge and
   * is cut there, so put nothing at its end (a `SiteWindow` toolbar); narrower, it keeps the
   * frame's width so nothing of it is lost.
   */
  bleed?: boolean
  /** An announcement link above the title: dated news (a release), never a slogan. */
  pill?: Pick<SiteAction, 'href' | 'label'>
  /** Beside the actions: the one line that removes the last doubt ("No account needed"). */
  note?: Slot
  /** The title's largest size: `hero` (52px, default) or `masthead` (72px), for a short title only. */
  titleSize?: 'hero' | 'masthead'
  /** The title's measure: `narrow` (22 characters, default) or `wide` (34) so a long headline runs in two lines. */
  titleWidth?: 'narrow' | 'wide'
  /** The actions and the note go under `children` (the prompt they act on) instead of above it. */
  actionsAfter?: boolean
  className?: string
}

function Pill({ href, label }: Pick<SiteAction, 'href' | 'label'>): ReactElement {
  return (
    <a
      href={href}
      className="focus-ring inline-flex w-fit max-w-full items-center gap-1.5 rounded-full border border-border bg-card py-1 ps-3 pe-2 text-sm text-muted-foreground no-underline hover:bg-accent hover:text-foreground"
    >
      {label}
      <Glyph name="chevron" className="size-4 shrink-0 rtl:-scale-x-100" />
    </a>
  )
}

/**
 * The top of a landing page: pill, eyebrow, title, standfirst, actions and the picture, beside the
 * text or under it. The block is its own container: `split` puts the picture beside the text from
 * 64rem and under it below that. A hero persuades: one promise and the real product, shown large in
 * `media` (it may hold an island) in a flat frame; tokens only, and no tilt, glow or drop shadow on
 * the picture.
 * It does not move by itself: the motion classes of a static page are in `basalt-ui docs astro`.
 *
 * @useWhen a landing or product page opens with what the product is and what to do next
 * @neverWhen the page is an article or a docs entry (use `SiteArticle`)
 * @instead SiteArticle
 *
 * @example
 * <SiteHero
 *   layout="stacked"
 *   pill={{ href: '/changelog', label: 'Rooms can be reused' }}
 *   title="Plan a sprint in one call"
 *   description="Estimate together, without an account."
 *   actions={[{ href: '/room', label: 'Start a room', primary: true }]}
 *   note="Free, no sign-up"
 *   media={
 *     <SiteWindow variant="browser" title="example.com/room" crop>
 *       <img src="/room.png" alt="A planning room" />
 *     </SiteWindow>
 *   }
 * />
 */
export function SiteHero({
  title,
  eyebrow,
  description,
  actions = [],
  children,
  media,
  layout = 'split',
  bleed = false,
  pill,
  note,
  titleSize = 'hero',
  titleWidth = 'narrow',
  actionsAfter = false,
  className,
}: SiteHeroProps): ReactElement {
  const split = layout === 'split'
  const centered = layout === 'centered'
  const masthead = titleSize === 'masthead'
  const wide = titleWidth === 'wide'
  const runsOff = bleed && !split && media !== undefined
  const buttons = (
    <ActionRow actions={actions} className={centered ? 'justify-center' : undefined} />
  )
  const actionRow =
    note === undefined ? (
      buttons
    ) : (
      <div
        className={cn('flex flex-wrap items-center gap-x-4 gap-y-2', centered && 'justify-center')}
      >
        {buttons}
        <p className="text-sm text-muted-foreground">{note}</p>
      </div>
    )
  return (
    <section
      data-slot="site-hero"
      className={cn('@container', runsOff && 'overflow-x-clip', className)}
    >
      <div
        className={cn(
          BLOCK_FRAME,
          split
            ? 'grid grid-cols-[minmax(0,1fr)] items-center gap-10 py-12 @[64rem]:py-20'
            : 'flex flex-col gap-12 py-16 @[64rem]:py-24',
          split &&
            media !== undefined &&
            '@[64rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @[64rem]:gap-16',
        )}
      >
        <div className={cn('flex min-w-0 flex-col gap-6', centered && 'items-center text-center')}>
          {pill !== undefined && <Pill href={pill.href} label={pill.label} />}
          {eyebrow !== undefined && (
            <p className="font-mono text-xs tracking-wider text-brand uppercase">{eyebrow}</p>
          )}
          <h1
            className={cn(
              wide ? 'max-w-[34ch] font-head' : 'max-w-[22ch] font-head',
              masthead ? 'text-hero' : 'text-display',
              'font-semibold text-balance text-foreground',
              masthead ? '@[64rem]:text-masthead' : '@[64rem]:text-hero',
            )}
          >
            {title}
          </h1>
          {description !== undefined && (
            <p className="max-w-[60ch] text-lg text-muted-foreground">{description}</p>
          )}
          {!actionsAfter && actionRow}
          {children !== undefined && (
            <div className={cn('max-w-[40rem]', centered && 'w-full [&_pre]:text-start')}>
              {children}
            </div>
          )}
          {actionsAfter && actionRow}
        </div>
        {media !== undefined && (
          <div
            className={cn(
              'min-w-0',
              // Past the frame's end gutter and the frame's radius, so no end corner shows.
              runsOff && '@wide:-me-[calc(max(0px,(100cqi-80rem)/2)+var(--spacing)*12)]',
            )}
          >
            {media}
          </div>
        )}
      </div>
    </section>
  )
}
