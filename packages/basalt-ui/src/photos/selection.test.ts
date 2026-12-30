import { describe, expect, test } from 'bun:test'
import { pick } from './selection'
import type { PhotoSelection } from './selection'

const order = ['a', 'b', 'c', 'd', 'e']
const of = (ids: string[], anchor: string | null): PhotoSelection => ({ ids: new Set(ids), anchor })
const plain = { range: false, toggle: false }
const toggle = { range: false, toggle: true }
const range = { range: true, toggle: false }
const both = { range: true, toggle: true }

describe('pick', () => {
  test('plain selects the photo alone and anchors it', () => {
    expect(pick(of(['a', 'b'], 'a'), order, 'c', plain)).toEqual(of(['c'], 'c'))
  })

  test('toggle adds or removes, and moves the anchor', () => {
    expect(pick(of(['a'], 'a'), order, 'c', toggle)).toEqual(of(['a', 'c'], 'c'))
    expect(pick(of(['a', 'c'], 'a'), order, 'c', toggle)).toEqual(of(['a'], 'c'))
  })

  test('range runs from the anchor, either way, and keeps it', () => {
    expect(pick(of(['e'], 'b'), order, 'd', range)).toEqual(of(['b', 'c', 'd'], 'b'))
    expect(pick(of([], 'd'), order, 'b', range)).toEqual(of(['b', 'c', 'd'], 'd'))
  })

  test('range with toggle adds to the selection', () => {
    expect(pick(of(['a'], 'c'), order, 'd', both)).toEqual(of(['a', 'c', 'd'], 'c'))
  })

  test('a range with no anchor in the order is a plain click', () => {
    for (const anchor of [null, 'gone']) {
      expect(pick(of(['a'], anchor), order, 'd', range)).toEqual(of(['d'], 'd'))
      expect(pick(of(['a'], anchor), order, 'd', both)).toEqual(of(['d'], 'd'))
    }
  })

  test('does not change the selection it was given', () => {
    const before = of(['a'], 'a')
    pick(before, order, 'b', toggle)
    expect(before).toEqual(of(['a'], 'a'))
  })
})
