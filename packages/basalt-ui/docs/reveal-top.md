---
name: revealTop
use when: 'the focus or the open photo moved by key and the grid has to follow.'
never when: 'the reader scrolled: following them back fights the wheel.'
instead: [windowOf]
subpath: basalt-ui/photos
peers: []
slots: []
---

# revealTop

The scroll position that brings a photo into view, its group heading's height kept clear above it;
`null` when it is in view already.

## Signature

```ts
revealTop(layout: PhotoLayout, index: number, view: { readonly scrollTop: number; readonly height: number; }): number | null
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
const top = revealTop(layout, next, { scrollTop, height })
if (top !== null) scroller.scrollTop = top
```
