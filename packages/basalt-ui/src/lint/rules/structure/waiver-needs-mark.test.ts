/**
 * `basalt/waiver-needs-mark` from its fixtures under ESLint's RuleTester, plus the contract rows.
 */
import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Rule } from 'eslint'
import { RuleTester } from 'eslint'

import { buildRule } from '../../factory'
import { FIXTURES_ROOT, parseFixture } from './color-literal.cases'
import { waiverMarkRules } from './waiver-needs-mark'

RuleTester.describe = describe
RuleTester.it = it

const ENTRY = waiverMarkRules['waiver-needs-mark']
const RULE = buildRule('waiver-needs-mark', ENTRY)

describe('ESLint RuleTester', () => {
  const tester = new RuleTester({
    languageOptions: {
      parserOptions: { ecmaFeatures: { jsx: true } },
      sourceType: 'module',
    },
  })
  for (const form of ENTRY.forms) {
    const blocks = parseFixture(readFileSync(resolve(FIXTURES_ROOT, form.fixture), 'utf8'))
    const asCase = (b: (typeof blocks)[number]) => ({
      code: b.code,
      ...(b.filename ? { filename: b.filename } : {}),
    })
    tester.run(`waiver-needs-mark/${form.id}`, RULE as unknown as Rule.RuleModule, {
      valid: blocks.filter((b) => b.kind === 'valid').map(asCase),
      invalid: blocks
        .filter((b) => b.kind === 'invalid')
        .map((b) => ({
          ...asCase(b),
          errors: (b.errors ?? [form.id]).map((messageId) => ({ messageId })),
        })),
    })
  }
})

describe('contract', () => {
  it('ships one form at warn in every shipped profile', () => {
    expect(ENTRY.grace).toBe(true)
    expect(ENTRY.forms.map((form) => form.id)).toEqual(['unmarked-waiver'])
    expect(ENTRY.profiles).toEqual(['bridge', 'parts', 'app', 'site'])
  })
})
