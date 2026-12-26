---
name: Tree
use when: 'nesting the user walks and edits: files and folders, an outline, records in groups of unknown depth'
never when: 'records compared by columns (use DataTable, grouped), or the app''s own sections (use the rail)'
instead: [DataTable, AppShell]
subpath: basalt-ui/ui/tree
peers: []
slots: [tree]
---

# Tree

A tree of the app's own nodes: files and folders, an outline, records in groups. Windowed (10,000
nodes keep about 40 rows in the DOM), keyboard as the ARIA tree pattern (arrows, Home, End,
typeahead that folds accents, Enter, F2, Delete, Shift+F10; in single selection Enter and Space
also flip a folder with no page), single or multiple selection, an active node, rename in
place, drag and keyboard move, a filter that opens the parents of a match, and sticky parent rows
while a folder scrolls. Every node opens one menu (right click, long press, Shift+F10, the "..."
button) of your actions and the built-ins. With `itemHref` a row is a real link to its page. With `prefs` the user pins favorites above the tree,
hides nodes, picks an icon and a color per node and the tree remembers its sort and open folders.

## Props

### `Tree`

```ts
Tree<T extends { id: string; }>(props: TreeProps<T>): ReactElement
  label: string  // The tree's accessible name and the header's title
  labelTooltip?: string  // The whole text behind a shortened `label` (a full path): a tooltip on the header title on hover and keyboard focus, never on touch
  items: readonly T[]  // The top-level nodes, in order
  itemLabel: (item: T) => string  // The node's name: its row, rename, typeahead, the filter and its accessible name
  itemChildren: (item: T) => TreeChildren<NoInfer<T>>  // A folder's children, `'load'` for children `loadChildren` fetches on first open, `undefined` for a leaf
  loadChildren?: ((item: T) => Promise<readonly NoInfer<T>[]>)  // Fetches a `'load'` folder's children the first time it opens (a loading row shows meanwhile) and again after an edit inside it (the old list shows meanwhile)
  itemHref?: ((item: T) => LinkHref | undefined)  // A node's own page: its row is a link through the installed `LinkComponent`, so Cmd or middle click opens a new tab, Enter follows it and only the chevron and the arrows open such a folder
  itemPath?: ((item: T) => string)  // What Copy path writes; defaults to the labels from the root, joined by `/`
  icon?: ((item: T, state: { expanded: boolean; folder: boolean; }) => IconComponent | undefined)  // A seam (counted in the record): the row's glyph; the default is a folder or a file
  badge?: ((item: T) => TreeBadge | undefined)  // A seam (counted in the record): a count or a toned word at the row's end
  trailing?: ((item: T) => ReactNode)  // A seam (counted in the record): content before the row's menu button, Blueprint's `secondaryLabel`
  actions?: ((target: TreeTarget<T>) => readonly TreeMenuEntry<T>[])  // The node's menu, in order: your actions and the built-ins by name (`[...TREE_DEFAULTS, archive]`)
  edit?: TreeEdit<T>
  selection?: "multiple" | "single"  // `multiple` adds Ctrl or Cmd click, Shift click and Shift with the arrows
  selected?: readonly string[]
  defaultSelected?: readonly string[]
  onSelectedChange?: ((ids: readonly string[]) => void)
  expanded?: readonly string[]
  defaultExpanded?: readonly string[]
  onExpandedChange?: ((ids: readonly string[]) => void)
  active?: string  // The open node (the record beside the tree): Enter or a click makes it active, its row is scrolled into view when this changes and holds the Tab stop until a row is focused; a closed folder stays closed
  onActiveChange?: ((id: string) => void)
  prefs?: TreePrefs  // Remembered state from `treePrefs`; without it nothing survives a reload and Favorite, Hide and Icon and color are off
  icons?: Readonly<Record<string, IconComponent>>  // The glyphs Icon and color offers, by key
  sorts?: Readonly<Record<string, TreeSort<T>>>  // Orders the header's Sort offers beside As arranged and by name
  header?: boolean  // The header row: title, New, Collapse all, Sort, Filter, Reveal
  compact?: boolean  // 24 px rows, Blueprint's compact mode; the default follows the density
  empty?: ReactNode  // Shown while the tree has no row to draw, in place of the message key `tree.empty`: a line that says how to add the first node, with a button if it helps
  className?: string  // Layout only: the bound that makes it scroll (`h-96`, `flex-1`)
```

## `treeVariants`

Part `tree`.

No variant axes.

## Slots

- `tree`
