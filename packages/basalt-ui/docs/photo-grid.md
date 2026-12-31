---
name: PhotoGrid
use when: 'people look through, select, drag and open many photos of mixed shapes'
never when: 'the pictures are cards with a title and facts (use CardGrid), or there is one picture (use Photo)'
instead: [CardGrid]
subpath: basalt-ui/photos
peers: []
slots: [photo-grid, photo-grid-actions]
---

# PhotoGrid

A grid of photos that stays fast at 50,000: only the pictures near the view are in the DOM, in
justified rows (with headings that stick) or equal columns. A click makes a photo current and selects
it, Shift ranges, Cmd or Ctrl toggles; the arrows, Home and End move, Shift extends, Enter or a double
click opens and Cmd or Ctrl A selects all. A click on a heading selects its group. The grid is one tab
stop and leaves every other key to the page. It fills the box `className` gives it and scrolls inside it.

## Signature

```ts
PhotoGrid({ photos, layout: kind, rowHeight, gap, groups, groupHeader, src, steps, label, current, onCurrentChange, selection, onSelectionChange, onOpen, badges, actions, dim, drag, onWindow, control, windowed, className, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, }: PhotoGridProps): ReactElement
  photos: readonly GridPhoto[]  // The photos in reading order
  layout?: "rows" | "columns"  // `rows` (default): justified rows
  rowHeight: number  // The height a row aims for in px; with `layout="columns"` the column width
  gap?: number  // The space between two pictures in px, default 8
  groups?: readonly GridGroup[]  // Headed runs of photos (days, albums), rows only
  groupHeader?: ((key: string) => ReactNode)  // What a group's heading shows
  src: (id: string, px: number) => string  // The URL of a photo at `px` pixels on its long edge
  steps?: readonly number[]  // The sizes `src` is asked for, ascending
  label: (index: number) => string  // The accessible name of the photo at `index`
  current: string | null  // The photo the keys move from and the viewer opens; null for none
  onCurrentChange: (id: string) => void
  selection?: PhotoSelection
  onSelectionChange?: ((next: PhotoSelection) => void)  // Without it, a click only makes a photo current
  onOpen: (id: string, box: DOMRect) => void  // Enter or a double click
  badges?: ((id: string) => ReactNode)  // Small signs at the picture's lower edge
  actions?: ((id: string) => ReactNode)  // The buttons of one photo (stars, reject), drawn at the top of the hovered tile, else of the current one
  dim?: ((id: string) => boolean)  // Whether a photo steps back, at 35 % opacity (rejected, filtered out)
  drag?: { readonly port: DragLike; data(ids: readonly string[]): DragData; }  // Photos are dragged through `port` (`drag` from `basalt-ui/ui/sortable-list`)
  onWindow?: ((window: PhotoGridWindow) => void)  // Called when the mounted photos change, never per scrolled pixel
  control?: Ref<PhotoGridControl>
  windowed?: boolean  // `false` mounts every photo, for server HTML and small sets
  className?: string  // Layout and the bound that makes it scroll (`h-96`, `min-h-0 flex-1`)
  aria-label?: string
  aria-labelledby?: string
```

`GridGroup`, `GridPhoto`, `PhotoGridControl`, `PhotoGridProps`, `PhotoGridWindow`, `PhotoSelection` import from `basalt-ui/photos`: `import type { GridGroup, GridPhoto, PhotoGridControl, PhotoGridProps, PhotoGridWindow, PhotoSelection } from 'basalt-ui/photos'`.

`DragData`, `DragLike` import from `basalt-ui`: `import type { DragData, DragLike } from 'basalt-ui'`.

## Example

```tsx
<PhotoGrid className="min-h-0 flex-1" aria-label="Library" photos={photos} rowHeight={180}
  src={(id, px) => `/thumbs/${id}?w=${px}`} label={(i) => names[i]}
  current={current} onCurrentChange={setCurrent}
  selection={selection} onSelectionChange={setSelection} onOpen={(id) => open(id)} />
```
