/**
 * `basalt/old-anatomy`: the contract row, a `data-slot` on a basalt `Button`, and the builder a group's
 * form comes from, on made-up names. The `part-slot` fixture runs in `color-literal.test.ts`, under both hosts.
 */
import { describe, expect, it } from 'bun:test'
import { Linter } from 'eslint'

import { buildRule } from '../../factory'
import type { AstForm, Form } from '../../rule-table'
import { oldAnatomyRules, oldNames } from './old-anatomy'

const ENTRY = oldAnatomyRules['old-anatomy']

const lint = (code: string, forms: readonly Form[] = ENTRY.forms): string[] =>
  new Linter()
    .verify(
      code,
      [
        {
          files: ['**/*.tsx'],
          languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
          plugins: {
            basalt: { rules: { 'old-anatomy': buildRule('old-anatomy', { ...ENTRY, forms }) } },
          },
          rules: { 'basalt/old-anatomy': 'error' },
        },
      ] as never,
      'app.tsx',
    )
    .map((m) => m.messageId ?? m.message)

describe('contract', () => {
  it('ships at warn in every shipped profile, and never in an owned copy', () => {
    expect(ENTRY.grace).toBe(true)
    expect(ENTRY.profiles).toEqual(['bridge', 'parts', 'app', 'repo', 'site'])
    expect(ENTRY.zonesOff).toEqual(['ejected', 'seed', 'vendored'])
  })
})

describe('part-slot', () => {
  it('reports a data-slot on a basalt Button', () => {
    const code = `import { Button } from 'basalt-ui/ui/button'
export const a = <Button data-slot="save">Save</Button>`
    expect(lint(code)).toEqual(['part-slot'])
  })
})

describe('oldNames', () => {
  const words = { fix: 'Read the new name', next: 'Ask', fixture: 'old-anatomy/made-up.tsx' }
  const tabs: AstForm = oldNames({
    ...words,
    id: 'tabs',
    slots: ['tabs-trigger', 'tabs-content'],
    states: ['panel-open'],
  })
  const found = (value: string, form = tabs): string[] => lint(`export const a = ${value}`, [form])

  it.each([
    `'data-[slot=tabs-trigger]:px-2'`,
    `'**:data-[slot=tabs-content]:p-4'`,
    `'[&_[data-slot=tabs-trigger]]:px-2'`,
    `'[data-slot="tabs-trigger"]'`,
    `"[data-slot='tabs-content'] > button"`,
    `'group-data-panel-open:rotate-90'`,
    `'data-[panel-open]:rotate-90'`,
    `'[data-panel-open]'`,
    ['`$', '{root} [data-slot="tabs-trigger"]`'].join(''),
    `<i className="data-panel-open:rotate-90" />`,
  ])('reports %s once', (value) => {
    expect(found(value)).toEqual(['tabs'])
  })

  it.each([
    `'data-[slot=tabs-tab]:px-2'`,
    `'[data-slot="tabs-trigger-icon"]'`,
    `'data-panel-opening:rotate-90'`,
    `'tabs-trigger'`,
    `<i data-slot="tabs-trigger" />`,
  ])('passes %s', (value) => {
    expect(found(value)).toEqual([])
  })

  it('a form with states alone reads no slot', () => {
    const fold = oldNames({ ...words, id: 'fold', states: ['panel-open'] })
    expect(found(`'[data-panel-open]'`, fold)).toEqual(['fold'])
    expect(found(`'[data-slot="tabs-trigger"]'`, fold)).toEqual([])
  })
})
