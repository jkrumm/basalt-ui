---
name: RecentList
use when: 'the reader wants to get back to the documents they opened last (a notes reader, a drawing app, a dashboard of saved views)'
never when: 'the rows are a feed of events (use EventList) or a titled card of rows that select nothing (use RowList)'
instead: [EventList, RowList]
subpath: basalt-ui/ui/document-list
peers: []
slots: [recent-list]
---

# RecentList

A bare list of the documents the reader opened last: icon, name, a muted line and the time. It
draws no title and no frame, and nothing at all when empty, so the host's heading and its own
empty state stay the host's. The order is the host's, newest first.

## Props

```ts
RecentList({ label, items, onOpen, limit, className, }: RecentListProps): ReactElement | null
  label: string  // The list's accessible name
  items: readonly RecentItem[]  // The documents opened last, newest first as the host gives them
  onOpen?: (id: string) => void  // The reader opens a row that has no `href`
  limit?: number  // How many rows show, from the first; 8 when absent
  className?: string  // Layout only
```

## Slots

- `recent-list`
