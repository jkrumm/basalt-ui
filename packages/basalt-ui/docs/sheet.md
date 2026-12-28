---
name: Sheet
use when: 'a record is edited or inspected beside the page and the page behind stays in view (modal decision: `Dialog`)'
never when: 'the question is a yes or no (use `Dialog`, or `AlertDialog` for a destructive confirm)'
instead: [Dialog, Dock, Peek]
subpath: basalt-ui/ui/sheet
peers: []
slots: [drawer-trigger, drawer-content, drawer-title, drawer-close]
---

# Sheet

A panel beside the page on UI SDK's drawer: edit a record without leaving it. `present="auto"`
moves it with the width: one media query read picks the edge and the swipe-to-dismiss axis, and
it reads as narrow on the server and during hydration, so server and client markup never differ.
Open state stays with the caller or the trigger, or binds to a handle: `state` is a boolean field
(open while true) or a string field (open while non-empty, the record a URL names), and closing
calls its `clear()`, as `PageAside`'s `state` does. A string-bound sheet opens by writing the
field (a `SheetTrigger` cannot name a record), a boolean-bound one also by its trigger. Works with no provider.

## Props

### `Sheet`

```ts
Sheet(props: SheetProps): ReactElement
  // either state or neither
  disablePointerDismissal?: boolean  // A press outside leaves it open: only Escape, a swipe and the close button dismiss it
  present?: Present  // The edge it opens from
  snapPoints?: readonly SheetSnap[]  // Where a bottom sheet rests besides its content height (`peek` 20 %, `third`, `half`, `full` 90 %), smallest first: `['half', 'full']` opens at half the viewport and drags to 90 %; a drag down from the lowest point dismisses
  defaultSnapPoint?: SheetSnap  // The rest it opens at, one of `snapPoints`; unset, the first
  snapPoint?: SheetSnap  // The rest it stands at, for a caller that holds it: a drag reports through `onSnapPointChange` and moves the sheet only once this changes
  onSnapPointChange?: (snapPoint: SheetSnap) => void  // Called with the rest a drag settles on
  snapToSequentialPoints?: boolean  // A fling moves one rest at a time; by default its speed may carry it past rests
  fill?: boolean  // A bottom sheet is as tall as its highest rest (90 % with no `snapPoints`) whatever it holds, so short content has the same rests as long content
  bottomInset?: string | number  // The height of a pinned bottom bar the sheet stands on, as pixels or a CSS length (`'var(--bar-h, 0px)'`): the sheet and its scrim end above it
  modeless?: boolean  // A drawer over a page that stays live: no scrim, nothing inert, a tap on the page behind passes through, and only Escape or the close button dismisses it
  state?: SheetState  // Open while the handle is `true` (boolean) or non-empty (string); closing calls `clear()`
  open?: never
  defaultOpen?: never
  onOpenChange?: never
```

### `SheetTrigger`

The element that opens a `Sheet`. It carries no look of its own: pass `render={<Button />}`.

```ts
SheetTrigger({ className, ...props }: SheetTriggerProps): ReactElement
  className?: string  // Layout only (`w-120`, `mt-2`)
```

### `SheetContent`

The sheet panel with its backdrop, drawn in the one panel anatomy `Peek`, `Dock` and
`PageAside` share: a header at the bar height (`tag`, `title`, `actions`, the close button), a
body that scrolls and an optional `footer` band for a form's actions. `title` is required and
names the sheet; the corner close button is named by the `common.close` message. On the right
edge a handle on its start edge resizes it (pointer, or ArrowLeft and ArrowRight on the focused
handle, Enter or a double click to reset), and the device remembers the width.

```ts
SheetContent({ title, tag, actions, footer, plain, className, style, ref, initialFocus, finalFocus, children, ...props }: SheetContentProps): ReactElement
  className?: string  // Layout only (`w-120`, `mt-2`)
  children?: ReactNode
  title: ReactNode  // The accessible name and the visible heading
  tag?: string  // A short mono tag before the title (`#12`)
  actions?: readonly DialogAction[]  // Icon actions in the header between the title and the close, at most four
  footer?: ReactNode  // A band under the scrolling body for a form's actions
  plain?: boolean  // No header and no close button: the children fill the sheet, and `title` only names it for assistive tech
  initialFocus?: boolean | RefObject<HTMLElement | null> | SdkInitialFocus  // Where focus goes when it opens: a ref, an element, a selector, a function, or `false`
  finalFocus?: boolean | RefObject<HTMLElement | null> | SdkFinalFocus  // Where focus goes when it closes
  ref?: RefObject<HTMLDivElement | null> | ((el: HTMLDivElement | null) => void)
```

### `SheetTitle`

The sheet's heading. `SheetContent` renders it from its `title`.

```ts
SheetTitle({ className, ...props }: SheetTitleProps): ReactElement
  className?: string  // Layout only (`w-120`, `mt-2`)
```

### `SheetClose`

Closes the sheet. With no children it is the corner glyph, named by the `common.close` message;
with children it is a bare close trigger: pass `render={<Button />}` for a Cancel button.

```ts
SheetClose({ className, children, ...props }: SheetCloseProps): ReactElement
  className?: string  // Layout only (`w-120`, `mt-2`)
```

## `sheetContentVariants`

Part `sheet-content`.

- `present`: `bottom`, `right`, `auto` (default `auto`); not a prop of `SheetContent`, which resolves it itself

## Slots

- `drawer-trigger`, `data-name="sheet-trigger"`
- `drawer-content`, `data-name="sheet-content"`
- `drawer-title`, `data-name="sheet-title"`
- `drawer-close`, `data-name="sheet-close"`
