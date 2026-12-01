/**
 * The scenario registry and the `shot-state` search contract `basalt-ui shot` depends on.
 */
import { describe, expect, it } from 'bun:test'
import { SCENARIO_NAMES, findScenario } from './registry'
import { SCENARIO_INFO } from './scenario-info'
import { isShotState, validateShotSearch } from './shot-state'

describe('validateShotSearch', () => {
  it.each(['empty', 'loading', 'error'])('keeps %s', (state) => {
    expect(validateShotSearch({ 'shot-state': state })).toEqual({ 'shot-state': state })
  })

  it('drops an unknown, mistyped or absent value', () => {
    expect(validateShotSearch({ 'shot-state': 'rest' })).toEqual({})
    expect(validateShotSearch({ 'shot-state': ['empty'] })).toEqual({})
    expect(validateShotSearch({})).toEqual({})
  })

  it('keeps a fixture name beside the shot state, and drops an empty or mistyped one', () => {
    expect(validateShotSearch({ fixture: 'zero', 'shot-state': 'empty' })).toEqual({
      fixture: 'zero',
      'shot-state': 'empty',
    })
    expect(validateShotSearch({ fixture: '' })).toEqual({})
    expect(validateShotSearch({ fixture: 3 })).toEqual({})
  })

  it('isShotState rejects inherited Object members', () => {
    expect(isShotState('constructor')).toBe(false)
  })
})

describe('SCENARIO_INFO', () => {
  it('describes every registered scenario, and nothing else', () => {
    expect(SCENARIO_INFO.map((s): string => s.id).toSorted()).toEqual(SCENARIO_NAMES.toSorted())
    expect(SCENARIO_INFO.every((s) => s.title.id !== '' && s.blurb.id !== '')).toBe(true)
  })
})

describe('findScenario', () => {
  it('finds every registered name', () => {
    for (const name of SCENARIO_NAMES) expect(findScenario(name)).toBeDefined()
  })

  it('registers mdx', () => {
    expect(SCENARIO_NAMES).toContain('mdx')
  })

  it.each(['constructor', 'toString', '__proto__', 'hasOwnProperty', 'nope'])(
    'treats %s as unknown',
    (name) => {
      expect(findScenario(name)).toBeUndefined()
    },
  )
})
