---
name: step
use when: 'arrow, Home and End keys move the focus or the open photo through a grid.'
never when: 'moving through a plain list, where index arithmetic is enough.'
instead: [revealTop]
subpath: basalt-ui/photos
peers: []
slots: []
---

# step

The photo a key press moves to from `index`; `index` itself where there is none that way.

## Signature

```ts
step(layout: PhotoLayout, index: number, direction: PhotoStep): number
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

`PhotoHeader`, `PhotoLayout`, `PhotoStep` import from `basalt-ui/photos`: `import type { PhotoHeader, PhotoLayout, PhotoStep } from 'basalt-ui/photos'`.

## Example

```tsx
const next = step(layout, focused, 'down')
```
