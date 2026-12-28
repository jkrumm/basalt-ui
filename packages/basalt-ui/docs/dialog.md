---
name: Dialog
use when: 'a modal decision or a short form interrupts the page; a destructive confirm is `ConfirmDialog`, or `confirm` on an `Action` (answers of your own: `AlertDialog`; modal decision: `Dialog`, edit beside the page: `Sheet`, name an icon: `Tooltip`, anywhere else: `Popover`)'
never when: 'the content is a long edit beside the page (use `Sheet`) or a hint on a trigger (use `Popover` or `Tooltip`)'
instead: [Sheet, Popover, Tooltip, Peek]
subpath: basalt-ui/ui/dialog
peers: []
slots: [dialog-trigger, dialog-content, dialog-title, dialog-description, dialog-close, alert-dialog-trigger, alert-dialog-content]
---

# Dialog

A modal dialog on UI SDK: focus is trapped, Escape and the corner close dismiss it, and it is
always in the top layer above the page. Open state stays with the caller (`open`/`onOpenChange`) or the
trigger. Works with no provider. For viewer keys use `useHotkey` with `enabled: open`: an app
with the shell imports it from `basalt-ui/shell`; a parts-profile app declares
`@tanstack/react-hotkeys` at basalt's pinned version and imports it from there. Target the popup
ref for keys after focus enters it; use `target: window` if a key must also work before focus
moves into the popup. Leave Escape to the dialog's dismissal. Arrow, Home and End keys pass
through the popup, so a page's own key on `window` fires behind the open dialog unless its
`enabled` says otherwise, and so does a `defineCommands` chord on them with no `area`; a dialog inside a menu, toolbar or tab list still stops them, so pass
`capture: true` there.

## Props

### `Dialog`

```ts
Dialog({ open, defaultOpen, onOpenChange, disablePointerDismissal, ...props }: DialogProps): ReactElement
  disablePointerDismissal?: boolean  // A press outside leaves it open: only Escape and a close button dismiss it
```

### `DialogTrigger`

The element that opens a `Dialog`. It carries no look of its own: pass `render={<Button />}`.

```ts
DialogTrigger({ className, ...props }: DialogTriggerProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
```

### `DialogContent`

The dialog panel with its backdrop, a light wash of the canvas so the page stays readable behind
it. `title` is required and names the dialog; `description` is optional. The corner close button
is part of the panel and named by the `common.close` message. A viewer adds `meta` (a muted line)
and `actions` (icon buttons) to the header. `split` is the wizard panel: no header and no
padding, the title and description are read by assistive tech only, and the children (a
`WizardDialog`) draw their own top bar with a `DialogClose`.

```ts
DialogContent({ title, description, meta, actions, size, split, form, present, className, children, initialFocus, finalFocus, ...props }: DialogContentProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
  initialFocus?: boolean | RefObject<HTMLElement | null> | SdkInitialFocus
  finalFocus?: boolean | RefObject<HTMLElement | null> | SdkFinalFocus
  children?: ReactNode
  title: ReactNode  // The accessible name and the visible heading
  description?: ReactNode  // One sentence under the title; it also describes the dialog to assistive tech
  size?: "sm" | "md" | "lg" | "wide" | null
  split?: boolean  // The wizard panel, for a `WizardDialog` body: no header and no padding, `title` and `description` read by assistive tech only, and the children draw their own top bar with a `DialogClose`
  meta?: ReactNode  // A muted line under the title, such as a file's size and date
  actions?: readonly DialogAction[]  // Icon actions between the title and the close, at most four
  form?: boolean  // The panel holds a form (or, with `split`, the wizard): on a phone (compact width, coarse pointer) it opens as a full-height sheet from the bottom instead of centred
  present?: OverlayPresent  // Forces the presentation: `popup` centred, `sheet` full height from the bottom, `auto` by `form` and the viewport
```

### `DialogTitle`

The dialog's heading. `DialogContent` renders it from its `title`; use it directly only inside
a hand-built popup.

```ts
DialogTitle({ className, ...props }: DialogTitleProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
```

### `DialogDescription`

The dialog's lead-in sentence. `DialogContent` renders it from its `description`.

```ts
DialogDescription({ className, ...props }: DialogDescriptionProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
```

### `DialogClose`

Closes the dialog. With no children it is the corner glyph, named by the `common.close` message;
with children it is a bare close trigger: pass `render={<Button />}` for a Cancel button.

```ts
DialogClose({ className, children, ...props }: DialogCloseProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
```

### `AlertDialog`

A confirmation that needs an explicit answer: it has no corner close and an outside click does
not dismiss it. A plain destructive confirm is `ConfirmDialog` (or `confirm` on an `Action`); use
`AlertDialog` for answers of your own, otherwise `Dialog`.

```ts
AlertDialog({ open, defaultOpen, onOpenChange, ...props }: AlertDialogProps): ReactElement
```

### `AlertDialogTrigger`

The element that opens an `AlertDialog`. It carries no look of its own: pass `render`.

```ts
AlertDialogTrigger({ className, ...props }: AlertDialogTriggerProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
```

### `AlertDialogContent`

The alert panel: required `title`, optional `description`, and the answers as children (each a
`DialogClose`).

```ts
AlertDialogContent({ title, description, className, children, initialFocus, finalFocus, ...props }: AlertDialogContentProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
  initialFocus?: boolean | RefObject<HTMLElement | null> | SdkInitialFocus
  finalFocus?: boolean | RefObject<HTMLElement | null> | SdkFinalFocus
  children?: ReactNode
  title: ReactNode  // The accessible name and the visible heading
  description?: ReactNode  // One sentence under the title; it also describes the dialog to assistive tech
```

## `dialogContentVariants`

Part `dialog-content`.

- `size`: `sm`, `md`, `lg`, `wide` (default `md`)

## `alertDialogContentVariants`

Part `alert-dialog-content`.

No variant axes.

## Slots

- `dialog-trigger`, `data-name="dialog-trigger"`
- `dialog-content`, `data-name="dialog-content"`
- `dialog-title`, `data-name="dialog-title"`
- `dialog-description`, `data-name="dialog-description"`
- `dialog-close`, `data-name="dialog-close"`
- `alert-dialog-trigger`, `data-name="alert-dialog-trigger"`
- `alert-dialog-content`, `data-name="alert-dialog-content"`
