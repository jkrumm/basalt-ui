import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { common } from '../core/messages/common'
import { useMessages } from '../core/messages/use-messages'
import { Button } from './button'
import { AlertDialog, AlertDialogContent } from './dialog'
import type { AlertDialogContentProps } from './dialog'

/** Every `data-slot` this module renders, in export order: none of its own, the panel is `alert-dialog-content`. */
export const confirmDialogParts = [] as const

export type ConfirmDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The question: `Delete invoice 41?`. */
  title: ReactNode
  /** One sentence under it: what happens, and that it cannot be undone. */
  description?: ReactNode
  /** The answer button's label: the `common.confirm` message when absent. Name the act: `Delete`. */
  label?: ReactNode
  /** The other button's label: the `common.cancel` message when absent. Say what stays: `Keep voting`. */
  cancelLabel?: ReactNode
  /** `data-testid` of the panel, the Cancel button and the answer button. */
  testIds?: { panel?: string; cancel?: string; confirm?: string }
  /**
   * Runs once the reader presses the answer button. A promise keeps the dialog open and the button
   * busy until it settles, then closes it; a rejection leaves it open and shows its cause.
   */
  onConfirm: () => void | Promise<void>
  /** The answer button is drawn as a danger button; `false` draws it primary. Default `true`. */
  destructive?: boolean
  /** Where focus goes once the dialog closes: the opener, where the reader opened it from a menu. */
  finalFocus?: AlertDialogContentProps['finalFocus']
}

function causeOf(error: unknown): string {
  if (error instanceof Error && error.message !== '') return error.message
  return typeof error === 'string' && error !== '' ? error : String(error)
}

/**
 * The "are you sure" step of a destructive act: a controlled `AlertDialog` with a title, a
 * description, Cancel (the `common.cancel` message, or `cancelLabel`) and one answer button, a
 * danger button by default. Focus starts on Cancel, so Enter on an opened dialog runs nothing.
 * Escape and Cancel close it and run nothing; `onConfirm` runs on the answer button only. A
 * promise from `onConfirm` keeps it open and busy, and a rejection shows its cause under the
 * description. Where an `Action` can ask (a table row, the bulk bar, a card, the palette), declare
 * `confirm` on the action instead: the same dialog opens on every door.
 *
 * @useWhen a button or a handler of your own deletes or cannot be undone and the reader must say yes first (an `Action` takes `confirm`; typing a word is `FormConfirmRow`)
 * @neverWhen the act can be undone with a toast (use `useNotify` with Undo) or the reader must type a word to proceed (use `FormConfirmRow`)
 * @instead FormConfirmRow, Dialog
 *
 * @example
 * <ConfirmDialog
 *   open={pending !== null}
 *   onOpenChange={(open) => !open && setPending(null)}
 *   title="Delete invoice 41?"
 *   description="This cannot be undone."
 *   label="Delete"
 *   onConfirm={() => deleteInvoice(41)}
 * />
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  cancelLabel,
  testIds,
  onConfirm,
  destructive = true,
  finalFocus,
}: ConfirmDialogProps): ReactElement {
  const t = useMessages(common)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  // A parent that opens the dialog again never passes through `change`.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setFailure(null)
  }

  const change = (next: boolean): void => {
    // A pending answer cannot be walked away from: Escape and Cancel wait for it.
    if (busy && !next) return
    onOpenChange(next)
  }

  const answer = async (): Promise<void> => {
    if (busy) return
    setFailure(null)
    setBusy(true)
    try {
      await onConfirm()
    } catch (error) {
      setFailure(causeOf(error))
      setBusy(false)
      return
    }
    setBusy(false)
    onOpenChange(false)
  }

  return (
    <AlertDialog open={open} onOpenChange={change}>
      <AlertDialogContent
        title={title}
        data-testid={testIds?.panel}
        {...(description !== undefined && { description })}
        {...(finalFocus !== undefined && { finalFocus })}
      >
        {failure !== null && (
          <p role="alert" className="m-0 w-full text-sm text-destructive">
            {failure}
          </p>
        )}
        <Button
          variant="secondary"
          disabled={busy}
          data-testid={testIds?.cancel}
          onClick={() => change(false)}
        >
          {cancelLabel ?? t('common.cancel')}
        </Button>
        <Button
          variant={destructive ? 'danger' : 'primary'}
          loading={busy}
          data-testid={testIds?.confirm}
          onClick={() => void answer()}
        >
          {label ?? t('common.confirm')}
        </Button>
      </AlertDialogContent>
    </AlertDialog>
  )
}
