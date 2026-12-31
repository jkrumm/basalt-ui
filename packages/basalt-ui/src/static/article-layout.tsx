import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { Prose } from '../page/prose'
import { formatDay, isoDay } from './dates'
import { SitePostList } from './post-list'
import type { SitePost } from './post-list'
import { splitFirstSection } from './split-body'
import { TocList, tocEntries } from './toc'
import type { SiteLink, Slot, TocEntry } from './types'
import { DEFAULT_LOCALE } from '../format/locale'

export type SiteArticleProps = {
  /** The page's one `h1`. */
  title: Slot
  /** The standfirst under the title. */
  description?: Slot
  /** A line of facts under the description: a date, a reading time. Your words. */
  meta?: Slot
  /** The way here, outermost first, above the title; the entry with `current` is this page. */
  breadcrumb?: readonly SiteLink[]
  /** The breadcrumb's landmark name ("Breadcrumb"); the breadcrumb renders only with it. */
  breadcrumbLabel?: string
  /** Who wrote it, first on the line under the title; with `href` the name links to their page. */
  author?: { name: string; href?: string }
  /** The day it last changed, after the author, with your word for it ("Updated"). */
  modified?: { date: Date | string; label: string }
  /** The locale the dates read in. Default `en`. */
  locale?: string
  /**
   * The next step you offer, drawn twice: after the first section (before the second `h2`) and under the
   * body, so give it no `id`. A body with one section draws it once, at the end.
   */
  action?: Slot
  /** Further reading under the body, as a list of posts. */
  related?: readonly SitePost[]
  /** The related list's heading and name ("Read next"); the list renders only with it. */
  relatedLabel?: string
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
  /** The article body: Markdown or MDX output, styled by element. Beside a TOC rail or a section navigation the text keeps the reading measure and every code frame and table takes the body column. With neither, a code frame and a block with `data-wide` (a wide table or figure) break out of the measure from 64rem. */
  children: Slot
  /** Under the body: a `SitePager`, an edit link. */
  footer?: Slot
  className?: string
}

// A `data-wide` block and a code frame on a page of one column break out of the reading measure, centered.
const WIDE_CENTERED =
  '@[64rem]:**:data-wide:w-[min(60rem,100cqi-3rem)] @[64rem]:**:data-wide:ms-[calc((100%-min(60rem,100cqi-3rem))/2)] @[64rem]:**:data-basalt-code:w-[min(60rem,100cqi-3rem)] @[64rem]:**:data-basalt-code:ms-[calc((100%-min(60rem,100cqi-3rem))/2)]'
// Beside a rail (a TOC or a section navigation) the body column is a track wider than the measure:
// running text keeps the measure and every code frame and table takes the whole track, so a page has one
// width per kind and nothing crosses into a rail. Tabs take the track too and hold their text back. In a
// list (`Steps`) the list keeps the measure, and a frame or table of an item reaches past it to the
// column's edge: `100cqi` is the body's width, the prose being a container there.
const RAILED = [
  '@container',
  '[&>*:not([data-basalt-code],[data-wide],[data-basalt-tabs],[data-slot=markdown-table],table)]:max-w-(--basalt-measure)',
  '[&>[data-basalt-tabs]>[role=tabpanel]>:is(p,ul,ol)]:max-w-(--basalt-measure)',
  // A callout, quote or disclosure around a frame takes the column too; its own text holds back.
  '[&>:is(aside,blockquote,details):has([data-basalt-code],[data-slot=markdown-table],table)]:max-w-none',
  '[&>:is(aside,blockquote,details)_:is(p,ul,ol)]:max-w-(--basalt-measure)',
  // A frame in a callout reaches through its inline padding (px-3) to the same edge.
  '[&>[data-slot=callout]_:is([data-basalt-code],[data-slot=markdown-table])]:-me-3',
  '[&>:is(ul,ol)_li>:is([data-basalt-code],[data-slot=markdown-table])]:me-[min(0px,var(--basalt-measure)-100cqi)]',
].join(' ')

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
    <nav aria-label={label} className={className} data-pagefind-ignore>
      <details>
        <summary>{label}</summary>
        <div>{children}</div>
      </details>
    </nav>
  )
}

function Breadcrumb({ label, links }: { label: string; links: readonly SiteLink[] }): ReactElement {
  return (
    <nav aria-label={label} data-slot="article-breadcrumb" data-pagefind-ignore>
      <ol className="m-0 flex list-none flex-wrap items-center gap-x-2 gap-y-1 p-0 text-sm text-muted-foreground">
        {links.map((link, index) => (
          <li key={link.href} className="flex items-center gap-2">
            {index > 0 && (
              <span aria-hidden="true" className="text-faint">
                /
              </span>
            )}
            <a
              href={link.href}
              aria-current={link.current === true ? 'page' : undefined}
              className="focus-ring inline-block min-h-6 rounded-chip leading-6 text-inherit no-underline hover:underline aria-[current=page]:text-foreground"
            >
              {link.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function Action({ children }: { children: Slot }): ReactElement {
  return (
    <div
      data-slot="article-action"
      data-pagefind-ignore
      className="my-8 max-w-(--basalt-measure) empty:hidden"
    >
      {children}
    </div>
  )
}

/**
 * The frame of an article or a docs page: title block, body in `Prose`, an optional table of
 * contents and an optional section navigation. The layout keys on its own container: the TOC rail
 * joins from 64rem, the section column from 80rem (a page with it keeps the rail's column even without contents, so its pages share one x); below each, the same list sits in a native
 * `<details>` above the body. Each list is in the HTML once; a browser without `::details-content`
 * keeps the disclosure at every width. No script: a browser with `:target-current` marks the section being read. Beside
 * a TOC rail or a section navigation the body column is wider than the reading measure: the text stays at the measure,
 * and every code frame and table (also in a list, `Steps` or `SiteTabs`) takes the column, as does a
 * callout or quote that holds one, so a
 * line of 80 to 100 characters fits at 1440. With neither, a code frame and a block with `data-wide` break out from 64rem.
 * An article can lead somewhere: `breadcrumb` over the title, `author` and `modified` under it, `action`
 * after the first section and again under the body, and `related` posts before the footer. The first
 * section ends at the second `h2` that nothing wraps, read from an Astro slot's HTML or from `h2`
 * elements passed as children; a body rendered by one component of your own gets the end action only.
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
  breadcrumb,
  breadcrumbLabel,
  author,
  modified,
  locale = DEFAULT_LOCALE,
  action,
  related,
  relatedLabel,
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
  // A section navigation reserves the TOC's column, so its pages share one x with and without contents.
  const railed = hasToc || hasNav
  const split = action === undefined ? null : splitFirstSection(children)
  const prose = (body: Slot): ReactElement => (
    <Prose measure={!railed} className={railed ? RAILED : WIDE_CENTERED}>
      {body}
    </Prose>
  )
  return (
    <div data-slot="article-layout" className={cn('@container', className)}>
      <div
        className={cn(
          'mx-auto grid grid-cols-[minmax(0,1fr)] gap-x-12 px-4 py-10 @regular:px-6 @wide:py-14',
          hasNav ? 'max-w-[90rem]' : 'max-w-[80rem]',
          railed
            ? '@[64rem]:grid-cols-[minmax(0,56rem)_14rem] @[64rem]:justify-center'
            : '@[64rem]:grid-cols-[minmax(0,var(--basalt-measure))] @[64rem]:justify-center',
          hasNav && '@[80rem]:grid-cols-[14rem_minmax(0,1fr)_14rem]',
          // Nothing fills the reserved column without contents, so keep the rest out of it. From 80rem
          // the navigation's own sibling rule outranks this.
          hasNav && !hasToc && '@[64rem]:*:col-start-1',
        )}
      >
        {hasNav && (
          <Aside label={navLabel} className="site-nav-aside">
            {nav}
          </Aside>
        )}
        <header className="flex min-w-0 flex-col gap-3 pb-6">
          {breadcrumbLabel !== undefined && breadcrumb !== undefined && breadcrumb.length > 0 && (
            <Breadcrumb label={breadcrumbLabel} links={breadcrumb} />
          )}
          <h1 className="font-head text-display font-semibold text-balance text-foreground @[64rem]:text-headline">
            {title}
          </h1>
          {description !== undefined && (
            <p className="max-w-[60ch] text-lg text-muted-foreground">{description}</p>
          )}
          {(meta !== undefined || author !== undefined || modified !== undefined) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {author !== undefined &&
                (author.href === undefined ? (
                  <span className="font-medium text-foreground">{author.name}</span>
                ) : (
                  <a
                    href={author.href}
                    rel="author"
                    className="focus-ring inline-block min-h-6 rounded-chip font-medium leading-6 text-foreground underline"
                  >
                    {author.name}
                  </a>
                ))}
              {modified !== undefined && (
                <span>
                  {modified.label}{' '}
                  <time dateTime={isoDay(modified.date)}>{formatDay(modified.date, locale)}</time>
                </span>
              )}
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
          {split === null ? (
            prose(children)
          ) : (
            <>
              {prose(split[0])}
              <Action>{action}</Action>
              {prose(split[1])}
            </>
          )}
          {action !== undefined && <Action>{action}</Action>}
          {relatedLabel !== undefined && related !== undefined && related.length > 0 && (
            <div
              data-slot="article-related"
              data-pagefind-ignore
              className="mt-12 border-t border-border pt-6"
            >
              <h2 className="mb-5 font-head text-lg font-semibold text-foreground">
                {relatedLabel}
              </h2>
              <SitePostList posts={related} label={relatedLabel} headingLevel={3} locale={locale} />
            </div>
          )}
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
  /** The words over each link ("Previous", "Next"). */
  prevLabel: string
  nextLabel: string
  /** The landmark's accessible name ("Pages"). */
  label: string
}

/**
 * Previous and next links at the foot of a docs page or a guide, each with a word over it.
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
  const cell = (link: SiteLink, words: string, side: 'prev' | 'next'): ReactElement => (
    <a
      href={link.href}
      className={cn(
        'focus-ring flex flex-col gap-1 rounded-inset border border-border px-4 py-3 no-underline hover:bg-accent',
        side === 'next' && 'col-start-2 items-end text-end',
      )}
    >
      <span className="text-sm font-medium text-muted-foreground">{words}</span>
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
