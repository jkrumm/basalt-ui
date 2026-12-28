---
name: Menu
use when: 'a trigger or a point on the page opens a list of actions, toggles or one-of-many choices'
never when: 'the list picks a form value (use `Select`) or holds arbitrary content (use `Popover`)'
instead: [Select, ContextMenu, CommandPalette]
subpath: basalt-ui/ui/menu
peers: []
slots: [menu-trigger, menu-content, menu-item, menu-group, menu-checkbox-item, menu-radio-group, menu-radio-item, menu-separator]
---

# Menu

A list of actions on UI SDK: Enter, Space or a click opens it, arrows and typeahead move,
Enter or a click runs an item, Escape closes it and gives focus back, and it opens in the top layer
above the page. Open state stays with the caller (`open`/`onOpenChange`) or the trigger. Works
with no provider.

## Props

### `Menu`

```ts
Menu({ present, open, defaultOpen, onOpenChange, loopFocus, controller, ...props }: MenuProps): ReactElement
  present?: OverlayPresent  // How the list opens: `auto` is an action sheet from the bottom on a phone (compact width, coarse pointer) and the anchored popup elsewhere; `popup` and `sheet` force one
  loopFocus?: boolean  // Whether the arrow keys wrap from the last item to the first
```

### `MenuTrigger`

The element that opens a `Menu`. It carries no look of its own: pass `render={<Button />}`.

```ts
MenuTrigger({ className, onKeyDown, ...props }: MenuTriggerProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
```

### `MenuContent`

The popup, in the top layer and positioned by UI SDK. `anchor` takes an element, a point, a
virtual rect or a ref when the menu has no trigger, and then focus lands on the first item.
`finalFocus` names where focus goes when it closes (a ref, an element, or `false` to leave it);
the default is the trigger, or the element that held focus before.

```ts
MenuContent({ anchor, finalFocus, sideOffset, className, children, onKeyDown, ...props }: MenuContentProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
  anchor?: SdkAnchor | RefObject<Element | null> | null  // An element, a selector, a point, a virtual rect, or a ref to an element
  finalFocus?: boolean | RefObject<HTMLElement | null> | SdkFinalFocus  // Where focus goes when it closes: a ref, an element, a selector, a function, or `false` to leave it
```

### `MenuItem`

One action. `onClick` runs it and the menu closes; `closeOnClick={false}` keeps the menu open.

```ts
MenuItem({ className, destructive, closeOnClick, disabled, onClick, ...props }: MenuItemProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
  disabled?: boolean
  destructive?: boolean  // Deletes or cannot be undone: drawn in the destructive ink
  closeOnClick?: boolean  // Whether running the item closes the menu
```

### `MenuGroup`

A labelled run of items.

```ts
MenuGroup({ className, label, children, ...props }: MenuGroupProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
  children?: ReactNode
  label: ReactNode  // The group heading; it names the group for assistive tech
```

### `MenuCheckboxItem`

A toggle: it carries a check while `checked`. It keeps the menu open by default so several can be
flipped in one visit; `closeOnClick` closes it.

```ts
MenuCheckboxItem({ className, children, closeOnClick, disabled, value, onClick, ...props }: MenuCheckboxItemProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
  closeOnClick?: boolean  // Whether choosing the item closes the menu
  children?: ReactNode
  disabled?: boolean
  value?: string  // Names the item in the menu's `onCheckedChange`
```

### `MenuRadioGroup`

The group of `MenuRadioItem`s that share one value (`value`/`onValueChange`).

```ts
MenuRadioGroup({ className, disabled, ...props }: MenuRadioGroupProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
  disabled?: boolean  // Disables every item of the group
```

### `MenuRadioItem`

One choice of a `MenuRadioGroup`; the chosen one carries a dot. It closes the menu on click by
default (`closeOnClick={false}` keeps it open).

```ts
MenuRadioItem({ className, children, closeOnClick, disabled: own, onClick, ...props }: MenuRadioItemProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
  closeOnClick?: boolean  // Whether choosing the item closes the menu
  children?: ReactNode
  disabled?: boolean
```

### `MenuSub`

A nested menu: the row (`label`, with an optional `icon`) opens a submenu of its `children` to the side on hover, click or
the arrow key. The submenu opens in the top layer above its parent.

```ts
MenuSub({ label, icon, children, sideOffset, alignOffset, disabled, className, ...props }: MenuSubProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
  label: string  // The row that opens the submenu
  icon?: ReactNode  // A glyph drawn after the label, where an item's icon sits
  disabled?: boolean
  children: ReactNode  // The submenu's items
```

### `MenuSeparator`

A hairline between groups of items.

```ts
MenuSeparator({ className, ...props }: MenuSeparatorProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
```

## `menuContentVariants`

Part `menu-content`.

No variant axes.

## `menuItemVariants`

Part `menu-item`.

- `destructive`: `true` (default none)

## Slots

- `menu-trigger`, `data-name="menu-trigger"`
- `menu-content`, `data-name="menu-content"`
- `menu-item`, `data-name="menu-item"`
- `menu-group`, `data-name="menu-group"`
- `menu-checkbox-item`, `data-name="menu-checkbox-item"`
- `menu-radio-group`, `data-name="menu-radio-group"`
- `menu-radio-item`, `data-name="menu-radio-item"`
- `menu-trigger`, `data-name="menu-sub"`
- `menu-separator`, `data-name="menu-separator"`
