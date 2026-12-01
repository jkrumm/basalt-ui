import { describe, expect, it } from 'bun:test'

import { ruleSettings } from '../lint/preset'
import { SLOTS } from '../ui/slots'
import { withLintSettings } from './lint-settings'

const wanted = ruleSettings(SLOTS)

describe('withLintSettings', () => {
  it('adds themeImports and the component map beside the other keys', () => {
    const config = { extends: ['./.oxlintrc.basalt.json'], rules: { 'no-console': 'warn' } }
    expect(withLintSettings(config)).toEqual({ ...config, settings: wanted })
  })

  it("keeps the app's own entries and corrects a part the preset maps otherwise", () => {
    const next = withLintSettings({
      settings: {
        react: { version: '19' },
        shadcn: { themeImports: ['^@acme/theme/'], note: 'ours' },
        'jsx-a11y': { polymorphicPropName: 'as', components: { Link: 'a', Button: 'div' } },
      },
    })
    expect(next?.['settings']).toEqual({
      react: { version: '19' },
      shadcn: { themeImports: ['^basalt-ui/', '^@acme/theme/'], note: 'ours' },
      'jsx-a11y': {
        polymorphicPropName: 'as',
        components: { Link: 'a', ...wanted['jsx-a11y'].components },
      },
    })
  })

  it('changes nothing in a config that holds them', () => {
    expect(withLintSettings({ settings: wanted })).toBeNull()
  })
})
