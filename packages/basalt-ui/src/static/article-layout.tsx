import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { Prose } from '../page/prose'
import { TocList, tocEntries } from './toc'
import type { SiteLink, Slot, TocEntry } from './types'

export type SiteArticleProps = {
  /** The page's one `h1`. */
  title: Slot
  /** The standfirst under the title. */
  description?: Slot
  /** A line of facts under the description: a date, a reading time, an author. Your words. */
  meta?: Slot
  /** The table of contents: a rail beside the body on a wide layout, a disclosure above it on a narrow one. */
  toc?: readonly TocEntry[]
  /** The TOC's heading and landmark name ("On this page"); the TOC renders only with it. */
  tocLabel?: string
  /** The deepest heading level the TOC lists. Default 3. */
  tocDepth?: number
  /** A section navigation (a docs sidebar): a start column on a wide layout, a disclosure on a narrow one. */
  nav?: Slot
  /** The section navigation's landmark name and disclosure label ("Docs"); the nav renders only with it. */
  navLabel?: string
  /** The article body: Markdown or MDX output, styled by element. A block with `data-wide` (a wide table or figure) breaks out of the reading measure where no TOC rail takes the room: from 64rem, beside a section navigation too (from 80rem the navigation's column gives it the room). */
  children: Slot
  /** Under the body: a `SitePager`, an edit link. */
  footer?: Slot
  className?: string
}

// A `data-wide` block takes the room an absent TOC rail leaves: centered on a page of one column, the
// rail's track and gap (14rem + 3rem) to the end side beside a section navigation.
const WIDE_CENTERED =
  '@[64rem]:**:data-wide:w-[min(60rem,100cqi-3rem)] @[64rem]:**:data-wide:ms-[calc((100%-min(60rem,100cqi-3rem))/2)]'
const WIDE_BESIDE_NAV =
  '@[64rem]:**:data-wide:w-[min(60rem,100cqi-3rem)] @[64rem]:**:data-wide:ms-[calc((100%-min(60rem,100cqi-3rem))/2)] @[80rem]:**:data-wide:w-[calc(100%+17rem)] @[80rem]:**:data-wide:ms-0'

/** One list in a closed `<details>`; its utility draws it as a rail on a wide layout. */
function Aside({
  label,
  className,
  children,
}: {
  label: string
  className: string
  children: Slot
}): ReactElement {
  return (
    <nav aria-label={label} className={className}>
      <details>
        <summary>{label}</summary>
        <div>{children}</div>
      </details>
    </nav>
  )
}

/**
 * The frame of an article or a docs page: title block, body in `Prose`, an optional table of
 * contents and an optional section navigation. The layout keys on its own container: the TOC rail
 * joins from 64rem, the section column from 80rem; below each, the same list sits in a native
 * `<details>` above the body. Each list is in the HTML once; a browser without `::details-content`
 * keeps the disclosure at every width. No script: a browser with `:target-current` marks the section being read. A
 * block in the body with `data-wide` (`<div data-wide>` around a Markdown table in MDX) leaves the reading
 * measure where no TOC rail takes the room: from 64rem, beside a section navigation too (from 80rem the navigation's column gives it the room).
 *
 * @useWhen a long-form page (article, guide, docs entry) is rendered as static HTML
 * @neverWhen the page is an app screen (use `Page`), or the current section must be marked in every browser (use `ArticleLayout` from `basalt-ui/page`)
 * @instead Page, ArticleLayout
 *
 * @example
 * <SiteArticle title="Estimating with story points" toc={entries} tocLabel="On this page">
 *   <Content />
 * </SiteArticle>
 */
export function SiteArticle({
  title,
  description,
  meta,
  toc,
  tocLabel,
  tocDepth,
  nav,
  navLabel,
  children,
  footer,
  className,
}: SiteArticleProps): ReactElement {
  const entries = toc === undefined ? [] : tocEntries(toc, tocDepth)
  const hasToc = tocLabel !== undefined && entries.length > 0
  const hasNav = nav !== undefined && navLabel !== undefined
  return (
    <div data-slot="article-layout" className={cn('@container', className)}>
      <div
        className={cn(
          'mx-auto grid max-w-[80rem] grid-cols-[minmax(0,1fr)] gap-x-12 px-4 py-10 @regular:px-6 @wide:py-14',
          !hasToc && '@[64rem]:grid-cols-[minmax(0,var(--basalt-measure))] @[64rem]:justify-center',
          hasToc &&
            '@[64rem]:grid-cols-[minmax(0,var(--basalt-measure))_14rem] @[64rem]:justify-center',
          hasNav &&
            '@[80rem]:grid-cols-[14rem_minmax(0,var(--basalt-measure))_14rem] @[80rem]:justify-between',
        )}
      >
        {hasNav && (
          <Aside label={navLabel} className="site-nav-aside">
            {nav}
          </Aside>
        )}
        <header className="flex min-w-0 flex-col gap-3 pb-6">
          <h1 className="font-head text-display font-semibold text-balance text-foreground">
            {title}
          </h1>
          {description !== undefined && (
            <p className="max-w-[60ch] text-lg text-muted-foreground">{description}</p>
          )}
          {meta !== undefined && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {meta}
            </div>
          )}
        </header>
        {hasToc && (
          <Aside label={tocLabel} className="site-toc-aside">
            <TocList entries={entries} />
          </Aside>
        )}
        <div className="min-w-0">
          <Prose className={cn(!hasToc && (hasNav ? WIDE_BESIDE_NAV : WIDE_CENTERED))}>
            {children}
          </Prose>
          {footer !== undefined && (
            <div className="mt-12 border-t border-border pt-6 empty:hidden">{footer}</div>
          )}
        </div>
      </div>
    </div>
  )
}

export type SitePagerProps = {
  prev?: SiteLink
  next?: SiteLink
  /** The eyebrow words over each link ("Previous", "Next"). */
  prevLabel: string
  nextLabel: string
  /** The landmark's accessible name ("Pages"). */
  label: string
}

/**
 * Previous and next links at the foot of a docs page or a guide, each with its own eyebrow word.
 *
 * @useWhen a page sits in an ordered series (docs, a multi-part guide) and the reader moves to its neighbours
 * @neverWhen the page stands alone, or the series lives in an app (use the router's links)
 * @instead SitePostList
 *
 * @example
 * <SitePager label="Pages" prevLabel="Previous" nextLabel="Next" next={{ href: '/docs/tokens', label: 'Tokens' }} />
 */
export function SitePager({
  prev,
  next,
  prevLabel,
  nextLabel,
  label,
}: SitePagerProps): ReactElement {
  const cell = (link: SiteLink, eyebrow: string, side: 'prev' | 'next'): ReactElement => (
    <a
      href={link.href}
      className={cn(
        'focus-ring flex flex-col gap-1 rounded-inset border border-border px-4 py-3 no-underline hover:bg-accent',
        side === 'next' && 'col-start-2 items-end text-end',
      )}
    >
      <span className="font-mono text-micro tracking-wider text-faint uppercase">{eyebrow}</span>
      <span className="font-head text-md font-medium text-foreground">{link.label}</span>
    </a>
  )
  return (
    <nav aria-label={label} data-slot="pager" className="grid grid-cols-2 gap-4">
      {prev !== undefined && cell(prev, prevLabel, 'prev')}
      {next !== undefined && cell(next, nextLabel, 'next')}
    </nav>
  )
}
