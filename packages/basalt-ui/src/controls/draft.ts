/**
 * `useFormDraft`: a local, per-device draft of an unfinished form. Restores once after mount (the
 * first render stays the server value, so hydration matches), autosaves on a trailing 500 ms, flushes
 * when the tab hides or the form unmounts, and deletes the key once the form is pristine again.
 *
 * Storage is `persisted`'s: the key is `basalt:form:<owner>:<key>` (`basalt:form:<key>` for an owner
 * of `null`) and `persisted.clearOwner(owner)` removes it at logout. A 1.x draft under
 * `basalt:form:<key>` is read once, written to the new key and deleted.
 */
import { useEffect, useRef, useState } from 'react'
import { debounce } from '../core/debounce'
import { isPristine, liveDefaults } from '../core/form-dirty'
import { persisted } from '../core/persisted'
import type { PersistedSchema } from '../core/persisted'
import type { FormLike } from '../core/ports'
import type { UseFormDraftOptions, UseFormDraftResult } from './contract'

const AUTOSAVE_MS = 500

const storeKey = (owner: string | null, key: string): string =>
  owner === null ? `form:${key}` : `form:${owner}:${key}`

const isSame = (values: unknown, defaultValues: unknown): boolean =>
  isPristine({ state: { values }, options: { defaultValues } })

function draftStore<V>(o: UseFormDraftOptions<V>, key: string) {
  return persisted<V | null>(key, {
    version: o.version,
    initial: null,
    schema: o.schema as unknown as PersistedSchema<V | null>,
  })
}

/**
 * Keeps an unfinished form across a reload. The form's `defaultValues` stay the server value
 * (`keepDefaultValues`), so the form is dirty against the server while a draft is applied. A
 * successful submit deletes the key and re-bases the form on the submitted values, however the app
 * closes it: the draft is deleted even when the save's own `onSuccess` unmounts the form mid-submit
 * (nothing is left to re-base then). A failed submit, a cancel and a reload keep it; `clear()` is
 * for a discard, not for a save. A stored draft equal to the form's default values is deleted on
 * mount instead of restored, so `status` stays `'none'`.
 *
 * @useWhen a submit-and-leave form with a textarea or more than three fields can be lost to a reload
 * @neverWhen the form is an instant-apply preference (`persisted`) or a settings form with a Save action
 * @instead useUnsavedGuard
 *
 * @example
 * const form = useForm({ defaultValues, validators: { onSubmitAsync: toSubmitErrors(save) } })
 * const draft = useFormDraft(form, { key: `run-edit:${id}`, version: 1, schema: Schema, owner: userId })
 * // a successful submit clears the draft and re-bases the form itself (its isSubmitted and
 * // isSubmitSuccessful reset with it); `draft.clear()` is for a discard
 */
export function useFormDraft<V>(form: FormLike<V>, o: UseFormDraftOptions<V>): UseFormDraftResult {
  const [status, setStatus] = useState<UseFormDraftResult['status']>('none')
  const key = storeKey(o.owner, o.key)
  const store = draftStore(o, key)
  const writer = useRef<ReturnType<typeof debounce<[]>> | null>(null)
  const [pushes, setPushes] = useState(0)
  const reapply = useRef<(() => void) | null>(null)

  useEffect(() => {
    let draft = store.get()
    if (draft === null && o.owner !== null) {
      // The 1.x key: read once, adopted under the new key, then gone.
      const legacy = draftStore(o, `form:${o.key}`)
      const old = legacy.get()
      if (old !== null) {
        store.set(old)
        draft = store.get()
      }
      legacy.reset()
    }
    const defaultValues = liveDefaults(form)
    if (draft !== null && isSame(draft, defaultValues)) {
      // A draft that equals the server value is no draft: a save left it, or the edit was reverted.
      store.reset()
      draft = null
    }
    if (draft !== null) {
      form.reset(draft, { keepDefaultValues: true })
      // oxlint-disable-next-line react/set-state-in-effect -- the restore runs after mount so the first render stays the server value
      setStatus('restored')
    }

    // Subscribed after the restore, so the restore's own notification never reads as an edit.
    let seen: unknown = form.state.values
    let seenDefaults = defaultValues
    // True from the restore to the first edit: only then can new defaults overwrite the draft.
    let restored = draft !== null
    let pushed = false
    let applying = false
    let submitting = form.state.isSubmitting
    let unmounted = false
    const save = debounce(() => {
      // This mount's own form and store: a pending edit must never land under a newer key.
      if (isPristine(form)) store.reset()
      else store.set(form.state.values)
    }, AUTOSAVE_MS)
    writer.current = save
    const subscription = form.store.subscribe(() => {
      const submitEnded = submitting && !form.state.isSubmitting
      submitting = form.state.isSubmitting
      // TanStack's own flag; the `FormLike` seam does not name it, a form without it never clears.
      const succeeded = (form.state as { isSubmitSuccessful?: boolean }).isSubmitSuccessful === true
      if (submitEnded && succeeded) {
        restored = false
        // A saved form has no draft: drop the pending write and the key, then re-base the form on
        // what was submitted so it reads pristine without the app's own success step.
        save.cancel()
        store.reset()
        if (unmounted) {
          // The save's own `onSuccess` closed the form: nothing is left to re-base.
          subscription.unsubscribe()
          return
        }
        form.reset(form.state.values, { keepDefaultValues: false })
        seen = form.state.values
        return
      }
      if (unmounted) {
        // A failed submit keeps the draft the unmount flushed; the form is gone either way.
        if (submitEnded) subscription.unsubscribe()
        return
      }
      // The store also fires for `isSubmitting` and `canSubmit`; only a values change is an edit.
      if (applying || form.state.values === seen) return
      seen = form.state.values
      // The unmount flush runs after the fields let go of the form, so its defaults are found here.
      const next = liveDefaults(form)
      // New defaults written into an untouched form are a push, not an edit: nothing is saved or
      // deleted, and the draft goes back on after this commit, when the key is known to have stayed.
      const push =
        restored &&
        (form.state as { isTouched?: boolean }).isTouched !== true &&
        !isSame(next, seenDefaults) &&
        isSame(form.state.values, next)
      seenDefaults = next
      if (push) {
        pushed = true
        setPushes((n) => n + 1)
        return
      }
      restored = false
      save.call()
    })
    reapply.current = () => {
      if (!pushed) return
      pushed = false
      const kept = store.get()
      if (kept === null) return
      if (isSame(kept, liveDefaults(form))) {
        // The server caught up with the draft.
        store.reset()
        setStatus('none')
        return
      }
      applying = true
      form.reset(kept, { keepDefaultValues: true })
      applying = false
      seen = form.state.values
    }
    const flushOnHide = (): void => {
      if (document.visibilityState === 'hidden') save.flush()
    }
    const flush = (): void => save.flush()
    document.addEventListener('visibilitychange', flushOnHide)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', flushOnHide)
      window.removeEventListener('pagehide', flush)
      save.flush()
      writer.current = null
      // A submit still in flight (the save's `onSuccess` closed the form) keeps its listener until
      // it ends, so a success can still clear the key the flush above just wrote.
      if (submitting) unmounted = true
      else subscription.unsubscribe()
    }
    // One restore per mounted draft: the key identifies it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // Declared after the effect above: on a step to another key, that one has replaced `reapply` first.
  useEffect(() => reapply.current?.(), [pushes])

  return {
    status,
    clear() {
      writer.current?.cancel()
      store.reset()
    },
  }
}
