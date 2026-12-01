/**
 * `basalt/label-literal` from its fixtures under ESLint's RuleTester, plus the contract rows.
 */
import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Rule } from 'eslint'
import { RuleTester } from 'eslint'

import { buildRule, formMessage } from '../../factory'
import { FIXTURES_ROOT, parseFixture } from './color-literal.cases'
import { labelLiteralRules } from './label-literal'

RuleTester.describe = describe
RuleTester.it = it

const ENTRY = labelLiteralRules['label-literal']
const RULE = buildRule('label-literal', ENTRY)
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
    tester.run(`label-literal/${form.id}`, RULE as unknown as Rule.RuleModule, {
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
  it('ships in every lint profile, off in ejected, seed and vendored files', () => {
    expect(ENTRY.profiles).toEqual(['bridge', 'parts', 'app', 'site'])
    expect(ENTRY.zonesOff).toEqual(['ejected', 'seed', 'vendored'])
    expect(ENTRY.needs).toBe('locales')
    for (const form of ENTRY.forms) {
      const kinds = new Set(blocksOf(form.fixture).map((b) => b.kind))
      expect([...kinds].toSorted()).toEqual(['invalid', 'valid'])
      expect(RULE.meta.messages[form.id]).toBe(formMessage(form))
    }
  })
})
