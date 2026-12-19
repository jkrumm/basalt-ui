---
name: RevisionList
use when: 'the reader browses the saved revisions of one document and restores one'
never when: 'the rows are a feed of events (use EventList) or the reader only jumps to documents (use RecentList)'
instead: [RecentList, EventList]
subpath: basalt-ui/ui/document-list
peers: []
slots: [revision-list]
---

# RevisionList

A bare list of the saved revisions of one document, with one Restore button for the selected one when the host restores.
A row shows the date, the relative time, the author, a summary and a tag; the arrow keys move
the selection. It draws no preview: the host shows the selected revision beside it.

## Props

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

- `revision-list`
