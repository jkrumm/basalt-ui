---
name: Popover
use when: 'a panel of any content hangs off one trigger, is not a decision and the reader travels into it (a filter pill, a rich hover panel, a small form)'
never when: 'the content is a list of actions (use `Menu`), a one-line hint on an icon (use `Tooltip`) or a card that is only read (use `RichTooltip`)'
instead: [Tooltip, Dialog, Sheet, Peek]
subpath: basalt-ui/ui/popover
peers: []
slots: [popover-trigger, popover-content]
---

# Popover

A floating panel anchored to its trigger on UI SDK: click or Enter opens it, Escape and an
outside click close it, focus moves in and returns, and it opens in the top layer above the page.
Open state stays with the caller (`open`/`onOpenChange`) or the trigger. Works with no provider.

## Props

### `Popover`

```ts
Popover({ present, open, defaultOpen, onOpenChange, ...props }: PopoverProps): ReactElement
  present?: OverlayPresent  // How the panel opens: `auto` keeps it anchored, and on a phone (compact width, coarse pointer) lifts it into a bottom sheet only when it would not fit the viewport; `popup` and `sheet` force one
```

### `PopoverTrigger`

The element that opens a `Popover`. It carries no look of its own: pass `render={<Button />}`, or
`render={<SwatchButton />}` (`basalt-ui/ui/status`) for a round color dot in a line of text.
`openOnHover` (with `delay` and `closeDelay`) opens the panel on hover as well as on press.

```ts
PopoverTrigger({ openOnHover, delay, closeDelay, className, ...props }: PopoverTriggerProps): ReactElement
  className?: string  // Layout only (`w-96`, `mt-2`)
```

### `PopoverContent`

The panel, drawn in the top layer and positioned by UI SDK. It must be named: pass `aria-label` or
`aria-labelledby`, or a missing name fails to type-check. `finalFocus` and `initialFocus` name
where focus goes when it closes and opens.

```ts
PopoverContent({ anchor, side, align, sideOffset, alignOffset, initialFocus, finalFocus, onKeyDown, className, children, ...props }: PopoverContentProps): ReactElement
  // either aria-label or aria-labelledby
  aria-label: string
  className?: string  // Layout only (`w-96`, `mt-2`)
  anchor?: RefObject<Element | null> | SdkAnchor | null  // An element, a selector, a point, a virtual rect, or a ref to an element
  initialFocus?: boolean | RefObject<HTMLElement | null> | SdkInitialFocus  // Where focus goes when it opens: a ref, an element, a selector, a function, or `false`
  finalFocus?: boolean | RefObject<HTMLElement | null> | SdkFinalFocus  // Where focus goes when it closes
  aria-labelledby: string
```

## `popoverContentVariants`

Part `popover-content`.

No variant axes.

## Slots

- `popover-trigger`, `data-name="popover-trigger"`
- `popover-content`, `data-name="popover-content"`
