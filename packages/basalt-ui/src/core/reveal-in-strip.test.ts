import { afterEach, describe, expect, test } from 'bun:test'
import { revealShift } from './reveal-in-strip'

/** A 200 px list over 600 px of content, and an element at `at` px from its left edge. */
function shift(at: number, width: number, scrolled = 0, padding = ''): number {
  const list = document.createElement('div')
  const element = document.createElement('div')
  list.style.padding = padding
  list.append(element)
  document.body.append(list)
  Object.defineProperties(list, {
    clientWidth: { value: 200 },
    scrollWidth: { value: 600 },
    scrollLeft: { value: scrolled },
  })
  list.getBoundingClientRect = () => ({ left: 0, right: 200, width: 200 }) as DOMRect
  element.getBoundingClientRect = () => ({ left: at, right: at + width, width }) as DOMRect
  return revealShift(list, element)
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('revealShift', () => {
  test('moves a cut element in by its nearer edge, clear of the padding', () => {
    expect(shift(50, 60)).toBe(0)
    expect(shift(180, 60)).toBe(40)
    expect(shift(-30, 60, 100)).toBe(-30)
    expect(shift(180, 60, 0, '0 20px')).toBe(60)
  })

  test('stops at the end of the list', () => {
    expect(shift(180, 60, 390)).toBe(10)
  })

  test('leaves an element wider than the window that is in it', () => {
    expect(shift(100, 260)).toBe(0)
    expect(shift(-100, 260, 200)).toBe(0)
  })

  test('brings in a wider element that is wholly out of sight', () => {
    expect(shift(250, 260)).toBe(250)
    expect(shift(-300, 260, 400)).toBe(-240)
  })
})
