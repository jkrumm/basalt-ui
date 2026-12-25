/** The contract rows of `basalt/waiver-needs-mark`; its fixtures run in `color-literal.test.ts`, under both hosts. */
import { describe, expect, it } from 'bun:test'

import { waiverMarkRules } from './waiver-needs-mark'

const ENTRY = waiverMarkRules['waiver-needs-mark']

describe('contract', () => {
  it('ships one form at warn in every shipped profile', () => {
    expect(ENTRY.grace).toBe(true)
    expect(ENTRY.forms.map((form) => form.id)).toEqual(['unmarked-waiver'])
    expect(ENTRY.profiles).toEqual(['bridge', 'parts', 'app', 'site'])
  })
})
