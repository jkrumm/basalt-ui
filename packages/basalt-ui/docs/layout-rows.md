---
name: layoutRows
use when: 'photos of mixed shapes read left to right in order, with or without headed groups (days, albums).'
never when: 'the photos should fill equal columns (`layoutColumns`).'
instead: [layoutColumns]
subpath: basalt-ui/photos
peers: []
slots: []
---

# layoutRows

Justified rows: every full row fills the width, the last row of the grid and of each group stays at
`rowHeight` or below.

## Signature

```ts
layoutRows(photos: readonly GridPhoto[], options: RowsOptions): PhotoLayout
```

`GridPhoto`, `PhotoLayout`, `RowsOptions` import from `basalt-ui/photos`: `import type { GridPhoto, PhotoLayout, RowsOptions } from 'basalt-ui/photos'`.

## Example

```tsx
const layout = layoutRows(photos, { width, rowHeight: 180, gap: 4, groups: days })
```
