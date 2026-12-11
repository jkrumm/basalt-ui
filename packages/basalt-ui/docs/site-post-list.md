---
name: SitePostList
use when: 'a site lists its guides, articles or posts on an index page'
never when: 'the rows are app records (use `DataTable` or `RowList`), or the list is a header menu (use `SiteHeader`)'
instead: [DataTable, RowList]
subpath: basalt-ui/static
peers: [react]
slots: [post-list]
---

# SitePostList

A list of posts, newest first as given: a date, a linked title, a description and a byline per row, or
with `layout="cards"` a grid of one to three tiles a row, each the post's `image` over the same words and
one link named by the title (the first three pictures load at once, the rest lazily). With `featured` the
first tile is wide; an entry without an `image` is a text card, its words centred in the tile. Static,
nothing hydrates. With `tagHref` each tag links to its tag page, which the site prerenders (a tag filter is a
page per tag, not script).

## Signature

```ts
SitePostList({ posts, layout, featured, label, locale, headingLevel, tagHref, className, }: SitePostListProps): ReactElement
  posts: readonly SitePost[]
  layout?: "list" | "cards"  // `list` (default) is divided rows; `cards` is a grid of one to three tiles a row, each with its picture
  featured?: boolean  // Draw the first entry wide, across the grid, its cover beside its words once the tile is 40rem
  label: string  // The list's accessible name ("Guides")
  locale?: string  // The locale dates read in
  tagHref?: string  // Where a tag links: a path with `{tag}` where the tag goes (`/tags/{tag}`), filled with the tag URL-encoded
  headingLevel?: 2 | 3  // The heading level of each title: 2 under the page's `h1`, 3 under a section heading
  className?: string
```

`SitePost`, `SitePostListProps` import from `basalt-ui/static`: `import type { SitePost, SitePostListProps } from 'basalt-ui/static'`.

## Example

```tsx
<SitePostList label="Guides" posts={[{ href: '/guides/setup', title: 'Setup', date: '2026-11-20', meta: '4 min read' }]} />
<SitePostList layout="cards" label="Blog" posts={[{ href: '/blog/a', title: 'A', image: { light: '/og/a.png', dark: '/og/a-dark.png', width: 1200, height: 630 } }]} />
```
