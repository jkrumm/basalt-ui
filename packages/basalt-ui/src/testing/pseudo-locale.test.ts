import { describe, expect, test } from 'bun:test'
import { createFormat } from '../core/format'
import { en } from '../core/messages'
import { pseudoBasaltMessages, pseudoMessages } from './pseudo-locale'

const join = (message: unknown): string => (message as string[]).join('')

describe('pseudoMessages', () => {
  test('accents, brackets and lengthens to 1.4 times, or to the longer catalogue', () => {
    const out = pseudoMessages(
      { a: 'Remove the room', b: 'Vote' },
      { b: 'Eine sehr lange Abstimmung' },
    )
    expect(out.a).toStartWith('[Ŕéɱóṽé ţĥé ŕóóɱ')
    expect(out.a).toEndWith(']')
    expect(out.a.length).toBeGreaterThanOrEqual(Math.ceil('Remove the room'.length * 1.4))
    expect(out.b.length).toBeGreaterThanOrEqual('Eine sehr lange Abstimmung'.length)
    const words = out.b.slice(1, -1).split(' ')
    expect(Math.max(...words.map((word) => word.length))).toBeLessThanOrEqual(10)
  })

  test('keeps placeholders, rich-text tags and the plural offset', () => {
    const out = pseudoMessages({
      a: ['Remove <0>', ['name'], '</0>'],
      b: [['n', 'plural', { offset: 1, one: ['#', ' vote'], other: ['#', ' votes'] }]],
    })
    expect(out.a.slice(0, 4)).toEqual(['[', 'Ŕéɱóṽé <0>', ['name'], '</0>'])
    expect(out.b[1] as unknown).toEqual([
      'n',
      'plural',
      { offset: 1, one: ['#', ' ṽóţé'], other: ['#', ' ṽóţéš'] },
    ])
    expect(join(out.a)).toEndWith(']')
  })

  test('leaves an empty message empty', () => {
    expect(pseudoMessages({ a: '' }).a).toBe('')
  })
})

describe('pseudoBasaltMessages', () => {
  test('holds every key of the English catalogue, each of the same kind', () => {
    const out = pseudoBasaltMessages()
    expect(Object.keys(out)).toEqual(Object.keys(en))
    for (const [key, message] of Object.entries(en)) {
      expect(typeof out[key as keyof typeof out], key).toBe(typeof message)
    }
  })

  test('a function message keeps the value it was given', () => {
    const text = pseudoBasaltMessages()['common.remove'](createFormat({ locale: 'en' }), 'Mara')
    expect(text).toStartWith('[Ŕéɱóṽé Mara')
    expect(text).toEndWith(']')
  })
})
