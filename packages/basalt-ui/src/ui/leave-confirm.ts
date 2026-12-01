import { createElement, useEffect, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import type { LeaveGuard } from '../core/leave-guard'
import { page } from '../core/messages/page'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { Button } from './button'
import { AlertDialog, AlertDialogContent } from './dialog'

const closed = (): boolean => false

/**
 * The question a panel asks before it drops unsaved edits: `Discard unsaved changes?` with Keep
 * editing and Discard, an `AlertDialog` that is open while `guard` has a request waiting. `Dialog`,
 * `Sheet`, `Dock`, `Peek` and `PageAside` mount it themselves; mount it beside a hand-built panel,
 * or beside a form that holds `useUnsavedGuard`'s guard, outside the panel's element so its keys never
 * reach the panel's. Written without JSX so `ui/` keeps one component module per primitive.
 *
 * @useWhen a hand-built panel hands its own guard to its forms, or `useUnsavedGuard` guards a route, and the reader must be asked
 * @neverWhen the panel is a `Dialog`, `Sheet`, `Dock`, `Peek` or `PageAside` (each asks on its own)
 *
 * @example
 * const guard = useUnsavedGuard(form)
 * <LeaveConfirm guard={guard} />
 */
export function LeaveConfirm({ guard }: { guard: LeaveGuard }): ReactElement {
  const t = useMessages(page, common)
  const open = useSyncExternalStore(guard.subscribe, guard.pending, closed)
  // A question never outlives the panel that asked: Back can close it with the question up.
  useEffect(() => () => guard.keep(), [guard])
  return createElement(
    AlertDialog,
    {
      open,
      onOpenChange: (next: boolean) => {
        if (!next) guard.keep()
      },
    },
    createElement(
      AlertDialogContent,
      { title: t('page.discardTitle'), description: t('page.discardDescription') },
      createElement(
        'div',
        { className: 'flex flex-wrap justify-end gap-2' },
        createElement(Button, { variant: 'secondary', onClick: guard.keep }, t('page.keepEditing')),
        createElement(Button, { variant: 'danger', onClick: guard.discard }, t('common.discard')),
      ),
    ),
  )
}
