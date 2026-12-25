/** The contract rows of `basalt/emoji-chrome`; its fixtures run in `color-literal.test.ts`, under both hosts. */
import { describe, expect, it } from 'bun:test'

import { emojiChromeRules } from './emoji-chrome'

const ENTRY = emojiChromeRules['emoji-chrome']

describe('contract', () => {
  it('ships every form at warn in every shipped profile', () => {
    expect(ENTRY.grace).toBe(true)
    expect(ENTRY.forms.map((form) => form.id)).toEqual(['content', 'label'])
    expect(ENTRY.profiles).toEqual(['bridge', 'parts', 'app', 'repo', 'site'])
  })
})
