/**
 * `toSubmitErrors`: a form's `onSubmitAsync` validator over a save function. A save that resolves
 * returns no error; a save that throws (an `unwrap`ped `{ data, error }` envelope, a `fetch` failure)
 * becomes the form's error shape: field messages by field name and one form-level message. TanStack
 * Form clears them on the next change.
 */

import type { SubmitErrors, ToSubmitErrors } from './contract'
import { controls } from '../core/messages/controls'
import { useMessages } from '../core/messages/use-messages'
import {
  bodySentence,
  firstMessage,
  hasBody,
  isObject,
  readable,
  statusSentence,
} from '../common/server-error'
import { NetworkError } from '../data/unwrap'

/**
 * The form-level message of a throw that carries none: the English sentence, which doubles as the
 * mark the field and the footer translate, since a save runs outside React.
 */
export const SUBMIT_FAILED = controls['controls.submitFailed']

/** A form's error as the reader sees it: `toSubmitErrors`' own sentence comes in their language. */
export function useShownError(error: string | undefined): string | undefined {
  const t = useMessages(controls)
  return error === SUBMIT_FAILED ? t('controls.submitFailed') : error
}

function fieldsOf(value: unknown): Record<string, string> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
  const fields: Record<string, string> = {}
  for (const [name, entry] of Object.entries(value)) {
    const message = firstMessage(entry)
    if (message !== undefined) fields[name] = message
  }
  return Object.keys(fields).length === 0 ? undefined : fields
}

/**
 * Reads a thrown value: an error body, an Eden `{ status, value }` wrapper, an `Error`, a string. A
 * carried body is read instead of the wrapper's `message`, which Eden fills with the body's JSON.
 * A failed `fetch` (bare, or carried by Eden as its body) gets the form's own sentence, never the
 * browser's.
 */
function read(thrown: unknown, depth = 0): SubmitErrors | undefined {
  if (thrown instanceof TypeError || thrown instanceof NetworkError) return { form: SUBMIT_FAILED }
  if (!isObject(thrown)) {
    const form = readable(thrown)
    return form === undefined ? undefined : { form }
  }
  const record = thrown as { fieldErrors?: unknown; message?: unknown }
  const carried = depth < 2 && hasBody(thrown)
  const body = carried ? read(thrown.value, depth + 1) : undefined
  if (body !== undefined) return body
  const fields = fieldsOf(record.fieldErrors)
  const status = statusSentence(thrown)
  // An `Error`'s own `detail` or `error` is not a server body, and a refusal's message is not a sentence.
  const own = thrown instanceof Error ? readable(record.message) : bodySentence(thrown)
  const form = carried && status !== undefined ? undefined : own
  if (fields !== undefined || form !== undefined) {
    return { ...(form !== undefined && { form }), ...(fields !== undefined && { fields }) }
  }
  return status === undefined ? undefined : { form: status }
}

/**
 * The part of TanStack's `formApi` placement reads: a name with no entry never had a field, and an
 * entry whose `instance` is null is a field that is not mounted now (another wizard step).
 */
type FieldsApi = {
  readonly fieldInfo: Readonly<Partial<Record<string, { readonly instance: unknown }>>>
}

/**
 * Places each field error against the form. A mounted field keeps its error. A field that exists but
 * is not mounted keeps it, and its message is also the form's. A name no field ever had is left out of
 * `fields`, since TanStack would hold the form on an error no field can clear; its message is the
 * form's. The first message no field shows replaces the save's general sentence.
 */
function place(errors: SubmitErrors, formApi: FieldsApi | undefined): SubmitErrors {
  if (formApi === undefined || errors.fields === undefined) return errors
  const fields: Record<string, string> = {}
  let unplaced: string | undefined
  for (const [name, message] of Object.entries(errors.fields)) {
    const info = formApi.fieldInfo[name]
    if (info !== undefined && info.instance !== null) {
      fields[name] = message
      continue
    }
    if (info !== undefined) fields[name] = message
    unplaced ??= message
  }
  const form = unplaced ?? errors.form
  return {
    ...(form !== undefined && { form }),
    ...(Object.keys(fields).length > 0 && { fields }),
  }
}

/**
 * Wraps a save as `validators.onSubmitAsync`. Pass a save that throws on failure: `(v) =>
 * api.runs.put(v).then(unwrap)`.
 *
 * @useWhen a submit saves to a server whose errors must land on the fields and the form
 * @neverWhen the schema alone validates the form
 * @instead useAppForm
 *
 * @example
 * const form = useForm({ defaultValues, validators: { onSubmitAsync: toSubmitErrors(save) } })
 */
export function toSubmitErrors<V>(save: (value: V) => Promise<unknown>): ToSubmitErrors<V> {
  return async ({ value, formApi }: { value: V; formApi?: FieldsApi }) => {
    try {
      await save(value)
      return undefined
    } catch (thrown) {
      return place(read(thrown) ?? { form: SUBMIT_FAILED }, formApi)
    }
  }
}
