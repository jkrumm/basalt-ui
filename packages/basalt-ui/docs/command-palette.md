---
name: CommandPalette
use when: 'the app has commands, shortcuts or a destination list worth reaching from the keyboard'
never when: 'the app has a handful of screens and no actions (the rail is the whole navigation)'
instead: [AppShell]
subpath: basalt-ui/shell
peers: ['@tanstack/react-router']
slots: [command-palette, command-palette-footer, command-palette-kind, command-palette-list, command-palette-preview, command-palette-reference]
---

# CommandPalette

The command palette and the app's one key listener. It lists every command of the set, every
`defineNav` item and the built-ins (Toggle sidebar only where a rail is drawn: not without an
`AppShell`, nor in the top layout), opens on `Mod+K`, and ranks with `rank`. Escape closes only the
top layer: the palette, never the dialog it was opened over. Mount it once, inside `AppShell`,
so `shell.toggle-rail` has a rail to toggle and the nav is registered. It is the app's one
palette: while an `AppShell` is mounted, `BasaltProvider` mounts no Spotlight of its own. Hand
the shell's search row the same open state (`search={{ onOpen }}`, as in the example).
Lists the app fills itself ('Recent', 'This page') go in `groups`, drawn after the `actions` group, each row with an
icon, a `reference` and a `kind` column; never compose a command list of your own for them.

## Signature

```ts
CommandPalette({ commands, rank, open: openProp, onOpenChange, placeholder, present, sources, groups, actions, mark, preview, rowActions, footer, }: CommandPaletteProps): ReactElement
  commands: CommandSet
  rank?: RankFn  // Orders and filters the command rows for a query
  open?: boolean  // Controlled state, for `AppShell search={{ onOpen }}`; without it the palette keeps its own
  onOpenChange?: (open: boolean) => void
  placeholder?: string
  present?: OverlayPresent  // How it opens: `auto` is a full-height sheet with the field on top on a phone (compact width, coarse pointer) and a dialog anchored near the top elsewhere; `popup` and `sheet` force one
  sources?: readonly PaletteSource[]  // Record search beside the commands: one group per source, headed by its `label`
  actions?: PaletteActions  // The acts of the thing in view, as the palette's first group: ranked like commands, an act with a reason grey under it, `confirm` asked first and each `chord` bound
  groups?: (query: string) => readonly PaletteGroup[]  // The app's own groups ('Recent', 'This page'), after the `actions` group and before the command groups
  rowActions?: "menu" | "buttons"  // Where a record row's `actions` show
  footer?: ReactNode  // Stands under the list, outside its scroll: what Enter and right click do
  mark?: boolean  // Marks the typed words in each row's title and detail; `Marked` does the same in a preview
  preview?: (row: Omit<PaletteResult, "to">, query: string) => ReactNode  // A pane beside the list for the highlighted row of `groups` or `sources`, called with that row and the trimmed query; a command row leaves it empty
```

`CommandPaletteProps`, `CommandSet`, `PaletteActions`, `PaletteGroup`, `PaletteResult`, `PaletteSource` import from `basalt-ui/shell`: `import type { CommandPaletteProps, CommandSet, PaletteActions, PaletteGroup, PaletteResult, PaletteSource } from 'basalt-ui/shell'`.

## Example

```tsx
<AppShell nav={NAV} brand={{ name: 'Argo' }} search={{ onOpen: () => setOpen(true) }}>
  <Outlet />
  <CommandPalette commands={COMMANDS} open={open} onOpenChange={setOpen} sources={[SUPPLIERS]} />
</AppShell>
```

## Example

```tsx
<CommandPalette
  commands={COMMANDS}
  groups={(query) => [
    { label: 'This page', rows: pageActions(query).map((a) => ({ id: a.id, title: a.title, kind: 'Action', run: a.run })) },
  ]}
/>
```

## Example

```tsx
const SUPPLIERS: PaletteSource = {
  id: 'suppliers',
  label: 'Suppliers',
  search: async (query, signal) => {
    const found = await findSuppliers(query, { signal })
    return found.map((s) => ({ id: s.id, title: s.name, kind: 'Supplier', detail: s.city, to: `/suppliers/${s.id}` }))
  },
}
```
