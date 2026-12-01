/**
 * `basalt/format-home` from its fixtures under ESLint's RuleTester, plus the contract rows.
 */
import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Rule } from 'eslint'
import { Linter, RuleTester } from 'eslint'

import { buildRule, createPlugin, formMessage } from '../../factory'
import { FIXTURES_ROOT, parseFixture } from './color-literal.cases'
import { formatHomeRules } from './format-home'

RuleTester.describe = describe
RuleTester.it = it

const ENTRY = formatHomeRules['format-home']
const RULE = buildRule('format-home', ENTRY)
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
    tester.run(`format-home/${form.id}`, RULE as unknown as Rule.RuleModule, {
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

// The cases of the retired `primitive-bypass` form `intl-format`, whose job this rule took over.
describe('what primitive-bypass intl-format reported', () => {
  const rule = createPlugin(formatHomeRules).rules['format-home']
  const findings = (code: string, filename = 'a.tsx'): number =>
    new Linter().verify(
      code,
      [
        {
          files: ['**/*.{ts,tsx,js,jsx}'],
          plugins: { basalt: { rules: { 'format-home': rule } } },
          rules: { 'basalt/format-home': 'error' },
          languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
        },
      ] as never,
      { filename },
    ).length

  it.each(blocksOf('format-home/parity.tsx'))('$kind: $code', (block) => {
    const found = findings(block.code, block.filename)
    if (block.kind === 'valid') expect(found).toBe(0)
    else expect(found).toBeGreaterThan(0)
  })
})

describe('contract', () => {
  it('ships in every lint profile, off in ejected, seed and vendored files', () => {
    expect(ENTRY.profiles).toEqual(['bridge', 'parts', 'app', 'site'])
    expect(ENTRY.zonesOff).toEqual(['ejected', 'seed', 'vendored'])
    for (const form of ENTRY.forms) {
      const kinds = new Set(blocksOf(form.fixture).map((b) => b.kind))
      expect([...kinds].toSorted()).toEqual(['invalid', 'valid'])
      expect(RULE.meta.messages[form.id]).toBe(formMessage(form))
    }
  })
})
