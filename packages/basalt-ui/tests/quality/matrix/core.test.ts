import { describe, expect, test } from 'bun:test'
import { CORE, CORE_CAP, MATRIX_LANGUAGES, cellId, isLanguage, keepsCell } from './core'
import type { CellFilter } from './core'
import { EXPRESSION_INDEX, appOf, routePaths, scenarioPaths } from './routes'

describe('the core cells', () => {
  test('fit one job', () => {
    expect(CORE.length).toBeLessThanOrEqual(CORE_CAP)
  })

  test('each is listed once and says what it guards', () => {
    const ids = CORE.map((c) => cellId(c.kind, c.route, c.view))
    expect(new Set(ids).size).toBe(ids.length)
    expect(CORE.filter((c) => c.guards.trim() === '')).toEqual([])
  })

  test('each names a page its kind of cell opens: a typo would drop the guard without a word', () => {
    const quality = new Set([...routePaths(), EXPRESSION_INDEX])
    const hover = new Set([...quality, ...scenarioPaths()])
    const unknown = CORE.filter((c) => !(c.kind === 'hover' ? hover : quality).has(c.route))
    expect(unknown).toEqual([])
    // Only the playground has the language switch.
    expect(CORE.filter((c) => isLanguage(c.kind) && appOf(c.route) !== 'playground')).toEqual([])
  })

  test('every shipped language has a core cell', () => {
    expect(MATRIX_LANGUAGES.filter((l) => !CORE.some((c) => c.kind === l))).toEqual([])
  })
})

describe('keepsCell', () => {
  const sampled: CellFilter = { run: 'sampled', routes: null, core: false }

  test('a sampled run with no routes is the core', () => {
    expect(keepsCell(sampled, 'quality', '/table', 'desktop')).toBe(true)
    expect(keepsCell(sampled, 'quality', '/cards', 'desktop')).toBe(false)
    expect(keepsCell(sampled, 'hover', '/settings', 'desktop')).toBe(false)
  })

  test('named routes run all their cells, and the core only when asked for', () => {
    const named: CellFilter = { ...sampled, routes: new Set(['/cards']) }
    expect(keepsCell(named, 'quality', '/cards', 'desktop')).toBe(true)
    expect(keepsCell(named, 'hover', '/cards', 'phone')).toBe(true)
    expect(keepsCell(named, 'quality', '/table', 'desktop')).toBe(false)
    expect(keepsCell(named, 'de', '/cards', 'phone')).toBe(false)
    expect(keepsCell({ ...named, core: true }, 'quality', '/table', 'desktop')).toBe(true)
  })

  test('a whole or full run keeps every cell of the routes named, or of all', () => {
    for (const run of ['whole', 'full'] as const) {
      expect(keepsCell({ ...sampled, run }, 'hover', '/table', 'phone')).toBe(true)
      const named: CellFilter = { run, routes: new Set(['/cards']), core: true }
      expect(keepsCell(named, 'quality', '/table', 'desktop')).toBe(false)
    }
  })
})
