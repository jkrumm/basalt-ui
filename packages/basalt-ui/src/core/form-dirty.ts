/**
 * `isPristine` — structural compare of a form's values against its default values. Internal.
 *
 * Fields that were never mounted still count: a key present in both sides with the same value is
 * pristine, which a per-field dirty flag cannot say.
 */

type FormLike = {
  state: { values: unknown; isDirty?: boolean }
  options: { defaultValues?: unknown }
}

/** The one part of TanStack's form api read here: `FormLike` does not name it, a fake form has none. */
type WithFields = {
  fieldInfo?: Record<string, { instance?: { form?: Pick<FormLike, 'options'> } | null } | undefined>
}

const liveForms = new WeakMap<object, Pick<FormLike, 'options'>>()

/**
 * The defaults `form` has now. react-form hands out a copy of its form whose `options` stay the first
 * ones, so after a push or a save they are outdated; a mounted field holds the form itself. That form is
 * kept once seen, because a field that unmounts lets go of it.
 */
export function liveDefaults(form: Pick<FormLike, 'options'>): unknown {
  for (const field of Object.values((form as WithFields).fieldInfo ?? {})) {
    const live = field?.instance?.form
    if (live === undefined || live === form) continue
    liveForms.set(form, live)
    break
  }
  return (liveForms.get(form) ?? form).options.defaultValues
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== 'object' || v === null) return false
  const proto = Object.getPrototypeOf(v) as unknown
  return proto === Object.prototype || proto === null
}

function equal(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && Object.is(a.getTime(), b.getTime())
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    return a.every((item, i) => equal(item, b[i]))
  }
  if (!isPlainObject(a) || !isPlainObject(b)) return false
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const key of keys) {
    if (!equal(a[key], b[key])) return false
  }
  return true
}

export function isPristine(form: FormLike): boolean {
  return equal(form.state.values, liveDefaults(form) ?? {})
}

/**
 * The one dirty test a guard asks before a form is dropped: TanStack's own flag first (a
 * form with no field mounted yet has only its first defaults to compare), then the structural compare,
 * so a value typed back to its default is not an unsaved edit.
 */
export function isUnsaved(form: FormLike): boolean {
  return form.state.isDirty !== false && !isPristine(form)
}
