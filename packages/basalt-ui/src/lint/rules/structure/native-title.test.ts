/**
 * `basalt/native-title` from its fixtures under ESLint's RuleTester, plus the contract rows.
 */
import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Rule } from 'eslint'
import { RuleTester } from 'eslint'

import { buildRule } from '../../factory'
import { FIXTURES_ROOT, parseFixture } from './color-literal.cases'
import { nativeTitleRules } from './native-title'

RuleTester.describe = describe
RuleTester.it = it

const ENTRY = nativeTitleRules['native-title']
const RULE = buildRule('native-title', ENTRY)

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
    tester.run(`native-title/${form.id}`, RULE as unknown as Rule.RuleModule, {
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
    expect(ENTRY.forms.map((form) => form.id)).toEqual(['native-title'])
    expect(ENTRY.profiles).toEqual(['bridge', 'parts', 'app', 'repo', 'site'])
  })
})
