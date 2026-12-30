---
name: layoutColumns
use when: 'photos of mixed shapes should be seen uncropped at one width, and reading order may wander across columns.'
never when: 'order reads strictly left to right, or the photos sit under group headings (`layoutRows`).'
instead: [layoutRows]
subpath: basalt-ui/photos
peers: []
slots: []
---

# layoutColumns

Equal columns, each photo placed in the shortest one (the leftmost on a tie), at its own shape.

## Signature

```ts
layoutColumns(photos: readonly GridPhoto[], options: ColumnsOptions): PhotoLayout
```

`ColumnsOptions`, `GridPhoto`, `PhotoLayout` import from `basalt-ui/photos`: `import type { ColumnsOptions, GridPhoto, PhotoLayout } from 'basalt-ui/photos'`.

## Example

```tsx
const layout = layoutColumns(photos, { width, columnWidth: 240, gap: 4 })
```
