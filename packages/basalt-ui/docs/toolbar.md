---
name: Toolbar
use when: 'a row of related controls should be one tab stop with arrow-key movement (a viewer, an editor)'
never when: 'the controls are navigation (use InnerNav) or a single choice (use Segmented)'
instead: [InnerNav, Segmented]
subpath: basalt-ui/ui/toolbar
peers: []
slots: [toolbar, toolbar-group, toolbar-button, toolbar-separator]
---

# Toolbar

A row of controls with roving focus: Tab enters the row once, the arrow keys move between its
controls (a button, a `Segmented`, a `Select` trigger through `ToolbarButton render`). Works
with no provider. `orientation="vertical"` lays the controls out as a column and moves the focus
with ArrowUp and ArrowDown; the layout needs no `className`.

## Props

### `Toolbar`

```ts
Toolbar({ className, orientation, loopFocus, ...props }: ToolbarProps): ReactElement
  // either aria-label or aria-labelledby
  aria-label: string
  loopFocus?: boolean  // Whether the arrow keys wrap from the last control to the first; true by default
  className?: string  // Layout only (`w-full`, `justify-between`)
  aria-labelledby: string
```

### `ToolbarGroup`

Controls that belong together, `role="group"` at the height of a `Button`. Name it with
`aria-label` when the group has meaning of its own.

```ts
ToolbarGroup({ className, ...props }: ToolbarGroupProps): ReactElement
  className?: string  // Layout only (`ml-auto`)
```

### `ToolbarButton`

A button that takes part in the toolbar's roving focus, looking like a `Button` (ghost by
default). With `render` it makes another control a roving item and leaves that control its own
look: `render={<SelectTrigger aria-label="Zoom" />}`.

```ts
ToolbarButton({ variant, size, shape, className, render, ...props }: ToolbarButtonProps): ReactElement
  // either aria-label + shape or neither
  variant?: "link" | "primary" | "secondary" | "ghost" | "danger" | "quiet" | null
  size?: "sm" | "md" | null  // Control height; the remote sizes `key` and `pad` are `Button`'s alone
  className?: string  // Layout only (`ml-auto`)
  shape?: "default" | "icon"
  aria-label: string  [with shape="icon"]
```

### `ToolbarSeparator`

A hairline between groups. Its orientation follows the toolbar's, so it needs no prop.

```ts
ToolbarSeparator({ className, ...props }: ToolbarSeparatorProps): ReactElement
  className?: string  // Layout only (`mx-2`)
```

## `toolbarVariants`

Part `toolbar`.

- `orientation`: `horizontal`, `vertical` (default `horizontal`)

## `toolbarGroupVariants`

Part `toolbar-group`.

No variant axes.

## `toolbarSeparatorVariants`

Part `toolbar-separator`.

No variant axes.

## Slots

- `toolbar`, `data-name="toolbar"`
- `toolbar-group`, `data-name="toolbar-group"`
- `toolbar-button`, `data-name="toolbar-button"`
- `toolbar-separator`, `data-name="toolbar-separator"`
