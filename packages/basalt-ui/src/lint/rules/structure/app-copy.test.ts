/** The contract rows of `basalt/app-copy`; its fixtures run in `color-literal.test.ts`, under both hosts. */
import { describe, expect, it } from 'bun:test'

import { appCopyRules } from './app-copy'

const ENTRY = appCopyRules['app-copy']

describe('contract', () => {
  it('ships four forms at error, in the app profile only', () => {
    expect(ENTRY).not.toHaveProperty('grace')
    expect(ENTRY.forms.map((form) => form.id)).toEqual(['label', 'subtitle', 'tooltip', 'info'])
    expect(ENTRY.profiles).toEqual(['app'])
  })
})
