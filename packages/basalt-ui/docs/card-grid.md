---
name: CardGrid
use when: 'cards of one kind sit side by side and the column count should follow the space they get'
never when: 'the layout needs a fixed column count or an asymmetric split (compose the page with `Section`s)'
instead: [Section]
subpath: basalt-ui/page
peers: []
slots: [card-grid]
---

# CardGrid

A grid of cards that decides its columns from its own width: every track is at least `min` wide
and the tracks share the row. There is no column count and no breakpoint to choose, so the same
grid reads right in a phone column, a docked aside and a 1440 page. The cards of one row end on one
line. Except with `min="tile"` and `min="list"`, 3 to 8 cards never strand one under a fuller row: three are three
across or one per row, and where no count fits each card takes its own row. The count is of
children, so a child spanning columns is outside this rule.
Cards that each hold a list take `min="list"`: four across a 1800 px page, two on a tablet, and a
short row keeps the track's width. Image cards take `min="tile"`,
two to a phone row, and hold their loading height with `<Skeleton ratio={1} />` for the cover.

## Signature

```ts
CardGrid({ min, narrow, children }: CardGridProps): ReactElement
  min?: "list" | "regular" | "wide" | "tile" | "narrow"  // The narrowest a card may get
  narrow?: "stack" | "scroll"  // What a row of stat cards does in a container narrower than `regular`: `scroll` lays the cards on one line that scrolls sideways with snap points, one card and the next one's edge per screen; `stack` keeps the tracks
  children?: ReactNode
```

## Example

```tsx
<CardGrid min="regular">
  <ChartCard title="Latency" chart={...} />
  <ChartCard title="Errors" chart={...} />
</CardGrid>
<CardGrid min="tile">{albums.map((album) => <AlbumCard key={album.id} album={album} />)}</CardGrid>
```
