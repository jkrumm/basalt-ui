---
name: DocumentTabs
use when: 'the reader keeps several documents open at once (a notes reader, a drawing app, a dashboard of saved views) and switches, closes, pins and orders them'
never when: 'the panels belong to one page and nothing closes (use Tabs), the choice changes the route''s page (use InnerNav) or the order is a plain list (use SortableList)'
instead: [Tabs, InnerNav, SortableList]
subpath: basalt-ui/ui/document-tabs
peers: []
slots: [document-tabs]
---

# DocumentTabs

A strip of open-document tabs on `Tabs`: each tab names a document, closes (a button beside it,
Delete on the focused tab, a middle click, Close on its context menu or, for the shown tab, in the
trailing menu), pins (its context menu: right click, long press or
Shift+F10) and reorders (drag it, or hold Alt and press the left or right arrow on the focused
tab; the move is announced and focus stays on the tab). A pinned tab keeps to the leading end,
draws a pin in place of the close button and cannot be closed or moved past the unpinned ones.
The button beside a tab is for the pointer and touch alone: it is hidden from assistive technology,
since a tab list may hold only tabs, and never takes focus.
A name up to about 20 rem is whole (on a narrow screen, up to the viewport less 10 rem); a longer
one is cut, and hover or keyboard focus shows it in full, as the head of the tab's context menu
does on a long press.
The strip scrolls sideways and a trailing button lists every tab, the shown one checked, then the
host's `menuActions`. A tab the host marks `removed` is struck and read as removed, and its own
`actions` (Restore) head its context menu. Below
840 px only the shown tab has a close button, every target is 44 px, and drag is off (it would
fight the sideways scroll) while Alt+arrow and the context menu stay. The strip holds no state
and no order: it draws `tabs` as given and the host answers each callback.

## Props

### `DocumentTabs`

```ts
DocumentTabs({ label, tabs, activeId, onSelect, onClose, onMove, onPin, onCloseOthers, menuActions, className, }: DocumentTabsProps): ReactElement
  label: string  // The tab list's accessible name
  tabs: readonly DocumentTab[]  // The open documents in order, pinned ones first
  activeId: string  // The id of the shown document, or one no tab has when none is shown
  onSelect: (id: string) => void
  onClose: (id: string) => void  // The reader closes this tab: its button, Delete, a middle click or a menu's Close
  onMove: (move: SortableMove) => void  // Called once per finished move with the tab's final index, clamped to its own side of the pinned boundary
  onPin: (id: string, pinned: boolean) => void
  onCloseOthers?: (id: string) => void  // Offers Close others on a tab's menu; the host closes every unpinned tab but `id`
  menuActions?: readonly Action[]  // The host's items in the trailing list menu, under the tabs behind a rule ("Reopen closed tab"): an action whose `enabled` says no is disabled
  className?: string  // Layout only
```

## Slots

- `document-tabs`
