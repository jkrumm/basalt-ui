---
name: SiteIndexRow
use when: 'a `SiteIndexGroup` lists an entry'
never when: 'outside a `SiteIndexGroup`'
instead: [SiteIndex]
subpath: basalt-ui/static
peers: [react]
slots: [site-index-cell, site-index-media, site-index-preview, site-index-row, site-index-toggle]
---

# SiteIndexRow

One entry of a `SiteIndex`: its title with the link, one line, one fact and, as children, its preview.

## Signature

```ts
SiteIndexRow({ href, title, line, fact, child, headingLevel, media, children, className, ...rest }: SiteIndexRowProps): ReactElement
  href: string  // Where the row goes
  title: string
  line?: ReactNode  // One line under the title
  fact?: ReactNode  // One short fact on the right: a state, a version, a number
  child?: boolean  // A nested row, indented under the one before it
  headingLevel?: 3 | 4 | 5  // Sets the title as a heading of this level; without it the title is a link alone
  media?: ReactNode  // A picture or a clip at the head of the preview, edge to edge
  children?: ReactNode  // The preview: it is in the HTML from the start
  className?: string
```

`SiteIndexRowProps` import from `basalt-ui/static`: `import type { SiteIndexRowProps } from 'basalt-ui/static'`.
