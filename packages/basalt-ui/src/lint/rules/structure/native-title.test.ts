/** The contract rows of `basalt/native-title`; its fixtures run in `color-literal.test.ts`, under both hosts. */
import { describe, expect, it } from 'bun:test'

import { nativeTitleRules } from './native-title'

const ENTRY = nativeTitleRules['native-title']

describe('contract', () => {
  it('ships one form at warn in every shipped profile', () => {
    expect(ENTRY.grace).toBe(true)
    expect(ENTRY.forms.map((form) => form.id)).toEqual(['native-title'])
    expect(ENTRY.profiles).toEqual(['bridge', 'parts', 'app', 'repo', 'site'])
  })
})
