---
name: ToastHost
use when: 'the app calls `notify`'
never when: 'the app has no toasts: leaving it out keeps the toast code out of the bundle'
instead: [notify]
subpath: basalt-ui/page
peers: []
slots: []
---

# ToastHost

The one toast host: mount it once, inside the app, as an explicit child. It drains the `notify`
queue (anything sent before it mounted included) into the viewport and never moves focus. An
error is announced urgently (mirrored into a `role=alert`), everything else politely. The stack
sits in the top layer and stays usable while a modal dialog is open.

## Signature

```ts
ToastHost({ position }: ToastHostProps): ReactElement
  position?: "bottom-right" | "bottom-center"  // Where the stack stands: `bottom-right` (default), or `bottom-center`, which also lifts itself above a `Composer` at the foot of the window
```

`ToastHostProps` import from `basalt-ui/page`: `import type { ToastHostProps } from 'basalt-ui/page'`.

## Example

```tsx
<ToastHost />
```
