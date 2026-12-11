---
name: SiteFooter
use when: 'a content site needs its closing navigation and fine print'
never when: 'the page lives inside `AppShell`'
instead: [AppShell]
subpath: basalt-ui/static
peers: [react]
slots: [site-footer]
---

# SiteFooter

The site footer: a brand block, link columns and a closing row with the fine print, the licence and
the source. Columns wrap by their own width, and its content shares the header's edges. Every
heading and label is a prop.

## Signature

```ts
SiteFooter({ brand, groups, children, license, source, label, className, }: SiteFooterProps): ReactElement
  brand?: ReactNode  // The brand block: a logo, a name, one line on what the site is
  groups?: readonly SiteLinkGroup[]  // Link columns, each with its own title
  children?: ReactNode  // The fine print under the columns: copyright, legal links
  license?: SiteLink  // The licence the site or its code is under, at the end of the closing row
  source?: SiteLink  // Where the source lives (a repository), after the licence in the closing row
  label?: string  // The landmark's accessible name when a page has more than one `contentinfo`
  className?: string
```

`SiteFooterProps`, `SiteLink`, `SiteLinkGroup` import from `basalt-ui/static`: `import type { SiteFooterProps, SiteLink, SiteLinkGroup } from 'basalt-ui/static'`.

## Example

```tsx
<SiteFooter
  brand={<Brand />}
  groups={[{ title: 'Docs', links: [{ href: '/docs', label: 'Start' }] }]}
  license={{ href: '/license', label: 'MIT licence' }}
  source={{ href: 'https://github.com/jkrumm/basalt-ui', label: 'Source' }}
>
  © 2026 Basalt
</SiteFooter>
```
