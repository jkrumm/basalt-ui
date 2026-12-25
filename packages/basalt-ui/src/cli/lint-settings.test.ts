import { describe, expect, it } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { ruleSettings } from '../lint/preset'
import { SLOTS } from '../ui/slots'
import { lintSettingsUnits, withLintSettings } from './lint-settings'
import { parseManifest } from './manifest'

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

describe('lintSettingsUnits', () => {
  it('keeps a comma before a bracket inside a string when it writes the settings in', () => {
    const root = mkdtempSync(join(tmpdir(), 'basalt-settings-'))
    try {
      const pattern = '^[^,]*$ {ts,} ,]'
      writeFileSync(join(root, '.oxlintrc.json'), JSON.stringify({ ignorePatterns: [pattern] }))
      const read = parseManifest('{ "profile": "app", "roots": { "src": "app" } }')
      if ('error' in read) throw new Error(read.error)
      const written = lintSettingsUnits(root, read.manifest).units[0]?.content ?? ''
      expect((JSON.parse(written) as { ignorePatterns: string[] }).ignorePatterns).toEqual([
        pattern,
      ])
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
