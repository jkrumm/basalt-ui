---
name: SiteBento
use when: 'a landing page shows what a product does, each claim with a real part as its picture'
never when: 'the tiles are records or figures of an app (use `CardGrid` with cards)'
instead: [CardGrid]
subpath: basalt-ui/static
peers: [react]
slots: [site-bento]
---

# SiteBento

A grid of feature tiles of mixed size. The grid keys on its own container: one column, two from
40rem, three from 64rem; a `wide` tile spans two columns and a `tall` one two rows, and the grid
packs the gaps densely. With `joined` the tiles share one frame with hairlines between them: use
it for claims that belong together.

## Signature

```ts
SiteBento({ title, description, children, joined, className, }: SiteBentoProps): ReactElement
  title?: ReactNode  // The section's `h2`
  description?: ReactNode
  children: ReactNode  // The tiles: `SiteFeature` elements
  joined?: boolean  // One frame around all tiles, a hairline between them in place of the gap
  className?: string
```

## Example

```tsx
<SiteBento title="What you get" joined>
  <SiteFeature title="Static parts" description="Zero client JavaScript." span="wide">
    <SiteCodeBlock copyLabel="Copy" copiedLabel="Copied"><pre><code>bun add basalt-ui</code></pre></SiteCodeBlock>
  </SiteFeature>
</SiteBento>
```
