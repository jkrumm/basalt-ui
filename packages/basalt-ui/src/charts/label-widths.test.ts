import { describe, expect, test } from 'bun:test'
import { measure } from './label-widths'

describe('measure', () => {
  test('a full-width glyph the table lacks counts one em', () => {
    for (const ch of ['月', '日', 'の', 'カ', '한', '。', '（']) {
      expect(measure(ch, 11, 400)).toBe(11)
    }
  })

  test('a CJK date is as wide as its figures and its two em glyphs', () => {
    expect(measure('11月8日', 11, 400)).toBeCloseTo(measure('118', 11, 400) + 22, 6)
  })
})
