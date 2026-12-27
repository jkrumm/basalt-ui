import { useState } from 'react'

/** A part's value as the string UI SDK keys it by, and back. */
export type ValueKeys = {
  key: (value: unknown) => string
  value: (key: string) => unknown
}

/**
 * UI SDK knows a tab and an accordion item by a string. A string is its own key; a number or a
 * boolean has one that says its type; anything else is numbered in the order it is first rendered,
 * which is the same on the server and while hydrating.
 */
export function createValueKeys(): ValueKeys {
  const values = new Map<string, unknown>()
  const numbered = new Map<unknown, string>()
  const keyOf = (value: unknown): string => {
    if (typeof value === 'string') return value
    if (typeof value === 'number' || typeof value === 'boolean') {
      return `~${typeof value}-${String(value)}`
    }
    let key = numbered.get(value)
    if (key === undefined) {
      key = `~value-${numbered.size}`
      numbered.set(value, key)
    }
    return key
  }
  return {
    key(value) {
      const key = keyOf(value)
      values.set(key, value)
      return key
    },
    value: (key) => (values.has(key) ? values.get(key) : key),
  }
}

/** One registry for the life of a root. */
export function useValueKeys(): ValueKeys {
  const [keys] = useState(createValueKeys)
  return keys
}
