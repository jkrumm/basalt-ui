/**
 * `useUnsavedGuard`: the route-level twin of a panel's close guard. While a form differs from its
 * defaults, leaving the route (a link, Back, a typed address) and closing the tab are blocked by
 * TanStack Router's `useBlocker`, and the reader answers with the same `LeaveConfirm` a panel asks.
 * No JSX and nothing from `ui/*`: the router subpath is headless, so the app mounts the question.
 */
import { useBlocker } from '@tanstack/react-router'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { isPristine } from '../core/form-dirty'
import { createLeaveGuard } from '../core/leave-guard'
import type { LeaveGuard } from '../core/leave-guard'
import type { FormLike } from '../core/ports'

/** TanStack's own flag first: after `reset(values)` the wrapper form's `options` still hold its first defaults. */
const unsaved = (form: FormLike<unknown>): boolean =>
  form.state.isDirty !== false && !isPristine(form)

/**
 * Blocks leaving the route and closing the tab while `form` differs from its default values, and
 * returns the guard `LeaveConfirm` (`basalt-ui/ui/leave-confirm`) asks the reader about. A blocked
 * navigation waits for Discard (it proceeds) or Keep editing (the page stays).
 * The values are compared structurally to `options.defaultValues` when the navigation happens, so a
 * field that never mounted (a lazy tab) still counts and a form saved a moment ago is not asked
 * about. The browser's own prompt on a closing tab carries its generic text.
 *
 * A form with a Save action is guarded, never drafted: a reload loses the edit, and a draft would
 * save one the person never chose to keep. A form that submits and leaves (a long textarea, many
 * fields) takes `useFormDraft` instead. A form inside a `Dialog`, `Sheet`, `Dock` or `Peek` needs no
 * call: the panel asks before it closes.
 *
 * @useWhen a form with a Save action sits on a route and a link, Back or a closed tab must not drop its unsaved edits
 * @neverWhen the form lives in a panel (`Dialog`, `Sheet`, `Dock`, `Peek`, `PageAside` ask on their own) or submits and leaves (`useFormDraft`)
 *
 * @example
 * const guard = useUnsavedGuard(form)
 * return (
 *   <>
 *     <SettingsForm form={form} />
 *     <LeaveConfirm guard={guard} />
 *   </>
 * )
 */
export function useUnsavedGuard(form: FormLike<unknown>): LeaveGuard {
  const dirty = useSyncExternalStore(
    (notify) => {
      const subscription = form.store.subscribe(notify)
      return () => subscription.unsubscribe()
    },
    () => unsaved(form),
    () => false,
  )
  const [guard] = useState(createLeaveGuard)
  useEffect(() => (dirty ? guard.hold() : undefined), [dirty, guard])
  useBlocker({
    // Blocked while the question is open; Discard lets the navigation through, Keep editing stops it.
    shouldBlockFn: () =>
      unsaved(form)
        ? new Promise<boolean>((settle) =>
            guard.request(
              () => settle(false),
              () => settle(true),
            ),
          )
        : false,
    enableBeforeUnload: () => unsaved(form),
  })
  return guard
}
