---
name: Button
use when: 'an action the user takes: save, delete, open'
never when: 'the target is another page (use a link, or `render` a link through Button), or the control is a choice (use Switch, Segmented or Select)'
instead: [Switch, Segmented, Select]
subpath: basalt-ui/ui/button
peers: []
slots: [button]
---

# Button

A button on UI SDK. Works with no provider; polymorphism only through `render`, and a link rendered
through it (an `<a href>` or a router link) stays a link. `variant="link"`
is a text action that reads as a link (unclamp, "Show all"): brand ink, underlined on hover, no box.
`variant="quiet"` is plain text at rest with a frame on hover and keyboard focus, for an action
repeated on every row (Undo). On a touch screen it has no hover, so it stays text until pressed.

## Props

### `Button`

```ts
Button({ variant, size, shape, loading, disabled, focusableWhenDisabled, className, children, onClick, ...props }: ButtonProps): ReactElement
  // either aria-label + shape, shape or neither
  children?: ReactNode
  onClick?: MouseEventHandler<HTMLButtonElement>
  className?: string  // Layout only (`w-full`, `flex-1`, `mt-2`)
  size?: "key" | "sm" | "md" | "pad" | null
  variant?: "link" | "primary" | "secondary" | "ghost" | "danger" | "quiet" | null
  loading?: boolean  // Disables interaction, sets `aria-busy` and draws a spinner over the label; the label keeps its place (transparent, still the accessible name), so the button never changes width
  shape?: "default" | "icon" | "round"
  aria-label: string  [with shape="icon"]
```

### `Pressable`

A whole row, chip or disclosure that is one button. Styled by the caller; it owns focus, the
pointer-tier hit floor and `size` layout, and nothing else. `size="fill"` makes it the whole box of a
positioned parent (a card face that is one button): the parent places and sizes the box, the button
keeps its own radius, so the focus ring follows it.

```ts
Pressable({ size, className, onClick, ...props }: PressableProps): ReactElement
  children?: ReactNode
  onClick?: MouseEventHandler<HTMLButtonElement>
  size?: "none" | "row" | "fill" | "chip" | null
  className?: string  // Layout only (`w-full`, `flex-1`, `mt-2`), and a radius (`rounded-ctrl`, `rounded-chip`)
```

## `buttonVariants`

Part `button`.

- `variant`: `primary`, `secondary`, `ghost`, `danger`, `quiet`, `link` (default `secondary`)
- `size`: `md`, `sm`, `key`, `pad` (default `md`)
- `shape`: `default`, `icon`, `round` (default `default`)

## `pressableVariants`

Part `pressable`.

- `size`: `none`, `row`, `chip`, `fill` (default `none`)

## Slots

- `button`, `data-name="button"`
- `button`, `data-name="pressable"`
