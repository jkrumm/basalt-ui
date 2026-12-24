---
name: SiteIndex
use when: 'a page lists projects or products and a reader should look into one without leaving the list'
never when: 'the entries are dated posts (use `SitePostList`) or the rows are app records (use `DataTable`)'
instead: [SitePostList]
subpath: basalt-ui/static
peers: [react]
slots: [site-index]
---

# SiteIndex

A dense list whose rows open a preview: beside the list, level with the row and one at a time,
where the list is at least 56rem wide and the pointer is fine; otherwise under the row, by a button.
Every preview is in the HTML, so a reader without script and a search engine get it. `siteScript()`
opens a preview by hover or focus and runs the buttons; without it the first preview shows and each
row still links.

## Signature

```ts
SiteIndex({ children, className }: SiteIndexProps): ReactElement
  children: ReactNode  // The `SiteIndexGroup`s
  className?: string
```

`SiteIndexProps` import from `basalt-ui/static`: `import type { SiteIndexProps } from 'basalt-ui/static'`.

## Example

```tsx
<SiteIndex>
  <SiteIndexGroup label="Products">
    <SiteIndexRow href="/projects/alpha" title="Alpha" line="A queue for agents." fact="v2.1">
      <p>What Alpha is, a picture, its links.</p>
    </SiteIndexRow>
  </SiteIndexGroup>
</SiteIndex>
```
