/**
 * `basalt/emoji-chrome` from its fixtures under ESLint's RuleTester, plus the contract rows.
 */
import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Rule } from 'eslint'
import { RuleTester } from 'eslint'

import { buildRule } from '../../factory'
import { FIXTURES_ROOT, parseFixture } from './color-literal.cases'
import { emojiChromeRules } from './emoji-chrome'

RuleTester.describe = describe
RuleTester.it = it

const ENTRY = emojiChromeRules['emoji-chrome']
const RULE = buildRule('emoji-chrome', ENTRY)

describe('ESLint RuleTester', () => {
  const tester = new RuleTester({
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  })
  for (const form of ENTRY.forms) {
    // `@ts` blocks need a TS parser: color-literal.test.ts runs them under oxlint's tester.
    const blocks = parseFixture(readFileSync(resolve(FIXTURES_ROOT, form.fixture), 'utf8')).filter(
      (b) => !b.ts,
    )
    const asCase = (b: (typeof blocks)[number]) => ({
      code: b.code,
      ...(b.filename ? { filename: b.filename } : {}),
    })
    tester.run(`emoji-chrome/${form.id}`, RULE as unknown as Rule.RuleModule, {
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
  it('ships every form at warn in every shipped profile', () => {
    expect(ENTRY.grace).toBe(true)
    expect(ENTRY.forms.map((form) => form.id)).toEqual(['content', 'label'])
    expect(ENTRY.profiles).toEqual(['bridge', 'parts', 'app', 'repo', 'site'])
  })
})
