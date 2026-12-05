---
name: ArticleLayout
use when: 'a docs, note or article page needs a title header, a table of contents and prev/next links around text or sections'
never when: 'the page is a dashboard or a form (use Page)'
instead: [Page, SiteArticle]
subpath: basalt-ui/page
peers: []
slots: [article-layout]
---

# ArticleLayout

The docs-page frame: a centered article column with a title, description, date and reading-time
header, an optional scroll-spy TOC, an optional reading-progress bar and a prev/next footer. In a
container of `@wide` (50rem) or more the TOC is a sticky right rail; below it an "On this page"
button opens the same TOC in a popover. A container query picks the one, so the server HTML is the
final layout and a page in static HTML shifts nothing on hydrate. The meta row renders only when
`meta.date` or `meta.readingTime` is given. An article of `Section`s, cards and grids beside the rail
passes `body="sections"`: no `Prose` wraps the children and the 72ch measure goes, so running text
sits in its own `Prose` (`density` then sets nothing) and the TOC lists each `Section` by its anchor.

## Signature

```ts
ArticleLayout({ children, body, meta, toc, tocItems, readingProgress, prev, next, renderLink, density, locale: ownLocale, className, }: ArticleLayoutProps): ReactElement
  children: ReactNode  // The article body, typically `Markdown` output or plain HTML
  body?: "prose" | "sections"  // `'prose'` (default) sets the children in `Prose` at a 72ch measure; `'sections'` takes `Section`s, cards and grids at the width the rail leaves
  meta?: ArticleLayoutMeta
  toc?: boolean  // Scroll-spy TOC collected from the body: a sticky rail in a container of `@wide` (50rem) or more, a popover below
  tocItems?: TocItem[]  // The TOC entries (`{ id, label, level }`), when the page knows them (an Astro or MDX page reads them from its headings)
  readingProgress?: boolean  // A thin fixed bar at the top that tracks the scroll through the body
  prev?: ArticleNavTarget
  next?: ArticleNavTarget
  renderLink?: (target: ArticleNavTarget, node: ReactNode) => ReactNode  // Overrides how the prev/next cells render
  density?: ProseDensity  // `Prose` density
  locale?: string  // Locale for `meta.date`
  className?: string  // Layout only (`mt-8`)
```

## Example

```tsx
<ArticleLayout
  meta={{ title: 'Reading dashboards', description: '…', date: '2026-07-16', readingTime: 6 }}
  readingProgress
  next={{ label: 'Chart guide', href: navTarget(linkOptions({ to: '/guides/charts' })) }}
>
  <h2 id="setup">Setup</h2>
  <p>…</p>
</ArticleLayout>
```
