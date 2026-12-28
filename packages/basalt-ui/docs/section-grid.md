---
name: SectionGrid
use when: 'the sections of a page have a written sequence and width, above all one that is data (a saved layout, a config, a manifest)'
never when: 'the cards are of one kind and the column count should follow the space (use `CardGrid`), or the reader moves cards between columns (use `Board`)'
instead: [CardGrid, Board]
subpath: basalt-ui/page
peers: []
slots: [section-grid, section-grid-item]
---

# SectionGrid

A twelve-column grid laid out from plain data: each `SectionGridItem` carries a `span` and an
`order`. It keys on its own width, never on the viewport: from 840 px a cell takes its span,
under 840 px it takes half the row or all of it (a span of six or less pairs with its neighbour),
under 600 px the grid is one column. The cells of a row share a height and one gap separates them
all. The cells are sorted before they render, so reading and focus follow what is seen. It
renders on a server and measures nothing.

## Signature

```ts
SectionGrid({ children }: SectionGridProps): ReactElement
  children: ReactNode  // The cells: one `SectionGridItem` each
```

`SectionGridProps` import from `basalt-ui/page`: `import type { SectionGridProps } from 'basalt-ui/page'`.

## Example

```tsx
<SectionGrid>
  {layout.map(({ id, span, order }) => (
    <SectionGridItem key={id} span={span} order={order}>
      {sections[id]}
    </SectionGridItem>
  ))}
</SectionGrid>
```
