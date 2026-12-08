---
name: DividedItem
use when: 'a row of a `DividedList`'
never when: 'outside a `DividedList`, or for a row of `RowList`, which takes `items`'
instead: [DividedList]
subpath: basalt-ui/page
peers: []
slots: [divided-item]
---

# DividedItem

One row of a `DividedList`: an `li` that holds any nodes.

## Signature

```ts
DividedItem({ className, children }: DividedItemProps): ReactElement
  className?: string  // Layout of the row's content only (`flex`, `items-center`, `gap-2`)
  children: ReactNode
```

`DividedItemProps` import from `basalt-ui/page`: `import type { DividedItemProps } from 'basalt-ui/page'`.

## Example

```tsx
<DividedItem className="flex items-center gap-2">
  <span>Open</span>
</DividedItem>
```
