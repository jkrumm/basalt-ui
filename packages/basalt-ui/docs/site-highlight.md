---
name: SiteHighlight
use when: 'a headline of a landing or product page stresses one word, as in a hero''s title'
never when: 'the page is an article or a docs entry, or the words are running text (stress those with `<strong>`)'
instead: [SiteHero]
subpath: basalt-ui/static
peers: [react]
slots: [site-highlight]
---

# SiteHighlight

One headline word of a selling page on the brand fill, with no lint waiver. The word takes the fill's own ink, with at least 4.5:1 contrast in both color schemes and any accent. In a `SiteBand` of tone `brand` the colors swap. It wraps inline with the title and prints as plain text. Use one per page.

## Signature

```ts
SiteHighlight({ children, className }: SiteHighlightProps): ReactElement
  children: ReactNode  // The word, or a phrase of a few words, on the brand fill
  className?: string
```

`SiteHighlightProps` import from `basalt-ui/static`: `import type { SiteHighlightProps } from 'basalt-ui/static'`.

## Example

```tsx
<SiteHero title={<>Plan a sprint in <SiteHighlight>one</SiteHighlight> call</>} />
```
