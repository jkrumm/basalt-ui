import { afterEach, describe, expect, it } from 'bun:test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { ruleSettings } from '../../lint/preset'
import { SLOTS } from '../../ui/slots'
import { cleanupTrees, editManifest, makeTree, runCheck } from './fixture.test'

afterEach(cleanupTrees)

const read = (dir: string, rel: string): string => readFileSync(resolve(dir, rel), 'utf8')

describe('check 4: preset applied', () => {
  it('passes on a healthy tree', async () => {
    expect((await runCheck(makeTree('app'), 4)).status).toBe('pass')
  })

  it('fails when a managed rule was edited', async () => {
    const dir = makeTree('app')
    const path = '.claude/rules/basalt-tokens.md'
    const r = await runCheck(makeTree('app', { [path]: `${read(dir, path)}\nlocal edit\n` }), 4)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain(path)
  })

  it('fails when .stylelintrc.basalt.json is missing', async () => {
    const r = await runCheck(makeTree('app', { '.stylelintrc.basalt.json': null }), 4)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('.stylelintrc.basalt.json')
  })

  it('fails when the oxlint preset is missing', async () => {
    const r = await runCheck(makeTree('app', { '.oxlintrc.basalt.json': null }), 4)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('.oxlintrc.basalt.json')
  })

  it("fails when .oxlintrc.json only extends the preset: oxlint drops the preset's settings", async () => {
    const config = { extends: ['./.oxlintrc.basalt.json'] }
    const r = await runCheck(makeTree('app', { '.oxlintrc.json': JSON.stringify(config) }), 4)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('.oxlintrc.json: lacks the preset')
    expect(r.detail).toContain('basalt-ui sync')
  })

  it('fails when the app component map misses one ui/* export', async () => {
    const settings = ruleSettings(SLOTS)
    delete settings['jsx-a11y'].components['Button']
    const config = { extends: ['./.oxlintrc.basalt.json'], settings }
    const r = await runCheck(makeTree('app', { '.oxlintrc.json': JSON.stringify(config) }), 4)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('.oxlintrc.json: lacks the preset')
  })

  it('fails on a nested config that extends the preset without its settings', async () => {
    const nested = { extends: ['../.oxlintrc.basalt.json'] }
    const r = await runCheck(makeTree('app', { 'src/.oxlintrc.json': JSON.stringify(nested) }), 4)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('src/.oxlintrc.json: lacks the preset')
  })
})

describe('check 5: lint scans files and something invokes it', () => {
  it('passes on a healthy tree', async () => {
    expect((await runCheck(makeTree('bridge'), 5)).status).toBe('pass')
  })

  it('fails when the declared root holds no script file', async () => {
    const r = await runCheck(makeTree('bridge', { 'src/main.tsx': null }), 5)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('lint scans 0 files')
  })

  it('counts an astro page as a file lint scans', async () => {
    const dir = makeTree('bridge', {
      'src/main.tsx': null,
      'src/page.astro': '---\n---\n<p>hi</p>\n',
    })
    expect((await runCheck(dir, 5)).status).toBe('pass')
  })

  it('fails when stylelint would scan no css or astro file', async () => {
    const r = await runCheck(makeTree('bridge', { 'src/styles.css': null }), 5)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('stylelint scans 0 css or astro files')
  })

  it('passes when an astro file is the only stylesheet', async () => {
    const dir = makeTree('bridge', {
      'src/styles.css': null,
      'src/page.astro': '---\n---\n<style>.a { color: red }</style>\n',
    })
    expect((await runCheck(dir, 5)).status).toBe('pass')
  })

  it('fails when nothing invokes basalt-ui lint', async () => {
    const r = await runCheck(makeTree('bridge', { 'lefthook.yml': null }), 5)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('nothing invokes `basalt-ui lint`')
  })

  it('accepts a package script as the invoker', async () => {
    const dir = makeTree('bridge', {
      'lefthook.yml': null,
      'package.json': JSON.stringify({
        name: 'a',
        scripts: { lint: 'basalt-ui lint --changed', check: 'make check' },
      }),
    })
    expect((await runCheck(dir, 5)).status).toBe('pass')
  })

  it('accepts a lint call reached through a workspace filter in the package under a declared root', async () => {
    const dir = makeTree('bridge', {
      'lefthook.yml': null,
      'package.json': JSON.stringify({
        name: 'a',
        scripts: { check: 'make check', 'check:basalt': "bun run --filter '*' check:theme" },
      }),
      'apps/web/package.json': JSON.stringify({
        name: 'web',
        scripts: { 'check:theme': 'basalt-ui lint' },
      }),
      'apps/web/src/main.tsx': 'export const page = 1\n',
      'apps/web/src/styles.css': 'a {}\n',
    })
    editManifest(dir, (m) => {
      m.roots = { 'apps/web/src': 'bridge' }
    })
    expect((await runCheck(dir, 5)).status).toBe('pass')
  })

  it('fails when the package under a declared root holds no lint call', async () => {
    const dir = makeTree('bridge', {
      'lefthook.yml': null,
      'package.json': JSON.stringify({ name: 'a', scripts: { check: 'make check' } }),
      'apps/web/package.json': JSON.stringify({ name: 'web', scripts: { 'check:theme': 'tsc' } }),
    })
    editManifest(dir, (m) => {
      m.roots = { 'apps/web/src': 'bridge' }
    })
    const r = await runCheck(dir, 5)
    expect(r.detail).toContain('nothing invokes `basalt-ui lint`')
  })

  it('fails when no package.json has a check script, naming the Gate step', async () => {
    const dir = makeTree('bridge', {
      'package.json': JSON.stringify({ name: 'a', scripts: { lint: 'basalt-ui lint' } }),
    })
    const r = await runCheck(dir, 5)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('(basalt-app setup: Gate)')
  })
})

describe('check 6: AGENTS block, no CLAUDE.md', () => {
  it('passes on a healthy tree', async () => {
    expect((await runCheck(makeTree('app'), 6)).status).toBe('pass')
  })

  it('fails when AGENTS.md is missing', async () => {
    const r = await runCheck(makeTree('app', { 'AGENTS.md': null }), 6)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('AGENTS.md is missing')
  })

  it('fails when AGENTS.md has no basalt block', async () => {
    const r = await runCheck(makeTree('app', { 'AGENTS.md': '# Mine\n' }), 6)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('no basalt block')
  })

  it('fails when a CLAUDE.md shadows AGENTS.md', async () => {
    const r = await runCheck(makeTree('app', { 'CLAUDE.md': '# shadow\n' }), 6)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('CLAUDE.md')
  })

  it('reads the block where `agents` places it, and names the one left in AGENTS.md', async () => {
    const dir = makeTree('app')
    editManifest(dir, (m) => void (m.agents = 'apps/web/AGENTS.md'))
    const missing = await runCheck(dir, 6)
    expect(missing.status).toBe('fail')
    expect(missing.detail).toContain('apps/web/AGENTS.md is missing')

    mkdirSync(resolve(dir, 'apps/web'), { recursive: true })
    writeFileSync(resolve(dir, 'apps/web/AGENTS.md'), read(dir, 'AGENTS.md'))
    const stale = await runCheck(dir, 6)
    expect(stale.status).toBe('fail')
    expect(stale.detail).toContain('AGENTS.md still holds a basalt block')

    writeFileSync(resolve(dir, 'AGENTS.md'), '# The repo\n')
    expect((await runCheck(dir, 6)).detail).toContain('does not link apps/web/AGENTS.md')

    writeFileSync(resolve(dir, 'AGENTS.md'), '# The repo\n\nSee apps/web/AGENTS.md.\n')
    expect((await runCheck(dir, 6)).status).toBe('pass')
    expect((await runCheck(dir, 7)).status).toBe('pass')
  })
})

describe('check 7: skills and rules at the install root, named in the block', () => {
  it('passes on a healthy tree', async () => {
    expect((await runCheck(makeTree('app'), 7)).status).toBe('pass')
  })

  it('passes with no agent layer for a tokens profile', async () => {
    const r = await runCheck(makeTree('tokens'), 7)
    expect(r.status).toBe('pass')
    expect(r.detail).toContain('no agent layer')
  })

  it('fails when a skill file is missing', async () => {
    const path = '.claude/skills/basalt-design/SKILL.md'
    const r = await runCheck(makeTree('app', { [path]: null }), 7)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain(path)
  })

  it('fails when the block does not name a skill', async () => {
    const dir = makeTree('app')
    const agents = read(dir, 'AGENTS.md').replaceAll('basalt-app', 'something-else')
    const r = await runCheck(makeTree('app', { 'AGENTS.md': agents }), 7)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('does not name the basalt-app skill')
  })
})
