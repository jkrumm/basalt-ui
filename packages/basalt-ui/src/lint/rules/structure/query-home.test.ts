/**
 * `basalt/query-home` from its two fixtures under ESLint's RuleTester, plus the contract rows: two
 * forms with one fix naming `src/queries/`, at parts and app.
 */
import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Rule } from 'eslint'
import { RuleTester } from 'eslint'

import { buildRule, formMessage } from '../../factory'
import { FIXTURES_ROOT, parseFixture } from './color-literal.cases'
import { queryHomeRules } from './query-home'

RuleTester.describe = describe
RuleTester.it = it

const ENTRY = queryHomeRules['query-home']
const RULE = buildRule('query-home', ENTRY)
const blocksOf = (fixture: string) =>
  parseFixture(readFileSync(resolve(FIXTURES_ROOT, fixture), 'utf8'))

describe('ESLint RuleTester', () => {
  const tester = new RuleTester({
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  })
  for (const form of ENTRY.forms) {
    const blocks = blocksOf(form.fixture)
    const base = (b: (typeof blocks)[number]) => ({
      code: b.code,
      ...(b.filename ? { filename: b.filename } : {}),
    })
    tester.run(`query-home/${form.id}`, RULE as unknown as Rule.RuleModule, {
      valid: blocks.filter((b) => b.kind === 'valid').map(base),
      invalid: blocks
        .filter((b) => b.kind === 'invalid')
        .map((b) => ({
          ...base(b),
          errors: (b.errors ?? [form.id]).map((messageId) => ({ messageId })),
        })),
    })
  }
})

describe('contract', () => {
  it('has two forms, each with valid and invalid fixtures and a fix naming src/queries/', () => {
    expect(ENTRY.forms.map((form) => form.id)).toEqual(['inline-query', 'query-definition'])
    for (const form of ENTRY.forms) {
      const kinds = new Set(blocksOf(form.fixture).map((b) => b.kind))
      expect([...kinds].toSorted()).toEqual(['invalid', 'valid'])
      expect(RULE.meta.messages[form.id]).toBe(formMessage(form))
      expect(form.fix).toContain('src/queries/')
    }
  })

  it('ships at parts and app', () => {
    expect(ENTRY.profiles).toEqual(['parts', 'app'])
  })
})
