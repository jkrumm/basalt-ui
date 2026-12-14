---
name: siteDocsNav
use when: 'docs pages built from `SiteArticle` need sidebar groups and previous and next links from one collection'
never when: 'the series is one flat list you already hold in order (map it onto `SiteNav` yourself)'
instead: [SiteNav]
subpath: basalt-ui/static
peers: [react]
slots: []
---

# siteDocsNav

A docs collection as its sidebar and pager: `groups` is the `groups` of `SiteNav`, one titled group per
distinct `group`, in the order of the first page that names it, its links sorted by `order` and the
current page marked. `prev` and `next` are the neighbours of the current page in that reading order,
across groups, for `SitePager`; each is absent at its end, and both for an address no page has.

## Signature

```ts
siteDocsNav(pages: readonly DocsNavPage[], currentHref: string): { groups: SiteNavGroup[]; prev?: SiteLink; next?: SiteLink; }
```

`DocsNavPage`, `SiteLink`, `SiteNavGroup` import from `basalt-ui/static`: `import type { DocsNavPage, SiteLink, SiteNavGroup } from 'basalt-ui/static'`.

## Example

```tsx
const { groups, prev, next } = siteDocsNav(pages, '/docs/setup/')
```
