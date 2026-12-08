---
name: DividedList
use when: 'rows of mixed nodes (words with chips, a whole paragraph over a meta line, a link of several columns) sit under a heading that already exists'
never when: 'the rows are a name and a figure (use `RowList`), a stream of events (`EventList`), several columns to compare (`DataTable`) or label and value of one record (`Facts`)'
instead: [RowList, EventList, DataTable, Facts]
subpath: basalt-ui/page
peers: []
slots: [divided-list]
---

# DividedList

A bare list with a hairline between its rows: no card, no title, no box. Each row is a
`DividedItem` that holds any nodes, laid out by you; the list owns only the rules and the room
between rows. Put it under a `Section` or inside a card that has its own title.

## Signature

```ts
DividedList({ label, ordered, padding, children, }: DividedListProps): ReactElement
  label?: string  // Names the list for assistive technology where no heading above it does
  ordered?: boolean  // The order of the rows means something: the list is an `ol`
  padding?: "none" | "default" | "compact"  // The room above and below each row; the first row starts and the last ends flush; default 'default'
  children: ReactNode  // The rows: one `DividedItem` each
```

`DividedListProps` import from `basalt-ui/page`: `import type { DividedListProps } from 'basalt-ui/page'`.

## Example

```tsx
<DividedList padding="compact">
  {options.map((option) => (
    <DividedItem key={option} className="flex flex-wrap items-center gap-2">
      <span>{option}</span>
      <Badge>recommended</Badge>
    </DividedItem>
  ))}
</DividedList>
```
