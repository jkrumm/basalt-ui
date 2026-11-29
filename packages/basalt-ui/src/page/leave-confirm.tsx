/**
 * The question a record panel asks before it drops unsaved edits (`core/leave-guard.ts`). Mount it
 * beside the panel, outside its element, so its keys never reach the panel's.
 */
import { useEffect, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import type { LeaveGuard } from '../core/leave-guard'
import { page } from '../core/messages/page'
import { useMessages } from '../core/messages/use-messages'
import { Button } from '../ui/button'
import { AlertDialog, AlertDialogContent } from '../ui/dialog'

const closed = (): boolean => false

export function LeaveConfirm({ guard }: { guard: LeaveGuard }): ReactElement {
  const t = useMessages(page)
  const open = useSyncExternalStore(guard.subscribe, guard.pending, closed)
  // A question never outlives the panel that asked: Back can close it with the question up.
  useEffect(() => () => guard.keep(), [guard])
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) guard.keep()
      }}
    >
      <AlertDialogContent title={t('page.discardTitle')} description={t('page.discardDescription')}>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={guard.keep}>
            {t('page.keepEditing')}
          </Button>
          <Button variant="danger" onClick={guard.discard}>
            {t('page.discard')}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
