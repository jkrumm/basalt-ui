---
name: windowOf
use when: 'a grid draws only the photos near the viewport.'
never when: 'the grid is small enough to draw whole.'
instead: [revealTop]
subpath: basalt-ui/photos
peers: []
slots: []
---

# windowOf

The photos to draw for a scroll position, as the half open index range `[from, to)`. It covers
every photo that intersects the view, `ahead` pixels below it and `behind` pixels above it.

## Signature

```ts
windowOf(layout: PhotoLayout, scrollTop: number, height: number, ahead: number, behind: number): { from: number; to: number; }
  count: number
  x: Int32Array<ArrayBufferLike>
  y: Int32Array<ArrayBufferLike>
  w: Int32Array<ArrayBufferLike>
  h: Int32Array<ArrayBufferLike>
  height: number  // The height of the whole grid
  headers: readonly PhotoHeader[]
  headerHeight: number  // The space a group heading covers at the top of the view; 0 without groups
  up: Int32Array<ArrayBufferLike>  // The photo above and below each photo, -1 where there is none
  down: Int32Array<ArrayBufferLike>
  reach: Int32Array<ArrayBufferLike>  // The lowest bottom edge of the photos up to and including each one
```

`PhotoHeader`, `PhotoLayout` import from `basalt-ui/photos`: `import type { PhotoHeader, PhotoLayout } from 'basalt-ui/photos'`.

## Example

```tsx
const { from, to } = windowOf(layout, scrollTop, viewportHeight, 800, 400)
```
