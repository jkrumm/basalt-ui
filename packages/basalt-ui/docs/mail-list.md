---
name: MailList
use when: 'a list of conversations or notifications read newest first, opened into a reader beside it (a mailbox, an inbox, a support queue)'
never when: 'the rows are compared by columns (use DataTable), or a feed of events that are not opened (use EventList)'
instead: [RowList, DataTable, EventList]
subpath: basalt-ui/cards
peers: []
slots: [mail-list, mail-list-bulk, mail-list-header, mail-more, mail-row, mail-row-actions, mail-sender, mail-subject, mail-swipe, mail-swipe-underlay, mail-unread]
---

# MailList

A mailbox's list: each row a face (the organisation as a corner badge), the sender, a star, the
time, the subject, a snippet and the record it is about; an unread row carries a dot and the
heavier weight, and `strong` sets the heavier weight alone. With `onSelectedChange`, the face turns into a checkbox while the row is hovered or holds focus, and on
every row while any is selected; the selection is the caller's, and `bulk` floats at the foot
inside the list's box. Rows sit under sticky period headers and are windowed, so a mailbox of
thousands mounts a screenful. ArrowUp, ArrowDown, Home and End (or j and k) move between rows; `x` selects
the focused one, Shift-click or Shift plus an arrow extends the selection from the last toggled row.
`groupOf` swaps the period headers for the caller's groups; `hasMore` with `onLoadMore` pages the
list; `density="compact"` is one 40 px line; `swipe` runs two of the `actions` on a touch swipe, each side in an optional status `tone`. Without `onSelectedChange` the list has no selection: no checkbox, no `x`, no `bulk`.
The list fills its parent's height and scrolls itself: place it in a bounded
pane (`SplitPage scroll="panes"`).
Context menu: a right click or a long press on a row lists its `actions`, then Open.

## Signature

```ts
MailList({ label, items, now, weekStartsOn, groupOf, hasMore, onLoadMore, density, swipe, active, onActiveChange, selected, onSelectedChange, unreadLabel, onStar, actions, virtual, bulk, phase, empty, }: MailListProps): ReactElement
  phase?: Phase | QueryStateLike
  empty?: Empty | null
  label: string  // Names the list for assistive tech: the folder (`Inbox`)
  items: readonly MailItem[]  // Newest first, as the caller sorts them: the list never re-sorts, it groups runs by period
  now: number | Date  // The reading time the period headers are read against; the caller's, so server and client agree
  weekStartsOn?: 0 | 2 | 3 | 1 | 4 | 5 | 6  // The first day of the week for the This week header, 0 for Sunday
  groupOf?: ((item: MailItem) => { id: string; label: string; })  // Files each row under a group, replacing the period headers: a run of rows with one `id` shares one sticky header (the label and the run's count)
  hasMore?: boolean  // More mail exists past `items`: a skeleton row ends the list and `onLoadMore` is asked
  onLoadMore?: (() => void)  // Called once per page, when the window nears the end of the loaded rows
  density?: "regular" | "compact"  // `compact` is one 40 px line (sender, subject, snippet, time)
  swipe?: { start?: MailSwipeSide | undefined; end?: MailSwipeSide | undefined; }  // Touch swipes on a row, each naming an id in `actions`: `start` runs when the row is dragged toward the end side, `end` toward the start side (logical, so right-to-left mirrors)
  active?: string | null  // The id shown in the reader: its row is marked current
  onActiveChange: (id: string) => void  // A click, Enter or Space on a row
  selected?: readonly string[]  // The selected ids
  onSelectedChange?: ((ids: readonly string[]) => void)  // Makes the selection
  unreadLabel?: string  // The word the unread mark carries in a row's accessible name, in place of "Unread"
  onStar?: ((item: MailItem, starred: boolean) => void)  // Draws the star as a button
  actions?: readonly MailRowAction[]  // At most three actions on the hovered or focused row (archive, mark unread)
  virtual: VirtualLike  // The window the rows render through: `VirtualList` from `basalt-ui/ui/virtual-list`, passed in so `./cards` needs no virtual peer
  bulk?: ReactNode  // What the selection can do, drawn floating at the list's foot while any row is selected: a `BulkBar` from `basalt-ui/table` in its list form
```

`Empty`, `MailItem`, `MailListProps`, `Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Empty, MailItem, MailListProps, Phase, QueryStateLike } from 'basalt-ui/cards'`.

## Example

```tsx
<MailList
  label="Inbox"
  items={mail}
  now={now}
  active={values.mail}
  onActiveChange={store.field.mail.set}
  selected={ids}
  onSelectedChange={setIds}
  virtual={VirtualList}
  bulk={<BulkBar count={ids.length} onClear={() => setIds([])} actions={bulk} />}
/>
```
