/**
 * `basalt/site-copy` from its fixtures under ESLint's RuleTester, plus the contract rows.
 */
import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Rule } from 'eslint'
import { RuleTester } from 'eslint'

import { buildRule } from '../../factory'
import { FIXTURES_ROOT, parseFixture } from './color-literal.cases'
import { siteCopyRules } from './site-copy'

RuleTester.describe = describe
RuleTester.it = it

const ENTRY = siteCopyRules['site-copy']
const RULE = buildRule('site-copy', ENTRY)

describe('ESLint RuleTester', () => {
  const tester = new RuleTester()
  for (const form of ENTRY.forms) {
    const blocks = parseFixture(readFileSync(resolve(FIXTURES_ROOT, form.fixture), 'utf8'))
    const asCase = (b: (typeof blocks)[number]) => ({
      code: b.code,
      ...(b.filename ? { filename: b.filename } : {}),
    })
    tester.run(`site-copy/${form.id}`, RULE as unknown as Rule.RuleModule, {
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
  it('ships both forms at error in the site profile alone', () => {
    expect('grace' in ENTRY).toBe(false)
    expect(ENTRY.forms.map((form) => form.id)).toEqual(['heading', 'copy'])
    expect(ENTRY.profiles).toEqual(['site'])
  })
})
