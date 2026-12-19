import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { BLOCK_FRAME, BlockHead } from './blocks'
import { FactSource } from './fact-source'
import type { SiteLink, Slot } from './types'

export type SiteBentoProps = {
  /** The section's `h2`. */
  title?: Slot
  description?: Slot
  /** The tiles: `SiteFeature` elements. */
  children: Slot
  /** One frame around all tiles, a hairline between them in place of the gap. */
  joined?: boolean
  /**
   * `even` (default): three columns from 64rem. `asymmetric`: twelve, where a tile takes 4, a
   * `wide` or `large` one 8.
   */
  recipe?: 'even' | 'asymmetric'
  /**
   * A tile shows a ring of light while it is hovered or holds focus. `'follow'` (default) is a calm
   * edge of light that follows the pointer; it needs the site script, which `basaltAstro()` adds
   * from the markup. `true` turns a beam round the tile; `false` turns the light off.
   */
  light?: boolean | 'follow'
  /** The tiles rise in one after the other as they scroll into view. Default `true`. */
  stagger?: boolean
  className?: string
}

/** Applied to the tiles from the grid: no context and no clone, so it holds for Astro's HTML too. */
const JOINED =
  'gap-px overflow-clip rounded-card bg-card-face shadow-card *:rounded-none *:shadow-none *:outline-1 *:outline-border'

/** From the grid too. `data-span` outranks the default 4, so no class order is relied on. */
const ASYMMETRIC =
  '@[64rem]:grid-cols-12 @[64rem]:*:col-span-4 @[64rem]:*:data-[span=wide]:col-span-8 @[64rem]:*:data-[span=large]:col-span-8'

/**
 * A grid of feature tiles of mixed size. The grid keys on its own container: one column, two from
 * 40rem, three from 64rem; a `wide` tile spans two columns and a `tall` one two rows, and the grid
 * packs the gaps densely. With `recipe="asymmetric"` it has twelve columns from 64rem: a tile takes
 * 4, a `wide` one 8, `tall` 4 over two rows and `large` 8 over two rows. Each tile lights up on
 * hover and focus and rises in on scroll (`light`, `stagger`); by default the light follows the
 * pointer, which needs the site script, and `light` turns it into a beam or off. With `joined` the tiles share one
 * frame with hairlines between them: use it for claims that belong together.
 *
 * @useWhen a landing page shows what a product does, each claim with a real part as its picture
 * @neverWhen the tiles are records or figures of an app (use `CardGrid` with cards)
 * @instead CardGrid
 *
 * @example
 * <SiteBento title="What you get" joined>
 *   <SiteFeature title="Static parts" description="Zero client JavaScript." span="wide">
 *     <SiteCodeBlock copyLabel="Copy" copiedLabel="Copied"><pre><code>bun add basalt-ui</code></pre></SiteCodeBlock>
 *   </SiteFeature>
 * </SiteBento>
 *
 * @example
 * <SiteBento title="What you get" recipe="asymmetric">
 *   <SiteFeature title="A chart" span="wide" body="part"><Revenue /></SiteFeature>
 *   <SiteFeature title="A figure" figure={{ value: '42' }} />
 *   <SiteFeature title="Rooms" body="part"><RoomPicture /></SiteFeature>
 *   <SiteFeature title="Console" body="part"><ConsolePicture /></SiteFeature>
 *   <SiteFeature title="Your words" description="Every label is a prop." />
 * </SiteBento>
 */
export function SiteBento({
  title,
  description,
  children,
  joined = false,
  recipe = 'even',
  light = 'follow',
  stagger = true,
  className,
}: SiteBentoProps): ReactElement {
  const follow = light === 'follow'
  return (
    <section data-slot="site-bento" className={cn('@container', className)}>
      <div className={cn(BLOCK_FRAME, 'flex flex-col gap-8 py-12 @[64rem]:py-16')}>
        <BlockHead title={title} description={description} />
        <div
          data-basalt-follow={follow ? '' : undefined}
          className={cn(
            'grid grid-flow-row-dense grid-cols-[minmax(0,1fr)] gap-4 @[40rem]:grid-cols-2',
            recipe === 'asymmetric' ? ASYMMETRIC : '@[64rem]:grid-cols-3',
            joined && JOINED,
            follow ? '*:border-light' : light && '*:border-beam-hover',
            stagger && 'scroll-stagger',
          )}
        >
          {children}
        </div>
      </div>
    </section>
  )
}

export type SiteFeatureProps = {
  /** The tile's `h3`. */
  title: Slot
  description?: Slot
  /** The tile's body: a real part, an image or an island. With `href` it holds no control of its own. */
  children?: Slot
  /**
   * `inset` sets the body in a well under the text. `bleed` puts it first, flush with the top and
   * side edges of the tile, which crop it, with the text below. `part` makes it the tile's picture:
   * it fills the remaining height, at least 16rem, centered, with no well around it.
   */
  body?: 'inset' | 'bleed' | 'part'
  /** The whole tile links here, through one link on the title. */
  href?: string
  /** A large number and where it comes from. In a tile with `href` the source is printed as text. */
  figure?: { value: string; source?: SiteLink }
  /** `wide` spans two columns, `tall` two rows, `large` both; from the grid's two-column size. */
  span?: 'wide' | 'tall' | 'large'
  className?: string
}

const SPAN = {
  wide: '@[40rem]:col-span-2',
  tall: '@[40rem]:row-span-2',
  large: '@[40rem]:col-span-2 @[40rem]:row-span-2',
} as const

/** The title's link, stretched over its tile; the ring is inset, so a joined frame cannot clip it. */
const TILE_LINK =
  'text-inherit underline-offset-2 hover:underline outline-none after:absolute after:inset-0 after:z-1 after:rounded-[inherit] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand'

/**
 * One tile of a `SiteBento`: a title, a line of text and a body slot for the real thing the claim
 * is about, or a `figure`. A tile is inert, so the part in its body keeps its own controls, unless
 * it has `href`: then it is one link and its body holds no control.
 *
 * @useWhen a bento tile states one claim and shows it
 * @neverWhen the tile is a record an app opens (use `Card`)
 * @instead Card
 *
 * @example
 * <SiteFeature title="Your words" description="Every label is a prop."><ThemeSwitch {...labels} /></SiteFeature>
 */
export function SiteFeature({
  title,
  description,
  children,
  body = 'inset',
  href,
  figure,
  span,
  className,
}: SiteFeatureProps): ReactElement {
  const bleed = body === 'bleed'
  const head = (
    <div className="flex flex-col gap-1.5">
      <h3 className="font-head text-lg font-semibold text-foreground">
        {href === undefined ? (
          title
        ) : (
          <a href={href} className={TILE_LINK}>
            {title}
          </a>
        )}
      </h3>
      {description !== undefined && <p className="text-muted-foreground">{description}</p>}
    </div>
  )
  const number = figure !== undefined && (
    <div className="mt-auto flex flex-col gap-1">
      <p className="font-head text-display font-semibold break-words text-foreground tabular-nums">
        {figure.value}
      </p>
      <FactSource source={figure.source} plain={href !== undefined} />
    </div>
  )
  return (
    <article
      data-slot="site-feature"
      data-span={span}
      className={cn(
        'flex min-w-0 flex-col gap-4 rounded-card bg-card-face p-4 shadow-card @[40rem]:p-5',
        bleed && 'gap-0 overflow-clip p-0 @[40rem]:p-0',
        href !== undefined && 'relative',
        span !== undefined && SPAN[span],
        className,
      )}
    >
      {bleed ? (
        <>
          {children !== undefined && (
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-clip [&>img]:size-full [&>img]:object-cover [&>img]:object-top">
              {children}
            </div>
          )}
          <div className="flex flex-col gap-4 p-4 @[40rem]:p-5">
            {head}
            {number}
          </div>
        </>
      ) : (
        <>
          {head}
          {number}
          {children !== undefined && (
            <div
              className={
                body === 'part'
                  ? 'grid min-h-64 min-w-0 flex-1 grid-cols-[minmax(0,1fr)] content-center [&>img]:justify-self-center'
                  : 'flex min-w-0 flex-1 flex-col justify-center rounded-inset bg-inset p-3 @[40rem]:p-4'
              }
            >
              {children}
            </div>
          )}
        </>
      )}
    </article>
  )
}
