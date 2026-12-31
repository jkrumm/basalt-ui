---
name: SiteArticle
use when: 'a long-form page (article, guide, docs entry) is rendered as static HTML'
never when: 'the page is an app screen (use `Page`), or the current section must be marked in every browser (use `ArticleLayout` from `basalt-ui/page`)'
instead: [Page, ArticleLayout]
subpath: basalt-ui/static
peers: [react]
slots: [article-action, article-breadcrumb, article-layout, article-related]
---

# SiteArticle

The frame of an article or a docs page: title block, body in `Prose`, an optional table of
contents and an optional section navigation. The layout keys on its own container: the TOC rail
joins from 64rem, the section column from 80rem (a page with it keeps the rail's column even without contents, so its pages share one x); below each, the same list sits in a native
`<details>` above the body. Each list is in the HTML once; a browser without `::details-content`
keeps the disclosure at every width. No script: a browser with `:target-current` marks the section being read. Beside
a TOC rail or a section navigation the body column is wider than the reading measure: the text stays at the measure,
and every code frame and table (also in a list, `Steps` or `SiteTabs`) takes the column, as does a
callout or quote that holds one, so a
line of 80 to 100 characters fits at 1440. With neither, a code frame and a block with `data-wide` break out from 64rem.
An article can lead somewhere: `breadcrumb` over the title, `author` and `modified` under it, `action`
after the first section and again under the body, and `related` posts before the footer. The first
section ends at the second `h2` that nothing wraps, read from an Astro slot's HTML or from `h2`
elements passed as children; a body rendered by one component of your own gets the end action only.

## Signature

```ts
SiteArticle({ title, description, meta, breadcrumb, breadcrumbLabel, author, modified, locale, action, related, relatedLabel, toc, tocLabel, tocDepth, nav, navLabel, children, footer, className, }: SiteArticleProps): ReactElement
  title: ReactNode  // The page's one `h1`
  description?: ReactNode  // The standfirst under the title
  meta?: ReactNode  // A line of facts under the description: a date, a reading time
  breadcrumb?: readonly SiteLink[]  // The way here, outermost first, above the title; the entry with `current` is this page
  breadcrumbLabel?: string  // The breadcrumb's landmark name ("Breadcrumb"); the breadcrumb renders only with it
  author?: { name: string; href?: string; }  // Who wrote it, first on the line under the title; with `href` the name links to their page
  modified?: { date: Date | string; label: string; }  // The day it last changed, after the author, with your word for it ("Updated")
  locale?: string  // The locale the dates read in
  action?: ReactNode  // The next step you offer, drawn twice: after the first section (before the second `h2`) and under the body, so give it no `id`
  related?: readonly SitePost[]  // Further reading under the body, as a list of posts
  relatedLabel?: string  // The related list's heading and name ("Read next"); the list renders only with it
  toc?: readonly TocEntry[]  // The table of contents: a rail beside the body on a wide layout, a disclosure above it on a narrow one
  tocLabel?: string  // The TOC's heading and landmark name ("On this page"); the TOC renders only with it
  tocDepth?: number  // The deepest heading level the TOC lists
  nav?: ReactNode  // A section navigation (a docs sidebar): a start column on a wide layout, a disclosure on a narrow one
  navLabel?: string  // The section navigation's landmark name and disclosure label ("Docs"); the nav renders only with it
  children: ReactNode  // The article body: Markdown or MDX output, styled by element
  footer?: ReactNode  // Under the body: a `SitePager`, an edit link
  className?: string
```

`SiteArticleProps`, `SiteLink`, `SitePost`, `TocEntry` import from `basalt-ui/static`: `import type { SiteArticleProps, SiteLink, SitePost, TocEntry } from 'basalt-ui/static'`.

## Example

```tsx
<SiteArticle title="Estimating with story points" toc={entries} tocLabel="On this page">
  <Content />
</SiteArticle>
```
