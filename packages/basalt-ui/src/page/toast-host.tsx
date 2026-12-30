import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { dialogs } from '../core/messages/dialogs'
import { useMessages } from '../core/messages/use-messages'
import { watchFoot } from './toast-foot'
import { connectNotifyHost } from '../core/notify'
import type { NotifyEntry } from '../core/notify'
import { createToaster } from '../ui/base-toast'
import type { ToastType } from '../ui/base-toast'
import { Button } from '../ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../ui/collapsible'
import { Toast, ToastClose, ToastDescription, ToastTitle, ToastViewport } from '../ui/toast'

type Tone = 'good' | 'warn' | 'bad' | 'info' | 'neutral'

const TONE: Record<string, Tone> = { error: 'bad', success: 'good', warning: 'warn', info: 'info' }

/** What a toast carries besides its text, on the toast's `data`. */
type ToastExtras = {
  undo?: NotifyEntry['undo']
  action?: { label: string; run: () => void }
  details?: readonly string[]
}

/** Mounted inside a toast: while one is shown, its viewport clears a composer at the foot. */
function FootClearance(): ReactElement {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const region = ref.current?.closest<HTMLElement>('[data-slot="toast-region"]')
    return region ? watchFoot(region) : undefined
  }, [])
  return <span ref={ref} hidden />
}

export type ToastHostProps = {
  /**
   * Where the stack stands: `bottom-right` (default), or `bottom-center`, which also lifts itself
   * above a `Composer` at the foot of the window. Both clear the phone's section bar.
   */
  position?: 'bottom-right' | 'bottom-center'
}

/**
 * The one toast host: mount it once, inside the app, as an explicit child. It drains the `notify`
 * queue (anything sent before it mounted included) into the viewport and never moves focus. An
 * error is announced urgently (mirrored into a `role=alert`), everything else politely. The stack
 * sits in the top layer and stays usable while a modal dialog is open.
 *
 * @useWhen the app calls `notify`
 * @neverWhen the app has no toasts: leaving it out keeps the toast code out of the bundle
 * @instead notify
 *
 * @example
 * <ToastHost />
 */
export function ToastHost({ position = 'bottom-right' }: ToastHostProps): ReactElement {
  const t = useMessages(dialogs)
  const [toaster] = useState(() => createToaster<ReactNode>())
  const [, setRedraws] = useState(0)

  // Runs after the region below has attached to the toaster, so no second region is mounted for it.
  useEffect(() => {
    const show = (entry: NotifyEntry): void => {
      const timeout =
        entry.undo === undefined || entry.timeout === 0
          ? entry.timeout
          : Math.max(entry.timeout, entry.undo.windowMs)
      const data: ToastExtras = {
        ...(entry.undo === undefined ? {} : { undo: entry.undo }),
        ...(entry.action === undefined ? {} : { action: entry.action }),
        ...(entry.details === undefined ? {} : { details: entry.details }),
      }
      toaster({
        id: entry.id,
        // A registered kind of the app's own is not one of UI SDK's; it lands on `data-type` as is.
        type: entry.kind as ToastType,
        priority: entry.priority === 'high' ? 'assertive' : 'polite',
        duration: timeout === 0 ? Number.POSITIVE_INFINITY : timeout,
        title: entry.title ?? entry.message,
        // Always set: an update keeps every field it is not given.
        description: entry.title === undefined ? undefined : entry.message,
        data,
      })
    }
    return connectNotifyHost({
      add: show,
      close: (id) => toaster.dismiss(id),
      refresh: () => setRedraws((n) => n + 1),
    })
  }, [toaster])

  return (
    <ToastViewport className="print:hidden" position={position} toaster={toaster}>
      {(toast) => {
        const { undo, action, details } = (toast.data ?? {}) as ToastExtras
        return (
          <Toast tone={TONE[toast.type ?? ''] ?? 'neutral'}>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <ToastTitle />
              <ToastDescription />
              {details === undefined ? null : (
                <Collapsible className="self-start">
                  <CollapsibleTrigger className="text-xs font-medium text-muted-foreground hover:text-foreground">
                    {t('toast.details')}
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <ul className="mt-1 flex flex-col gap-0.5 text-xs text-muted-foreground">
                      {details.map((line, index) => (
                        <li key={index}>{line}</li>
                      ))}
                    </ul>
                  </CollapsibleContent>
                </Collapsible>
              )}
              {undo === undefined && action === undefined ? null : (
                <div className="flex flex-wrap gap-1 self-start">
                  {undo === undefined ? null : (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={undo.state() === 'off'}
                      onClick={() => {
                        // A pending step elsewhere: the toast stays, to be tried again.
                        if (undo.state() !== 'ready') return
                        // Closed first: a `notify` under the same key from `revert` must survive.
                        toaster.dismiss(toast.id)
                        undo.revert()
                      }}
                    >
                      {t('toast.undo')}
                    </Button>
                  )}
                  {action === undefined ? null : (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        toaster.dismiss(toast.id)
                        action.run()
                      }}
                    >
                      {action.label}
                    </Button>
                  )}
                </div>
              )}
            </div>
            <ToastClose />
            {position === 'bottom-center' ? <FootClearance /> : null}
          </Toast>
        )
      }}
    </ToastViewport>
  )
}
