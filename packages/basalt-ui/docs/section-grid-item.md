---
name: SectionGridItem
use when: 'a cell of a `SectionGrid`'
never when: 'outside a `SectionGrid`, or wrapped in a component of your own: the grid would not see its span'
instead: [SectionGrid]
subpath: basalt-ui/page
peers: []
slots: []
---

# SectionGridItem

One cell of a `SectionGrid`: its content, its width in twelfths and its place. The grid reads
these from its direct children, so wrap the content, not the item.

## Signature

```ts
SectionGridItem({ children }: SectionGridItemProps): ReactElement
  span?: number  // How many of the twelve columns the cell takes from 840 px of the grid's width, `1` to `12`; default 12
  order?: number  // Where the cell stands: lower comes first, and equal numbers keep the written sequence; default 0
  children: ReactNode  // The cell's content: a card or a `Section`
```

`SectionGridItemProps` import from `basalt-ui/page`: `import type { SectionGridItemProps } from 'basalt-ui/page'`.

## Example

```tsx
<SectionGridItem span={8} order={1}>
  <ChartCard title="Latency" chart={...} />
</SectionGridItem>
```
