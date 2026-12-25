/** The golden tests' door to the controls API, typed by the barrel itself. */
import { defineControls, field } from '../../../src/router'

export const api = { defineControls, field }

export type ControlsStore = Pick<
  ReturnType<typeof defineControls>,
  'id' | 'validateSearch' | 'middlewares'
> & { field: object }

/** One field handle by name; throws a readable error when the store lacks it. */
export function handle<S extends { id: string; field: object }, K extends keyof S['field']>(
  store: S,
  name: K,
): S['field'][K] {
  const h = (store.field as S['field'])[name]
  if (!h) throw new Error(`store ${store.id} has no field ${String(name)}`)
  return h
}

/** The validated value of one key, or undefined when validation produced no value. */
export function validated(
  store: Pick<ReturnType<typeof defineControls>, 'validateSearch'>,
  raw: unknown,
  name: string,
): unknown {
  const result = store.validateSearch['~standard'].validate(raw as never)
  if (result instanceof Promise || result.issues) return undefined
  return (result.value as Record<string, unknown>)[name]
}
