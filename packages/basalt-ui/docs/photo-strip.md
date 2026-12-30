---
name: PhotoStrip
use when: 'a viewer shows one photo and offers the rest of a long set underneath it.'
never when: 'the pictures open in an overlay (`Lightbox` has its own strip).'
instead: [Lightbox]
subpath: basalt-ui/photos
peers: []
slots: [photo-strip]
---

# PhotoStrip

One horizontal row of thumbnails, each as wide as its photo's shape. It draws only those near the
view, so a library of tens of thousands costs what a screen of it costs, keeps the current one in
the middle, and moves it with the arrow, Home and End keys. Nothing animates.

## Signature

```ts
PhotoStrip({ photos, current, onCurrentChange, src, label, height, }: PhotoStripProps): ReactElement
  photos: readonly GridPhoto[]
  current: string | null  // The id of the photo shown elsewhere; kept in the middle of the strip
  onCurrentChange: (id: string) => void
  src: (id: string, px: number) => string  // The thumbnail of a photo, at least `px` device pixels on its long edge
  label: (index: number) => string  // The accessible name of the thumbnail at `index`
  height?: number  // Thumbnail height in px; 72 by default
```

`GridPhoto`, `PhotoStripProps` import from `basalt-ui/photos`: `import type { GridPhoto, PhotoStripProps } from 'basalt-ui/photos'`.

## Example

```tsx
<PhotoStrip photos={photos} current={id} onCurrentChange={setId}
  src={(id, px) => `/thumbs/${id}?px=${px}`} label={(i) => photos[i].id} />
```
