import { describe, expect, it } from 'bun:test'

import { mergeOverrides } from './merge-overrides'

const over = (glob: string, rules: Record<string, unknown>) => ({ files: [glob], rules })
const filesOf = (list: { files: string[] }[]) => list.map((o) => o.files)

describe('mergeOverrides', () => {
  it('lists every folder of one body under one block, each once', () => {
    const merged = mergeOverrides([
      over('a/**', { x: 'error' }),
      over('b/**', { x: 'error' }),
      over('a/**', { x: 'error' }),
    ])
    expect(merged).toEqual([{ files: ['a/**', 'b/**'], rules: { x: 'error' } }])
  })

  it('moves a block up past one on other files, and past one that disagrees on nothing', () => {
    const merged = mergeOverrides([
      over('a/**', { x: 'error' }),
      over('c/**', { x: 'off' }),
      over('b/**', { x: 'error' }),
      over('**/routes/**', { y: 'off' }),
      over('d/**', { x: 'error' }),
    ])
    expect(filesOf(merged)).toEqual([['a/**', 'b/**', 'd/**'], ['c/**'], ['**/routes/**']])
  })

  it.each([
    ['nested in it', 'b/**'],
    ['holding it', '**'],
    ['at any depth', '**/*.test.*'],
    ['by a bare name', 'a.ts'],
  ])('keeps a block after one %s that sets a rule differently', (_, glob) => {
    const merged = mergeOverrides([
      over('a/**', { x: 'error' }),
      over(glob, { x: 'off' }),
      over('b/sub/**', { x: 'error' }),
    ])
    expect(filesOf(merged)).toEqual([['a/**'], [glob], ['b/sub/**']])
  })

  it('does not merge bodies that differ in anything but their files', () => {
    const merged = mergeOverrides([
      { files: ['a/**'], rules: { x: ['error', { allow: ['a'] }] } },
      { files: ['b/**'], rules: { x: ['error', { allow: ['b'] }] } },
      { files: ['c/**'], customSyntax: 'postcss-html' },
    ])
    expect(merged).toHaveLength(3)
  })
})
