import { describe, expect, test } from 'bun:test'

import { createFormat } from './format'

test('list joins in the locale', () => {
  expect(createFormat().list(['a', 'b', 'c'])).toBe('a, b, and c')
  expect(createFormat({ locale: 'de' }).list(['a', 'b'], { type: 'disjunction' })).toBe('a oder b')
})

describe('digits and signed', () => {
  const en = createFormat()
  const de = createFormat({ locale: 'de' })

  test('digits prints exactly that many, in the locale', () => {
    expect(en.number(1234.5, { digits: 2 })).toBe('1,234.50')
    expect(de.number(1234.5, { digits: 2 })).toBe('1.234,50')
    expect(en.number(3.04, { digits: 0 })).toBe('3')
    expect(en.percent(0.1234, { digits: 1 })).toBe('12.3%')
    expect(en.money(5, 'USD', { digits: 0 })).toBe('$5')
  })

  test('signed writes both signs, a true minus and none on zero', () => {
    expect(en.number(3.2, { signed: true, digits: 1 })).toBe('+3.2')
    expect(en.number(-3.2, { signed: true, digits: 1 })).toBe('\u22123.2')
    expect(en.number(-0.01, { signed: true, digits: 1 })).toBe('0.0')
    expect(en.percent(-0.5, { signed: true })).toBe('\u221250%')
  })

  test('without signed a negative keeps the hyphen Intl writes', () => {
    expect(en.number(-2)).toBe('-2')
  })

  test('a non-finite value stays the dash', () => {
    expect(en.number(Number.NaN, { digits: 2, signed: true })).toBe('—')
  })
})
