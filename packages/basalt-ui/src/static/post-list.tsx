import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { DEFAULT_LOCALE } from '../format/locale'
import { formatDay, isoDay } from './dates'

/** One entry of a post list: what a content collection yields for a guide, article or post. */
export type SitePost = {
  href: string
  title: string
  /** The one or two lines under the title. */
  description?: string
  /** The day it was published (a `Date` or `YYYY-MM-DD`). */
  date?: Date | string
  /** Your words for the rest of the byline: "4 min read", an author. */
  meta?: string
  /** Topics, as the site names them. */
  tags?: readonly string[]
  /**
   * The entry's cover (its social image), one file per scheme; the same path twice where there is one.
   * Drawn by `layout="cards"` only, as decoration: the title names the tile.
   */
  image?: { light: string; dark: string; width: number; height: number }
}

export type SitePostListProps = {
  posts: readonly SitePost[]
  /** `list` (default) is divided rows; `cards` is a grid of one to three tiles a row, each with its picture. */
  layout?: 'list' | 'cards'
  /**
   * Draw the first entry wide, across the grid, its cover beside its words once the tile is 40rem. Read by
   * `layout="cards"` only.
   */
  featured?: boolean
  /** The list's accessible name ("Guides"). */
  label: string
  /** The locale dates read in. Default `en`. */
  locale?: string
  /**
   * Where a tag links: a path with `{tag}` where the tag goes (`/tags/{tag}`), filled with the tag URL-encoded.
   * A string, never a function, so the list stays serializable in an island. Without it a tag is a plain chip.
   */
  tagHref?: string
  /** The heading level of each title: 2 under the page's `h1`, 3 under a section heading. Default 2. */
  headingLevel?: 2 | 3
  className?: string
}

const TAG =
  'inline-block rounded-chip bg-card px-2 py-0.5 font-mono text-micro text-muted-foreground ring-1 ring-border'

// One to three tracks of at least 20rem: a track is never under a third of the row, so a fourth never fits,
// and `auto-fit` lets two entries share a row that has room for three.
const GRID =
  'm-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,max(20rem,(100%-var(--basalt-space)*8)/3)),1fr))] gap-4 p-0'

// The card surface (`ui/card` needs the headless library, which a static part does not load).
const TILE = 'flex flex-col overflow-clip rounded-card bg-card-face shadow-card hover:bg-accent'

// The title is the link and its `::after` covers the tile, so the ring is drawn there.
const TILE_LINK =
  'text-inherit no-underline outline-none after:absolute after:inset-0 after:rounded-card focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand'

/** The widest row: these pictures are on the first screen, so they do not wait for the scroll. */
const FIRST_ROW = 3

function Cover({
  image,
  eager,
}: {
  image: NonNullable<SitePost['image']>
  eager: boolean
}): ReactElement {
  const { light, dark, width, height } = image
  return (
    <>
      <img
        src={light}
        alt=""
        width={width}
        height={height}
        loading={eager ? undefined : 'lazy'}
        // oxlint-disable-next-line basalt/dark-fork -- a picture is a file per scheme: an <img> takes no token; no basalt-ui gap
        className="h-auto w-full dark:hidden"
      />
      {/* Always lazy, so a light page never fetches the file it does not show. */}
      <img
        src={dark}
        alt=""
        width={width}
        height={height}
        loading="lazy"
        // oxlint-disable-next-line basalt/dark-fork -- the dark file of the same picture; no basalt-ui gap
        className="hidden h-auto w-full dark:block"
      />
    </>
  )
}

/**
 * A list of posts, newest first as given: a date, a linked title, a description and a byline per row, or
 * with `layout="cards"` a grid of one to three tiles a row, each the post's `image` over the same words and
 * one link named by the title (the first three pictures load at once, the rest lazily). With `featured` the
 * first tile is wide; an entry without an `image` is a text card, its words centred in the tile. Static,
 * nothing hydrates. With `tagHref` each tag links to its tag page, which the site prerenders (a tag filter is a
 * page per tag, not script).
 *
 * @useWhen a site lists its guides, articles or posts on an index page
 * @neverWhen the rows are app records (use `DataTable` or `RowList`), or the list is a header menu (use `SiteHeader`)
 * @instead DataTable, RowList
 *
 * @example
 * <SitePostList label="Guides" posts={[{ href: '/guides/setup', title: 'Setup', date: '2026-11-20', meta: '4 min read' }]} />
 * <SitePostList layout="cards" label="Blog" posts={[{ href: '/blog/a', title: 'A', image: { light: '/og/a.png', dark: '/og/a-dark.png', width: 1200, height: 630 } }]} />
 */
export function SitePostList({
  posts,
  layout = 'list',
  featured,
  label,
  locale = DEFAULT_LOCALE,
  headingLevel = 2,
  tagHref,
  className,
}: SitePostListProps): ReactElement {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const byline = (post: SitePost): ReactElement | false =>
    (post.date !== undefined || post.meta !== undefined) && (
      <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-faint">
        {post.date !== undefined && (
          <time dateTime={isoDay(post.date)}>{formatDay(post.date, locale)}</time>
        )}
        {post.meta !== undefined && <span>{post.meta}</span>}
      </p>
    )
  const topics = (tags: SitePost['tags'], className?: string): ReactElement | false =>
    tags !== undefined &&
    tags.length > 0 && (
      <ul className={cn('m-0 mt-1 flex list-none flex-wrap gap-1.5 p-0', className)}>
        {tags.map((tag) => (
          <li key={tag}>
            {tagHref === undefined ? (
              <span className={TAG}>{tag}</span>
            ) : (
              <a
                href={tagHref.replace('{tag}', encodeURIComponent(tag))}
                className={cn(TAG, 'focus-ring no-underline hover:bg-accent hover:text-foreground')}
              >
                {tag}
              </a>
            )}
          </li>
        ))}
      </ul>
    )
  // Linked tags sit over the tile's link; plain chips stay part of its target.
  const tagLayer = tagHref === undefined ? undefined : 'relative z-1'
  if (layout === 'cards')
    return (
      <ul data-slot="post-list" aria-label={label} className={cn(GRID, className)}>
        {posts.map((post, index) => {
          const wide = featured === true && index === 0
          const { image } = post
          const cover = image !== undefined && <Cover image={image} eager={index < FIRST_ROW} />
          const words = (
            <div
              className={cn(
                'flex flex-col gap-2 p-5',
                (image === undefined || wide) && 'flex-1 justify-center py-8',
              )}
            >
              {byline(post)}
              <Heading
                className={cn(
                  'm-0 font-head font-semibold text-balance text-foreground',
                  wide ? 'text-title' : image === undefined ? 'text-lg' : 'text-md',
                )}
              >
                <a href={post.href} className={TILE_LINK}>
                  {post.title}
                </a>
              </Heading>
              {post.description !== undefined && (
                <p
                  className={cn(
                    'm-0 text-sm text-muted-foreground',
                    (image === undefined || wide) && 'max-w-[60ch]',
                  )}
                >
                  {post.description}
                </p>
              )}
              {topics(post.tags, tagLayer)}
            </div>
          )
          return (
            <li
              key={post.href}
              data-surface="card"
              data-featured={wide ? '' : undefined}
              className={cn(TILE, wide && '@container col-span-full')}
            >
              {wide && image !== undefined ? (
                // The row is inside the tile: the container stays the `li`, which the title's link covers.
                <div className="flex flex-1 flex-col @[40rem]:flex-row">
                  <div className="@[40rem]:w-3/5 @[40rem]:shrink-0">{cover}</div>
                  {words}
                </div>
              ) : (
                <>
                  {cover}
                  {words}
                </>
              )}
            </li>
          )
        })}
      </ul>
    )
  return (
    <ul
      data-slot="post-list"
      aria-label={label}
      className={cn('m-0 flex list-none flex-col divide-y divide-border p-0', className)}
    >
      {posts.map((post) => (
        <li key={post.href} className="flex flex-col gap-1.5 py-6 first:pt-0 last:pb-0">
          {byline(post)}
          <Heading className="m-0 font-head text-lg font-semibold text-balance text-foreground">
            <a
              href={post.href}
              className="focus-ring rounded-chip text-inherit no-underline hover:underline"
            >
              {post.title}
            </a>
          </Heading>
          {post.description !== undefined && (
            <p className="m-0 max-w-[60ch] text-muted-foreground">{post.description}</p>
          )}
          {topics(post.tags)}
        </li>
      ))}
    </ul>
  )
}
