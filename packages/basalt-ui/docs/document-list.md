---
name: DocumentList
use when: 'the reader wants to get back to the documents they opened last (a notes reader, a drawing app, a dashboard of saved views)'
never when: 'the rows are a feed of events (use EventList) or a titled card of rows that select nothing (use RowList)'
instead: [EventList, RowList]
subpath: basalt-ui/ui/document-list
peers: []
slots: [recent-list, revision-list]
---

# DocumentList

A bare list of the documents the reader opened last: icon, name, a muted line and the time. It
draws no title and no frame, and nothing at all when empty, so the host's heading and its own
empty state stay the host's. The order is the host's, newest first.

## Props

### `RecentList`

```ts
RecentList({ label, items, onOpen, limit, className, }: RecentListProps): ReactElement | null
  label: string  // The list's accessible name
  items: readonly RecentItem[]  // The documents opened last, newest first as the host gives them
  onOpen?: (id: string) => void  // The reader opens a row that has no `href`
  limit?: number  // How many rows show, from the first; 8 when absent
  className?: string  // Layout only
```

### `RevisionList`

A bare list of the saved revisions of one document, with one Restore button for the selected one when the host restores.
A row shows the date, the relative time, the author, a summary and a tag; the arrow keys move
the selection. It draws no preview: the host shows the selected revision beside it.

```ts
RevisionList({ label, revisions, selectedId, onSelect, onRestore, className, }: RevisionListProps): ReactElement
  label: string  // The list's accessible name
  revisions: readonly Revision[]  // The saved revisions, newest first as the host gives them
  selectedId: string | null  // The id of the revision the host previews, or `null` when none is
  onSelect: (id: string) => void
  onRestore?: (id: string) => void  // The reader restores the selected revision
  className?: string  // Layout only
```

## Slots

- `recent-list`
- `revision-list`
