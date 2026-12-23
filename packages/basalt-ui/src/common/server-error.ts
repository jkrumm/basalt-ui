/**
 * The sentence of a server's error body, shared by `unwrap`, `toSubmitErrors` and `toErrorMessage`.
 * Pure. Eden Treaty's error holds the body in `value` and sets `message` to its JSON, which no
 * reader is ever shown.
 */

export const isObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null

/** A non-empty string a person can read: serialized JSON is not one. */
export const readable = (value: unknown): string | undefined =>
  typeof value === 'string' && value !== '' && !/^\s*(\{|\[\s*\{)/.test(value) ? value : undefined

/** The first sentence of a message: a string, a `{ message }`, or a validator's list of either. */
export function firstMessage(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    for (const entry of value) {
      const found = firstMessage(entry)
      if (found !== undefined) return found
    }
    return undefined
  }
  return readable(isObject(value) ? (value as { message?: unknown }).message : value)
}

/** An error body's sentence: `detail`, else `message`, else a string `error`, else a string body. */
export function bodySentence(body: unknown): string | undefined {
  if (!isObject(body)) return readable(body)
  const { detail, message, error } = body as Record<string, unknown>
  return readable(detail) ?? firstMessage(message) ?? readable(error)
}

/** Whether a thrown value carries a server's body: an object `value`, or a string one beside a status. */
export function hasBody(thrown: unknown): thrown is { value: unknown } {
  if (!isObject(thrown)) return false
  const { value } = thrown as { value?: unknown }
  return isObject(value) || (typeof value === 'string' && statusSentence(thrown) !== undefined)
}

/** The sentence of a refusal whose body says nothing readable. */
export function statusSentence(thrown: unknown): string | undefined {
  const status = isObject(thrown) ? (thrown as { status?: unknown }).status : undefined
  return typeof status === 'number' ? `Request failed with status ${status}` : undefined
}
