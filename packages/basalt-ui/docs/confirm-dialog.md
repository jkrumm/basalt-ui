---
name: ConfirmDialog
use when: 'a button or a handler of your own deletes or cannot be undone and the reader must say yes first (an `Action` takes `confirm`; typing a word is `FormConfirmRow`)'
never when: 'the act can be undone with a toast (use `useNotify` with Undo) or the reader must type a word to proceed (use `FormConfirmRow`)'
instead: [AlertDialog, FormConfirmRow, Dialog]
subpath: basalt-ui/ui/confirm-dialog
peers: []
slots: []
---

# ConfirmDialog

The "are you sure" step of a destructive act: a controlled `AlertDialog` with a title, a
description, Cancel (the `common.cancel` message) and one answer button, a danger button by
default. Escape and Cancel close it and run nothing; `onConfirm` runs on the answer button only.
A promise from `onConfirm` keeps it open and busy, and a rejection shows its cause under the
description. Where an `Action` can ask (a table row, the bulk bar, a card, the palette), declare
`confirm` on the action instead: the same dialog opens on every door.

## Props

### `ConfirmDialog`

```ts
ConfirmDialog({ open, onOpenChange, title, description, label, onConfirm, destructive, finalFocus, }: ConfirmDialogProps): ReactElement
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode  // The question: `Delete invoice 41?`
  description?: ReactNode  // One sentence under it: what happens, and that it cannot be undone
  label?: ReactNode  // The answer button's label: the `common.confirm` message when absent
  onConfirm: () => void | Promise<void>  // Runs once the reader presses the answer button
  destructive?: boolean  // The answer button is drawn as a danger button; `false` draws it primary
  finalFocus?: boolean | React.RefObject<HTMLElement | null> | ((closeType: InteractionType) => boolean | HTMLElement | null | void)  // Where focus goes once the dialog closes: the opener, where the reader opened it from a menu
```

## Slots


