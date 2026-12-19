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
packs the gaps densely. With `recipe="asymmetric"` it has twelve columns from 64rem: a tile takes
4, a `wide` one 8, `tall` 4 over two rows and `large` 8 over two rows. Each tile lights up on
hover and focus and rises in on scroll (`light`, `stagger`); by default the light follows the
pointer, which needs the site script, and `light` turns it into a beam or off. With `joined` the tiles share one
frame with hairlines between them: use it for claims that belong together.

## Signature

```ts
SiteBento({ title, description, children, joined, recipe, light, stagger, className, }: SiteBentoProps): ReactElement
  title?: ReactNode  // The section's `h2`
  description?: ReactNode
  children: ReactNode  // The tiles: `SiteFeature` elements
  joined?: boolean  // One frame around all tiles, a hairline between them in place of the gap
  recipe?: "even" | "asymmetric"  // `even` (default): three columns from 64rem
  light?: boolean | "follow"  // A tile shows a ring of light while it is hovered or holds focus
  stagger?: boolean  // The tiles rise in one after the other as they scroll into view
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

## Example

```tsx
<SiteBento title="What you get" recipe="asymmetric">
  <SiteFeature title="A chart" span="wide" body="part"><Revenue /></SiteFeature>
  <SiteFeature title="A figure" figure={{ value: '42' }} />
  <SiteFeature title="Rooms" body="part"><RoomPicture /></SiteFeature>
  <SiteFeature title="Console" body="part"><ConsolePicture /></SiteFeature>
  <SiteFeature title="Your words" description="Every label is a prop." />
</SiteBento>
```
