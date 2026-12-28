import { describe, expect, test } from 'bun:test'
import { itemKey } from './item-key'

describe('itemKey', () => {
  test('an object is known by its value, however deep, else by its JSON', () => {
    expect(itemKey({ value: 'ber', label: 'Berlin' })).toBe('ber')
    expect(itemKey({ value: { value: 'ber' } })).toBe('ber')
    expect(itemKey({ value: { code: 'de' } })).toBe('{"code":"de"}')
    expect(itemKey({ id: 2, label: 'Kiel' })).toBe('{"id":2,"label":"Kiel"}')
    expect(itemKey(null)).toBe('')
  })

  test('an empty value names nothing, so the items stay apart', () => {
    expect(itemKey({ value: undefined, label: 'Kiel' })).not.toBe(
      itemKey({ value: undefined, label: 'Lübeck' }),
    )
  })

  test('a value that points back to itself keeps one key', () => {
    const node: { parent?: object } = {}
    node.parent = node
    expect(itemKey(node)).toBe(itemKey(node))
  })
})
