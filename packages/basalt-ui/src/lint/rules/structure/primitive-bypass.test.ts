/**
 * `primitive-bypass` under ESLint's RuleTester, one suite per form from its fixture file. The
 * oxlint host run covers these suites too (see `import-boundary.test.ts`).
 */
import { describe, expect, it } from 'bun:test'
import type { Rule } from 'eslint'
import { RuleTester } from 'eslint'

import { formMessage } from '../../factory'
import { enabledRule, fixtureSuites, readFixture } from './import-boundary.cases'
import { CHART_KINDS, PRIMITIVE_BYPASS } from './primitive-bypass'

RuleTester.describe = describe
RuleTester.it = it

describe('ESLint RuleTester', () => {
  const tester = new RuleTester({
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  })
  for (const suite of fixtureSuites('primitive-bypass', PRIMITIVE_BYPASS)) {
    tester.run(suite.name, suite.rule as unknown as Rule.RuleModule, suite.cases)
  }
})

describe('primitive-bypass forms', () => {
  it('has the twelve forms of the contract row', () => {
    expect(PRIMITIVE_BYPASS.forms.map((form) => form.id)).toEqual([
      'raw-control',
      'checkable-input',
      'raw-heading',
      'raw-table',
      'svg-data-marks',
      'html-data-marks',
      'role-table',
      'table-rows',
      'list-rows',
      'chart-body-root',
      'figure-readout',
    ])
  })

  it('ships at parts and app and is off in ejected and seed zones', () => {
    expect(PRIMITIVE_BYPASS.profiles).toEqual(['parts', 'app'])
    expect(PRIMITIVE_BYPASS.zonesOff).toEqual(['ejected', 'seed'])
  })

  it('gives every form an invalid and a valid fixture case', () => {
    for (const form of PRIMITIVE_BYPASS.forms) {
      const kinds = new Set(readFixture(form).map((c) => c.kind))
      expect([form.id, [...kinds].toSorted()]).toEqual([form.id, ['invalid', 'valid']])
    }
  })

  it('names the fix and the next rung in every message', () => {
    const { meta } = enabledRule('primitive-bypass', PRIMITIVE_BYPASS)
    for (const form of PRIMITIVE_BYPASS.forms) {
      expect(meta.messages[form.id]).toBe(formMessage(form))
      expect(meta.messages[form.id]).toContain(form.fix.replace(/[.\s]+$/, ''))
    }
  })

  it('names the grid look in the three table forms', () => {
    const { meta } = enabledRule('primitive-bypass', PRIMITIVE_BYPASS)
    for (const id of ['raw-table', 'role-table', 'table-rows']) {
      expect(meta.messages[id]).toContain(
        "A matrix that must keep every column is DataTable with variant: 'grid'",
      )
    }
  })

  it('treats Meter and BarList as not chart kinds', () => {
    expect(CHART_KINDS.has('Meter')).toBe(false)
    expect(CHART_KINDS.has('BarList')).toBe(false)
  })
})
