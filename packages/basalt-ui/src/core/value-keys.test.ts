import { describe, expect, test } from 'bun:test'
import { createValueKeys } from './value-keys'

describe('value keys', () => {
  test('a string is its own key, also when the registry never saw it', () => {
    const keys = createValueKeys()
    expect(keys.key('a')).toBe('a')
    expect(keys.value('typed')).toBe('typed')
  })

  test('a value that is no string comes back as itself', () => {
    const keys = createValueKeys()
    const first = { id: 1 }
    const second = { id: 1 }
    for (const value of [1, 0, true, first, second, null]) {
      expect(keys.value(keys.key(value))).toBe(value)
    }
    expect(keys.key(1)).not.toBe(keys.key('1'))
    expect(keys.key(first)).not.toBe(keys.key(second))
    expect(keys.key(first)).toBe(keys.key(first))
  })
})
