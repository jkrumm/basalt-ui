import { describe, expect, test } from 'bun:test'

import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { BUILD_GATE_MIB } from './build-gate'
import { SWEEPS_FIRST, failedFirst, orderGroups, parseFailedFiles, underPaths } from './unit-order'

const groups = [
  ['a.test.ts'],
  ['b.test.ts', 'c.test.ts'],
  ['d.test.ts'],
  ['e.test.ts', 'f.test.ts'],
]

describe('failedFirst', () => {
  test('no failure keeps the order', () => {
    expect(failedFirst(groups, new Set())).toEqual(groups)
  })

  test('the groups holding a failed file lead, each part keeps its order', () => {
    expect(failedFirst(groups, new Set(['f.test.ts', 'c.test.ts']))).toEqual([
      ['b.test.ts', 'c.test.ts'],
      ['e.test.ts', 'f.test.ts'],
      ['a.test.ts'],
      ['d.test.ts'],
    ])
  })

  test('a failed file that no longer exists moves nothing', () => {
    expect(failedFirst(groups, new Set(['gone.test.ts']))).toEqual(groups)
  })

  test('every group still runs once', () => {
    const order = failedFirst(groups, new Set(['d.test.ts']))
    expect(order.flat().toSorted()).toEqual(groups.flat().toSorted())
  })
})

describe('orderGroups', () => {
  test('the sweeps process leads; a failed group moves ahead of it; no sweeps adds no process', () => {
    expect(orderGroups(['s.test.ts'], groups, new Set())).toEqual([['s.test.ts'], ...groups])
    expect(orderGroups(['s.test.ts'], groups, new Set(['d.test.ts']))).toEqual([
      ['d.test.ts'],
      ['s.test.ts'],
      ...groups.filter((group) => !group.includes('d.test.ts')),
    ])
    expect(orderGroups([], groups, new Set())).toEqual(groups)
  })
})

describe('SWEEPS_FIRST', () => {
  test('names files the unit suite runs: each exists and none is the build gate’s', () => {
    for (const file of SWEEPS_FIRST) {
      expect(existsSync(join(import.meta.dir, '..', file)), file).toBe(true)
      expect(file in BUILD_GATE_MIB, file).toBe(false)
    }
  })
})

describe('parseFailedFiles', () => {
  test('reads a list of files', () => {
    expect(parseFailedFiles('["a.test.ts","b.test.ts"]')).toEqual(
      new Set(['a.test.ts', 'b.test.ts']),
    )
  })

  test('anything else is no memory', () => {
    expect(parseFailedFiles('')).toEqual(new Set())
    expect(parseFailedFiles('{"a":1}')).toEqual(new Set())
    expect(parseFailedFiles('[1,"a.test.ts",null]')).toEqual(new Set(['a.test.ts']))
  })
})

describe('underPaths', () => {
  const files = ['apps/a.test.ts', 'packages/ui/b.test.ts', 'packages/ui-kit/c.test.ts']

  test('no path is every file', () => {
    expect(underPaths(files, [])).toEqual(files)
  })

  test('a folder takes the files under it, not its namesakes; a file takes itself', () => {
    expect(underPaths(files, ['./packages/ui/'])).toEqual(['packages/ui/b.test.ts'])
    expect(underPaths(files, ['apps/a.test.ts'])).toEqual(['apps/a.test.ts'])
  })

  test('a path with no test file throws', () => {
    expect(() => underPaths(files, ['packages/gone'])).toThrow('no unit test file under')
  })
})
