---
name: Toast
use when: 'a result needs a short, passing note the user can ignore (toast vs inline vs inbox)'
never when: 'the message must be read to continue (use `Dialog`) or belongs next to a field (use inline `FieldError`)'
instead: [Dialog, Field]
subpath: basalt-ui/ui/toast
peers: []
slots: [toast-region, toast, toast-title, toast-description, toast-close]
---

# Toast

One toast: the surface with its `tone` dot, inside a `ToastViewport`'s render function.

## Props

### `ToastViewport`

The stack of toasts of one toaster (`createToaster()` from UI SDK), in the top layer and usable
while a modal dialog is open. Named by the `toast.viewport` message; `children` renders each
toast. The app-level `ToastHost` owns the toaster that `notify` feeds.

```ts
ToastViewport({ position, className, ...props }: ToastViewportProps): ReactElement
  className?: string  // Layout only (`mt-2`)
  position?: "bottom-right" | "bottom-center" | null
```

### `Toast`

```ts
Toast({ tone, toast: _toast, className, ...props }: ToastProps): ReactElement
  className?: string  // Layout only (`mt-2`)
  tone?: "neutral" | "good" | "warn" | "bad" | "info" | null
  toast?: ToastData<ReactNode>  // The toast the viewport's render function hands over
```

### `ToastTitle`

The toast's headline; it renders the toast's own title when given no children.

```ts
ToastTitle({ className, ...props }: ToastTitleProps): ReactElement
  className?: string  // Layout only (`mt-2`)
```

### `ToastDescription`

The toast's detail line; it renders the toast's own description when given no children.

```ts
ToastDescription({ className, ...props }: ToastDescriptionProps): ReactElement
  className?: string  // Layout only (`mt-2`)
```

### `ToastClose`

Dismisses the toast. With no children it is the corner glyph, named by the `common.dismiss`
message.

```ts
ToastClose({ className, children, ...props }: ToastCloseProps): ReactElement
  className?: string  // Layout only (`mt-2`)
```

## `toastViewportVariants`

Part `toast-viewport`.

- `position`: `bottom-right`, `bottom-center` (default `bottom-right`)

## `toastVariants`

Part `toast`.

- `tone`: `neutral`, `good`, `warn`, `bad`, `info` (default `neutral`)

## Slots

- `toast-region`, `data-name="toast-viewport"`
- `toast`, `data-name="toast"`
- `toast-title`, `data-name="toast-title"`
- `toast-description`, `data-name="toast-description"`
- `toast-close`, `data-name="toast-close"`
