import { describe, expect, test } from 'bun:test'

import { checkPlatforms, platformProblems, readMap } from './scripts/gen-platforms'
import type { Part } from './scripts/gen-platforms'

const map = readMap()
const [first, ...rest] = map.parts as [Part, ...Part[]]
const withFirst = (part: Part) => ({ ...map, parts: [part, ...rest] })

describe('platforms.json', () => {
  test('covers each component of src/ui and each chart kind, and docs/platforms.md follows it', () => {
    expect(checkPlatforms()).toEqual([])
  })

  test('a component with no entry fails', () => {
    expect(platformProblems({ ...map, parts: rest })).toEqual([`${first.name}: no entry`])
  })

  test('an entry with no component fails', () => {
    const extra = { ...first, name: 'no-such-part' }
    expect(platformProblems({ ...map, parts: [...map.parts, extra] })).toEqual([
      'no-such-part: no component',
    ])
  })

  test.each([
    ['target', { targets: { ...first.targets, swift: 'soon' } }],
    ['state', { states: ['sleeping'] }],
    ['gesture', { touch: { px: 44, gesture: 'wave' } }],
  ])('an unknown %s fails', (_, change) => {
    expect(platformProblems(withFirst({ ...first, ...change }))).not.toEqual([])
  })
})
