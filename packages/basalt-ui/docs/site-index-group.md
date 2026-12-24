---
name: SiteIndexGroup
use when: 'a `SiteIndex` lists its entries under headings, one or more'
never when: 'outside a `SiteIndex`'
instead: [SiteIndex]
subpath: basalt-ui/static
peers: [react]
slots: [site-index-group]
---

# SiteIndexGroup

A named group of rows in a `SiteIndex`.

## Signature

```ts
SiteIndexGroup({ label, children, headingLevel, className, }: SiteIndexGroupProps): ReactElement
  label: ReactNode  // The group's heading
  children: ReactNode  // The `SiteIndexRow`s
  headingLevel?: 2 | 3  // The heading level of the label: 2 under the page's `h1`, 3 under a section heading
  className?: string
```

`SiteIndexGroupProps` import from `basalt-ui/static`: `import type { SiteIndexGroupProps } from 'basalt-ui/static'`.
