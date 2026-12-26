/** The JSONC reader: comments and trailing commas go, string contents stay as written. */
import { describe, expect, it } from 'bun:test'

import { parseJsonc, stripJsonc } from './source-text'

describe('stripJsonc', () => {
  it('keeps a string holding ",]" unchanged in a commented config', () => {
    const text = '{\n  // lint scope\n  "ignore": ["a,]", "b,}"], /* keep */\n  "k": 1,\n}\n'
    expect(JSON.parse(stripJsonc(text))).toEqual({ ignore: ['a,]', 'b,}'], k: 1 })
  })

  it('keeps an escaped quote and a comma before a closer inside a string', () => {
    const text = '{ // c\n  "pattern": "say \\",]" }\n'
    expect(JSON.parse(stripJsonc(text))).toEqual({ pattern: 'say ",]' })
  })

  it('still drops trailing commas outside strings, also past a comment', () => {
    const text = '{\n  // c\n  "list": [1, 2, // last\n  ],\n  "obj": { "a": 1, },\n}\n'
    expect(JSON.parse(stripJsonc(text))).toEqual({ list: [1, 2], obj: { a: 1 } })
  })
})

describe('parseJsonc', () => {
  it('reads a commented JSONC document with a string holding ",]"', () => {
    const text = '{\n  // c\n  "value": ",]",\n}\n'
    expect(parseJsonc(text)).toEqual({ value: ',]' })
  })
})
