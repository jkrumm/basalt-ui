import { CREATE_ROW } from './options'

/** The identity of the create row, which no value's own string can name. UI SDK keeps `\0` for its own rows. */
const CREATE_KEY = '\u0001basalt-create'

/** A value that points back to itself has no JSON and is known by reference. */
const circular = new WeakMap<object, string>()
let made = 0

function json(value: object): string {
  try {
    return JSON.stringify(value)
  } catch {
    let key = circular.get(value)
    if (key === undefined) {
      made += 1
      key = `\u0001object-${made}`
      circular.set(value, key)
    }
    return key
  }
}

/**
 * The one string a list value is identified and submitted by, as Base UI submitted it: a string or
 * number itself, an object by its `value`, and any other object as JSON.
 */
export function itemKey(value: unknown): string {
  if (value === CREATE_ROW) return CREATE_KEY
  if (value === null || value === undefined) return ''
  if (typeof value !== 'object') return String(value)
  if ('value' in value && value.value !== undefined) return itemKey(value.value)
  return json(value)
}
