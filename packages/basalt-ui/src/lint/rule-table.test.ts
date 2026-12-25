/**
 * The table's own gate: a form with no fix or fixture or a duplicate id fails here, and
 * every derived list (ids, preset input) comes from one table.
 */
import { describe, expect, it } from 'bun:test'

import type { ClassForm, RuleEntry, RuleTable } from './rule-table'
import {
  defineRules,
  formCount,
  mergeTables,
  presetInput,
  RuleTableError,
  ruleIds,
} from './rule-table'

const form = (id: string, extra: Partial<ClassForm> = {}): ClassForm => ({
  id,
  pattern: /^dark:/,
  fix: 'Tokens switch per scheme; add the token',
  next: 'A reasoned waiver',
  fixture: `synthetic/${id}.tsx`,
  ...extra,
})

const entry = (extra: Partial<RuleEntry> = {}): RuleEntry => ({
  family: 'class',
  profiles: ['bridge', 'parts', 'app'],
  defect: 'synthetic',
  forms: [form('one')],
  ...extra,
})

const problemsOf = (fn: () => unknown): readonly string[] => {
  try {
    fn()
  } catch (error) {
    if (error instanceof RuleTableError) return error.problems
    throw error
  }
  return []
}

const TABLE = defineRules({
  'dark-fork': entry({ zonesOff: ['vendored'], forms: [form('prefix')] }),
  'app-spacing': entry({
    profiles: ['parts', 'app'],
    zonesOff: ['ejected', 'seed', 'vendored'],
    forms: [
      form('margin'),
      form('padding', { enabled: false, reason: 'off until a structural F5P retest' }),
    ],
  }),
  'router-search': entry({ family: 'structure', profiles: ['parts', 'app'], forms: [] }),
  'no-dev-helper': entry({ family: 'structure', profiles: ['repo'], forms: [form('is-dev')] }),
})

describe('defineRules', () => {
  it('accepts a valid table and freezes it', () => {
    expect(Object.isFrozen(TABLE)).toBe(true)
    expect(ruleIds(TABLE)).toEqual(['dark-fork', 'app-spacing', 'router-search', 'no-dev-helper'])
  })

  it('fails on a form with no fix text', () => {
    expect(
      problemsOf(() => defineRules({ x: entry({ forms: [form('a', { fix: '  ' })] }) })),
    ).toEqual(['x/a: no fix text'])
  })

  it('fails on a fix that only denies', () => {
    expect(
      problemsOf(() => defineRules({ x: entry({ forms: [form('a', { fix: 'Not allowed.' })] }) })),
    ).toEqual(['x/a: fix names no fix ("Not allowed.")'])
  })

  it('fails on a form with no next rung', () => {
    expect(
      problemsOf(() => defineRules({ x: entry({ forms: [form('a', { next: '' })] }) })),
    ).toEqual(['x/a: no next text'])
  })

  it('fails on a form with no fixture path', () => {
    expect(
      problemsOf(() => defineRules({ x: entry({ forms: [form('a', { fixture: '' })] }) })),
    ).toEqual(['x/a: no fixture path'])
  })

  it('fails on a fixture shared by two forms', () => {
    const shared = { fixture: 'synthetic/shared.tsx' }
    expect(
      problemsOf(() =>
        defineRules({ x: entry({ forms: [form('a', shared), form('b', shared)] }) }),
      ),
    ).toEqual(['x/b: fixture synthetic/shared.tsx already used by x/a'])
  })

  it('fails on a duplicate form id', () => {
    expect(
      problemsOf(() =>
        defineRules({ x: entry({ forms: [form('a'), form('a', { fixture: 'other.tsx' })] }) }),
      ),
    ).toEqual(['x/a: duplicate form id'])
  })

  it('fails on a disabled form without a reason', () => {
    expect(
      problemsOf(() => defineRules({ x: entry({ forms: [form('a', { enabled: false })] }) })),
    ).toEqual(['x/a: a disabled form needs a reason'])
  })

  it('fails on a global pattern, a bad id and an unknown profile', () => {
    expect(
      problemsOf(() =>
        defineRules({
          Bad_Id: entry({ profiles: ['tokens' as never], forms: [form('a', { pattern: /x/g })] }),
        }),
      ),
    ).toEqual([
      'Bad_Id: rule id is not kebab-case',
      'Bad_Id: unknown profile "tokens"',
      'Bad_Id/a: pattern must not be global or sticky (lastIndex carries between tokens)',
    ])
  })
})

describe('mergeTables', () => {
  it('fails on an id declared by two families', () => {
    const a = defineRules({ 'dark-fork': entry({ forms: [form('a', { fixture: 'a/a.tsx' })] }) })
    const b = defineRules({ 'dark-fork': entry({ forms: [form('b', { fixture: 'b/b.tsx' })] }) })
    expect(problemsOf(() => mergeTables([a, b]))).toEqual(['dark-fork: duplicate rule id'])
  })

  it('keeps family order', () => {
    const merged = mergeTables([
      defineRules({ b: entry({ forms: [form('a', { fixture: 'b.tsx' })] }) }),
      defineRules({ a: entry({ forms: [form('a', { fixture: 'a.tsx' })] }) }),
    ])
    expect(ruleIds(merged)).toEqual(['b', 'a'])
  })
})

describe('derived lists', () => {
  it('counts enabled forms only', () => {
    expect(formCount(TABLE)).toBe(3)
  })

  it('generates the preset input per profile and zone', () => {
    expect(presetInput(TABLE)).toEqual({
      plugin: 'basalt',
      needsLocales: [],
      grace: [],
      options: { bridge: {}, parts: {}, app: {}, repo: {}, site: {} },
      profiles: {
        bridge: ['basalt/dark-fork'],
        parts: ['basalt/dark-fork', 'basalt/app-spacing', 'basalt/router-search'],
        app: ['basalt/dark-fork', 'basalt/app-spacing', 'basalt/router-search'],
        repo: ['basalt/no-dev-helper'],
        site: [],
      },
      zonesOff: {
        ejected: ['basalt/app-spacing'],
        seed: ['basalt/app-spacing'],
        vendored: ['basalt/dark-fork', 'basalt/app-spacing'],
        bespoke: [],
      },
      formsOff: { ejected: {}, seed: {}, vendored: {}, bespoke: {} },
    })
  })

  it('lists a form that is off in a zone under its rule, which keeps running', () => {
    const table = defineRules({
      gated: entry({
        schema: [{ type: 'object' }],
        forms: [form('one', { zonesOff: ['ejected'] }), form('two')],
      }),
    })
    const input = presetInput(table)
    expect(input.formsOff.ejected).toEqual({ 'basalt/gated': ['one'] })
    expect(input.formsOff.seed).toEqual({})
    expect(input.zonesOff.ejected).toEqual([])
  })

  it('refuses a form zone on a rule with no schema to carry formsOff', () => {
    expect(
      problemsOf(() =>
        defineRules({ gated: entry({ forms: [form('one', { zonesOff: ['ejected'] })] }) }),
      ),
    ).toEqual(['gated/one: a form zone needs a rule schema for formsOff'])
  })
})

const gated = (extra: Partial<RuleEntry>): RuleTable =>
  defineRules({ gated: entry({ schema: [{ type: 'object' }], ...extra }) })

describe('profile options', () => {
  it('carries a rule option for its profile only', () => {
    const table = gated({ profileOptions: { bridge: [{ profile: 'bridge' }] } })
    expect(presetInput(table).options).toEqual({
      bridge: { 'basalt/gated': [{ profile: 'bridge' }] },
      parts: {},
      app: {},
      repo: {},
      site: {},
    })
  })

  it('rejects options for a profile that does not run the rule, or without a schema', () => {
    expect(
      problemsOf(() => gated({ profiles: ['parts'], profileOptions: { bridge: [{}] } })),
    ).toEqual(['gated: options for profile "bridge", which does not run the rule'])
    expect(
      problemsOf(() => defineRules({ gated: entry({ profileOptions: { bridge: [{}] } }) })),
    ).toEqual(['gated: profile options need a schema'])
  })
})
