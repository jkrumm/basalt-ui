---
name: ContextMenu
use when: 'a row, card or item already has a "..." menu and a right click should open the same actions'
never when: 'the part has no menu of its own (the browser''s menu stays), or the list picks a form value (use `Select`)'
instead: [Menu, Select]
subpath: basalt-ui/ui/context-menu
peers: []
slots: [context-menu-trigger, menu-content]
---

# ContextMenu

The same list of actions as a part's "..." button, opened where the pointer is. Right click,
a long press on touch, and Shift+F10 or the context-menu key on the focused part open it; a
modifier right click (Shift), and a right click inside a text field, in prose or code within the
trigger, or on selected text keep the browser's menu.
While it is open the trigger carries `data-open`, which a part styles as selected. The
popup mounts on the first open, so a closed one costs a state hook and a few handlers.

## Props

### `ContextMenu`

```ts
ContextMenu({ children, defaultOpen, disabled, onOpenChange, }: ContextMenuProps): ReactElement
  children?: ReactNode
  defaultOpen?: boolean  // Starts open at the top-left corner, for a docs frame or a test; a user opens it at a point
  disabled?: boolean  // Opt out: right click, long press and Shift+F10 fall through to the browser
  onOpenChange?: ((open: boolean) => void)  // Called when the menu opens or closes
```

### `ContextMenuTrigger`

The element a right click, a long press or Shift+F10 opens the menu from. It renders a `div`;
`render` swaps the element (a table row, a card) and keeps its own props and handlers.

```ts
ContextMenuTrigger({ render, className, onMenuHit, ...props }: ContextMenuTriggerProps): ReactElement
  render?: RenderProp  // The element to draw in place of the `div`, or a function of the trigger's props
  className?: string  // Layout only (`w-full`, `mt-2`)
  onMenuHit?: ((hit: ContextHit) => void)  // Called as the menu opens with what was hit (the element under the pointer or the finger, or the focused one) and the trigger's own element: build the items that depend on it
```

### `ContextMenuContent`

The popup, opened at the point of the last right click or long press (or beside the focused part
for a keyboard open) and kept on screen by flipping. It mounts on the first open.

```ts
ContextMenuContent({ side, align, sideOffset, alignOffset, className, children, onClick, onKeyDown, ...props }: ContextMenuContentProps): ReactElement | null
  className?: string  // Layout only (`w-full`, `mt-2`)
  finalFocus?: boolean | RefObject<HTMLElement | null> | SdkFinalFocus  // Where focus goes when it closes: a ref, an element, a selector, a function, or `false` to leave it
```

## Slots

- `context-menu-trigger`, `data-name="context-menu-trigger"`
- `menu-content`, `data-name="context-menu-content"`
