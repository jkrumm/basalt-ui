/**
 * What basalt's `Form` shares with the parts inside it: the server's `errors` by name, and the typed
 * values a `onFormSubmit` reads. UI SDK has no form of its own, and `FormData` only knows strings.
 */
import { useFieldControl } from '@ui-sdk/react/field'
import { createContext, use, useLayoutEffect, useRef } from 'react'

/** One message, or several. */
export type FormError = string | readonly string[]

export type FormContextValue = {
  errors: Readonly<Record<string, FormError>>
  /** The `errors` the app last passed, by identity: a new one means a new answer of the server. */
  answer: unknown
  /** Adds a reader of one control's value; returns the removal. */
  register: (read: () => readonly [name: string, value: unknown] | null) => () => void
  /** Drops the server's message for `name`: its value was edited. */
  changed: (name: string) => void
}

export const FormContext = createContext<FormContextValue | null>(null)

/** Set by a disabled `Fieldset`: the controls inside are disabled and submit nothing. */
export const FieldSetDisabledContext = createContext(false)

/** What a `Field` shows on each item of a group: the group is its control, the item takes focus. */
export const FieldMemberContext = createContext<{
  invalid: boolean
  describedBy: string
  labelId: string
} | null>(null)

/** The field's invalid state and description for one item of a group, after its own description. */
export function useFieldMember(describedBy?: string): Record<string, string> {
  const field = use(FieldMemberContext)
  if (field === null) return describedBy === undefined ? {} : { 'aria-describedby': describedBy }
  const ids = [describedBy, field.describedBy].filter(Boolean).join(' ')
  return {
    ...(ids !== '' && { 'aria-describedby': ids }),
    ...(field.invalid && { 'aria-invalid': 'true', 'data-invalid': '' }),
  }
}

/** The message of `name` in the surrounding form's errors. */
export function useFormError(name: string | undefined): FormError | undefined {
  const form = use(FormContext)
  if (form === null || name === undefined || !Object.hasOwn(form.errors, name)) return undefined
  return form.errors[name]
}

/**
 * Submits `value` under `name` with the surrounding `Form`, in the type the control holds (a
 * boolean, a number, a list). A disabled or unnamed control submits nothing.
 */
export function useFormValue(name: string | undefined, value: unknown, disabled: boolean): void {
  const form = use(FormContext)
  const latest = useRef<readonly [string, unknown] | null>(null)
  latest.current = name === undefined || name === '' || disabled ? null : [name, value]
  const register = form?.register
  useLayoutEffect(() => register?.(() => latest.current), [register])
  // Many controls send the form no native event (a switch, a checkbox, tags), so a new value drops
  // the server's message. Not a value that arrives together with a new message.
  const changed = form?.changed
  const answer = form?.answer
  const before = useRef({ value, answer })
  useLayoutEffect(() => {
    const last = before.current
    before.current = { value, answer }
    if (last.answer !== answer || sameValue(last.value, value)) return
    if (name !== undefined) changed?.(name)
  }, [name, value, answer, changed])
}

function sameValue(a: unknown, b: unknown): boolean {
  if (!Array.isArray(a) || !Array.isArray(b)) return Object.is(a, b)
  return a.length === b.length && a.every((item, index) => Object.is(item, b[index]))
}

/** A control's `name` and `disabled`, where the surrounding `Field`'s win over its own. */
export function useFieldRoot(own: { name?: string | undefined; disabled?: boolean | undefined }): {
  name: string | undefined
  disabled: boolean
} {
  const field = useFieldControl()
  const inDisabledSet = use(FieldSetDisabledContext)
  return {
    name: field?.name ?? own.name,
    disabled: inDisabledSet || field?.disabled === true || own.disabled === true,
  }
}
