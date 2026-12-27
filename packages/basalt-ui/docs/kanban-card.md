---
name: KanbanCard
use when: 'a board column lists work items that move between states'
never when: 'the items are rows to compare (use a table) or a headline figure (use a stat card)'
instead: [Card, Board]
subpath: basalt-ui/cards
peers: []
slots: [kanban-actions, kanban-age, kanban-card, kanban-chip, kanban-chips, kanban-menu, kanban-meta, kanban-primary, kanban-target, kanban-title, kanban-title-field, kanban-trail]
---

# KanbanCard

A work item on a board: a title that is the card's link (the card's width less the trailing slot, three lines, then clipped; a clipped title
reads in full in a tooltip on hover and keyboard focus), a trailing slot that holds the age at rest and the actions on hover and focus
(the age gives way to them; the slot is as wide as the age alone and the actions paint over its end, so nothing reflows when they show, and the title's first line keeps room for them; they sit side by side on a coarse pointer), up to two
meta lines (each wraps to a second line before it is cut; one line in a `virtual` column), up to four chips (a `CardChip` with `choices` is a button that opens them in place), a reason line and a verdict. Two tab stops, the link and the menu, and a third with `primary`.
`quick` draws labelled rows of icon-only buttons first in the menu (a date row, a priority row); an entry of `menu`
may be a submenu of choices, the current one ticked. `moveInMenu="app"` (or `Board`'s) leaves the "Move to <column>"
and "Move to <row>" rows out, so the app's own `menu` carries the non-drag move (WCAG 2.5.7) and must not be empty.
Context menu: a right click, a long press or Shift+F10 lists the moves and the `menu`, then Open,
Open in new tab and Copy link of its `href` (a `menu` entry with the `id` `open`, `open-in-new-tab` or
`copy-link` replaces that standard item, so each shows once); `contextMenu={false}` leaves the browser menu.

## Signature

```ts
KanbanCard<C extends string>(props: KanbanCardProps<C>): ReactElement
  // either moveInMenu + menu or neither
  id: string
  title: string
  href?: LinkHref
  age?: string
  meta?: readonly [string] | readonly [string, string]
  chips?: readonly [CardChip?, CardChip?, CardChip?, CardChip?]
  reason?: { icon?: IconComponent; text: string; }
  status?: Verdict
  primary?: Action  // The card's one primary action (Complete, Start): an icon button at the card's end, drawn in the slot after the title on hover and focus (always under a coarse pointer), which the title leaves free so the button never covers it, named by a tooltip of its `label`
  done?: boolean  // The item is finished: the title is struck through and the `primary` action is drawn filled (the brand fill, its ink), both easing in on the motion scale
  quick?: readonly CardQuickRow[]  // Rows of icon-only buttons drawn first in the card's menu (the "..." menu and the right-click menu), each row under its `label`: a date row, a priority row
  contextMenu?: boolean  // Whether a right click, a long press or Shift+F10 on the card opens its menu where the pointer is: the entries of its "..." button, then Open, Open in new tab and Copy link of its `href`; default true
  onRename?: (title: string) => void  // Makes the title editable in place: the menu gains "Rename" (F2 with focus on the card does the same), which turns the title into a one-line field
  renaming?: boolean  // Opens the title field from outside the card (an app's menu command, a double click): turning it `true` opens, turning it `false` saves and closes as leaving the field does (so does unmounting the card)
  onRenamingChange?: (renaming: boolean) => void  // The field opened (`true`: "Rename", F2) or closed by itself (`false`: Enter, Escape, leaving it or unmounting the card)
  move: "static" | { column: ColumnRef<C>; index: number; columns: readonly ColumnRef<C>[]; sorted?: boolean; moveInMenu?: "list" | "app"; row?: { id: string; rows: readonly { id: string; label: string; }[]; onMove: (to: string) => void; }; onMove: (m: Move<C>) => void; dragging?: boolean; }  // Required: no card exists without the non-drag path
  moveInMenu?: "list" | "app"
  menu?: readonly MenuEntry[] | readonly [MenuEntry, ...MenuEntry[]]  // Entries after the move rows: an action or a submenu of ticked choices
```

`Action`, `CardChip`, `ColumnRef`, `KanbanCardProps`, `Move`, `Verdict` import from `basalt-ui/cards`: `import type { Action, CardChip, ColumnRef, KanbanCardProps, Move, Verdict } from 'basalt-ui/cards'`.

`IconComponent`, `LinkHref` import from `basalt-ui`: `import type { IconComponent, LinkHref } from 'basalt-ui'`.

## Example

```tsx
<KanbanCard
  id={issue.id}
  title={issue.title}
  href={`/issues/${issue.id}`}
  age="2 h"
  meta={['EP-412']}
  chips={[{ label: 'api' }]}
  move={{ column, index, columns, onMove: moveIssue }}
/>
```
