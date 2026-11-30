/**
 * The budget module against temp directories.
 *
 * Run: bun test packages/basalt-ui/src/cli/budget
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  BUDGET_PATH,
  countedFigure,
  migrateBudget,
  parseBudget,
  readBudget,
  seedBudget,
  serializeBudget,
  writeBudget,
} from './index'

const scratch: string[] = []
afterEach(() => {
  for (const dir of scratch.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function tmp(): string {
  const dir = mkdtempSync(join(tmpdir(), 'budget-'))
  scratch.push(dir)
  return dir
}

const onDisk = (dir: string): string => readFileSync(join(dir, BUDGET_PATH), 'utf8')

function readText(text: string) {
  const dir = tmp()
  mkdirSync(join(dir, '.basalt'))
  writeFileSync(join(dir, BUDGET_PATH), text)
  return readBudget(dir)
}

describe('seedBudget', () => {
  it('holds the eject ceiling and nothing an agent raises itself, and readBudget accepts it', () => {
    const seed = seedBudget('bridge')
    expect(seed).toEqual({ ejects: 3, adopted: 0, profileFloor: 'bridge', raises: [] })
    const dir = tmp()
    writeBudget(dir, seed)
    expect(readBudget(dir)).toEqual({ budget: seed, format: 2 })
  })

  it('round-trips through the canonical bytes', () => {
    const seed = seedBudget('tokens')
    expect(parseBudget(serializeBudget(seed))).toEqual({ budget: seed, format: 2 })
    expect(serializeBudget(seed).startsWith('{\n  "format": 2,')).toBe(true)
    expect(serializeBudget(seed).endsWith('}\n')).toBe(true)
  })
})

describe('readBudget', () => {
  const seed = seedBudget('app')

  it('rejects a missing ejects field', () => {
    const { ejects: _omitted, ...rest } = seed
    expect(readText(JSON.stringify(rest))).toEqual({
      error: expect.stringContaining('missing `ejects`'),
    })
  })

  it('rejects a string, negative, unknown-profile or non-array field', () => {
    for (const bad of [
      { ejects: '3' },
      { adopted: -1 },
      { profileFloor: 'elsewhere' },
      { raises: {} },
      { raises: ['x'] },
    ]) {
      expect(readText(JSON.stringify({ ...seed, ...bad }))).toHaveProperty('error')
    }
  })

  it('rejects invalid JSON, a non-object and a missing file', () => {
    expect(readText('{')).toHaveProperty('error')
    expect(readText('[]')).toHaveProperty('error')
    expect(readBudget(tmp())).toEqual({ error: expect.stringContaining('not found') })
  })
})

describe('countedFigure', () => {
  it('agrees in number', () => {
    expect(countedFigure('ejects', 1)).toBe('1 eject is')
    expect(countedFigure('ejects', 4)).toBe('4 ejects are')
    expect(countedFigure('adopted', 1)).toBe('1 adopted is')
  })
})

describe('the budget format', () => {
  const ejectRow = { field: 'ejects', from: 3, to: 5, consumer: 'x' }
  const old = {
    format: 1,
    ejects: 5,
    adopted: 1,
    waivers: 60,
    escapes: 40,
    cells: 14,
    profileFloor: 'app',
    raises: [ejectRow, { field: 'escapes', from: 3, to: 40, consumer: 'y' }],
    futureKey: { a: 1 },
  }

  it('drops the keys and raise rows format 2 retired, keeps unknown keys and writes format 2', () => {
    const dir = tmp()
    mkdirSync(join(dir, '.basalt'))
    writeFileSync(join(dir, BUDGET_PATH), JSON.stringify(old))
    expect(migrateBudget(dir)).toBe(true)
    expect(JSON.parse(onDisk(dir))).toEqual({
      format: 2,
      ejects: 5,
      adopted: 1,
      profileFloor: 'app',
      raises: [ejectRow],
      futureKey: { a: 1 },
    })
    expect(migrateBudget(dir)).toBe(false)
  })

  it('refuses a format newer than this version reads', () => {
    expect(readText(JSON.stringify({ ...seedBudget('app'), format: 3 }))).toEqual({
      error: expect.stringContaining('upgrade basalt-ui'),
    })
  })
})
