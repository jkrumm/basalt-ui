/** The contract rows of `basalt/site-copy`; its fixtures run in `color-literal.test.ts`, under both hosts. */
import { describe, expect, it } from 'bun:test'

import { siteCopyRules } from './site-copy'

const ENTRY = siteCopyRules['site-copy']

describe('contract', () => {
  it('ships both forms at error in the site profile alone', () => {
    expect('grace' in ENTRY).toBe(false)
    expect(ENTRY.forms.map((form) => form.id)).toEqual(['heading', 'copy'])
    expect(ENTRY.profiles).toEqual(['site'])
  })
})
