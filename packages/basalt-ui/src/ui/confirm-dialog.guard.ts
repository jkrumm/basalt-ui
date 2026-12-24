import type { ConfirmDialogProps } from './confirm-dialog'

/**
 * Hand-authored guard for `confirm-dialog` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject;
 * `closed` is dropped on eject. The guard pins the props a caller binds: the dialog is controlled,
 * and a confirmation with no title or no answer is a type error.
 */

// basalt:guard requires
type CalledConfirmDialog = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  label?: string
  cancelLabel?: string
  testIds?: { panel?: string; cancel?: string; confirm?: string }
  onConfirm: () => void | Promise<void>
  destructive?: boolean
}

export const requiresConfirmDialog = (
  c: CalledConfirmDialog,
): Pick<
  ConfirmDialogProps,
  | 'open'
  | 'onOpenChange'
  | 'title'
  | 'description'
  | 'label'
  | 'cancelLabel'
  | 'testIds'
  | 'onConfirm'
  | 'destructive'
> => c

// basalt:guard closed
// @ts-expect-error a confirmation with no title names nothing for a screen reader
export const untitled: ConfirmDialogProps = {
  open: true,
  onOpenChange: () => undefined,
  onConfirm: () => undefined,
}

// @ts-expect-error a confirmation with no answer has nothing to confirm
export const unanswered: ConfirmDialogProps = {
  open: true,
  onOpenChange: () => undefined,
  title: 'x',
}
