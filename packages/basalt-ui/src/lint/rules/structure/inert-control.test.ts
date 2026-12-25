/** The contract rows of `basalt/inert-control`; its fixtures run in `color-literal.test.ts`, under both hosts. */
import { describe, expect, it } from 'bun:test'

import { inertControlRules } from './inert-control'

const ENTRY = inertControlRules['inert-control']

describe('contract', () => {
  it('ships every form at warn in every shipped profile', () => {
    expect(ENTRY.grace).toBe(true)
    expect(ENTRY.forms.map((form) => form.id)).toEqual(['placeholder-href', 'empty-handler'])
    expect(ENTRY.profiles).toEqual(['bridge', 'parts', 'app', 'repo', 'site'])
  })
})
