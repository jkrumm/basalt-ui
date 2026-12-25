import { afterEach, describe, expect, it } from 'bun:test'
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { bunLints, bunVersion } from '../../lint/bin'
import { cleanupTrees, makeTree, runCheck, settingsJson, wrappedHook } from './fixture.test'
import { shadowInstall } from './hook'

afterEach(cleanupTrees)

describe('check 8: the hook, run black-box from a subdirectory', () => {
  it('passes: the registered command returns the seeded offender from src/', async () => {
    const dir = makeTree('app')
    const r = await runCheck(dir, 8)
    expect(r.status).toBe('pass')
    expect(r.detail).toContain('from src')
    expect(existsSync(resolve(dir, 'src/__basalt_seeded_offender__.tsx'))).toBe(false)
  })

  it('leaves no seeded file in a declared root for a concurrent scan to see', async () => {
    const dir = makeTree('app')
    const flags = mkdtempSync(resolve(tmpdir(), 'basalt-poll-'))
    const poller = `
      const { existsSync, readdirSync, writeFileSync } = require('node:fs')
      const [root, flags] = process.argv.slice(1)
      const seen = new Set()
      let polls = 0
      writeFileSync(flags + '/ready', '')
      while (!existsSync(flags + '/stop')) {
        polls++
        for (const f of readdirSync(root, { recursive: true }))
          if (String(f).includes('__basalt_seeded_offender__')) seen.add(String(f))
      }
      writeFileSync(flags + '/result.json', JSON.stringify({ polls, seen: [...seen] }))
    `
    const child = Bun.spawn(['bun', '-e', poller, dir, flags], {
      stdout: 'ignore',
      stderr: 'inherit',
    })
    try {
      while (!existsSync(resolve(flags, 'ready'))) await Bun.sleep(10)
      const r = await runCheck(dir, 8)
      expect(r.status).toBe('pass')
      writeFileSync(resolve(flags, 'stop'), '')
      await child.exited
      const result = JSON.parse(readFileSync(resolve(flags, 'result.json'), 'utf8')) as {
        polls: number
        seen: string[]
      }
      expect(result.polls).toBeGreaterThan(0)
      expect(result.seen).toEqual([])
    } finally {
      child.kill()
      rmSync(flags, { recursive: true, force: true })
    }
  })

  it('links a node_modules beside a declared root into the temp copy, and copies no source', () => {
    const dir = makeTree('app', {
      'apps/web/node_modules/.bin/tool': '',
      'apps/web/src/a.tsx': 'x',
    })
    const shadow = shadowInstall(dir, ['apps/web'])
    try {
      expect(existsSync(resolve(shadow, 'apps/web/node_modules/.bin/tool'))).toBe(true)
      expect(existsSync(resolve(shadow, 'apps/web/src/a.tsx'))).toBe(false)
      expect(existsSync(resolve(shadow, '.basalt/manifest.json'))).toBe(true)
    } finally {
      rmSync(shadow, { recursive: true, force: true })
    }
  })

  it('copies a symlinked config file by its target and skips a link to a directory or to nothing', () => {
    const dir = makeTree('app', { 'shared/lint.json': '{"x":1}' })
    rmSync(resolve(dir, '.oxlintrc.json'), { force: true })
    symlinkSync('shared/lint.json', resolve(dir, '.oxlintrc.json'))
    symlinkSync('shared', resolve(dir, '.shared'))
    symlinkSync('gone.json', resolve(dir, '.gone.json'))
    symlinkSync('.loop.json', resolve(dir, '.loop.json'))
    const shadow = shadowInstall(dir, ['src'])
    try {
      expect(readFileSync(resolve(shadow, '.oxlintrc.json'), 'utf8')).toBe('{"x":1}')
      expect(lstatSync(resolve(shadow, '.oxlintrc.json')).isSymbolicLink()).toBe(false)
      expect(existsSync(resolve(shadow, '.shared'))).toBe(false)
      expect(existsSync(resolve(shadow, '.gone.json'))).toBe(false)
    } finally {
      rmSync(shadow, { recursive: true, force: true })
    }
  })

  it('fails when settings.json registers no hook', async () => {
    const r = await runCheck(makeTree('app', { '.claude/settings.json': '{}' }), 8)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('PostToolUse registers no .basalt/hook.mjs post-edit hook')
  })

  it('fails when the shim is registered bare or by an older release: sync rewrites it', async () => {
    const bare = (event: string): string => `node "$CLAUDE_PROJECT_DIR/.basalt/hook.mjs" ${event}`
    const r = await runCheck(makeTree('app', { '.claude/settings.json': settingsJson(bare) }), 8)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('older or hand-edited shim command')
  })

  it('passes with hook: false only when no shim and no entry is left', async () => {
    const dir = makeTree('app')
    const manifest = JSON.parse(
      readFileSync(resolve(dir, '.basalt/manifest.json'), 'utf8'),
    ) as object
    writeFileSync(
      resolve(dir, '.basalt/manifest.json'),
      JSON.stringify({ ...manifest, hook: false }),
    )
    const left = await runCheck(dir, 8)
    expect(left.status).toBe('fail')
    expect(left.detail).toContain(
      'hook: false, yet .basalt/hook.mjs, .claude/settings.json still hold',
    )
    rmSync(resolve(dir, '.basalt/hook.mjs'))
    rmSync(resolve(dir, '.claude/settings.json'))
    const clean = await runCheck(dir, 8)
    expect(clean.status).toBe('pass')
    expect(clean.detail).toContain('hook: false in .basalt/manifest.json')
  })

  it('fails when the shim file is missing, and says the shim did not run', async () => {
    const r = await runCheck(makeTree('app', { '.basalt/hook.mjs': null }), 8)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('the shim did not run')
  })

  it('fails when the finding comes back with no routing note', async () => {
    const dir = makeTree('app')
    const shim = readFileSync(resolve(dir, '.basalt/hook.mjs'), 'utf8')
    writeFileSync(resolve(dir, '.basalt/hook.mjs'), shim.replace('this is a basalt-ui app', ''))
    const r = await runCheck(dir, 8)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('no routing note')
  })

  it('fails when the hook lets the seeded offender through', async () => {
    const r = await runCheck(makeTree('app', { '.basalt/hook.mjs': 'process.exit(0)\n' }), 8)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('the guard is off')
  })

  it('fails when the bin does not resolve', async () => {
    const r = await runCheck(makeTree('app', { 'node_modules/basalt-ui/bin': null }), 8)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('bin does not exist')
  })

  it('is not required when no root runs lint (profile tokens)', async () => {
    expect((await runCheck(makeTree('tokens'), 8)).status).toBe('pass')
  })
})

describe('the wrapped command fails open with one line', () => {
  const run = (
    dir: string,
    env: Record<string, string | undefined>,
  ): { status: number | null; err: string } => {
    const out = spawnSync('/bin/sh', ['-c', wrappedHook('post-edit')], {
      cwd: dir,
      env,
      input: '{}',
      encoding: 'utf8',
    })
    return { status: out.status, err: out.stderr }
  }

  const allowed = (out: { status: number | null; err: string }): void => {
    expect(out.status).toBe(0)
    expect(out.err.trim().split('\n')).toHaveLength(1)
    expect(out.err).toContain('basalt hook: the shim did not run')
    expect(out.err).toContain('the edit is allowed')
  }

  it('a missing shim file allows the edit with the fix', () => {
    const dir = makeTree('app', { '.basalt/hook.mjs': null })
    allowed(run(dir, { PATH: process.env['PATH'], CLAUDE_PROJECT_DIR: dir }))
  })

  it('a missing node allows the edit with the fix', () => {
    const dir = makeTree('app')
    allowed(run(dir, { PATH: '/nonexistent', CLAUDE_PROJECT_DIR: dir }))
  })

  it('an unset CLAUDE_PROJECT_DIR allows the edit with the fix', () => {
    const dir = makeTree('app')
    allowed(run(dir, { PATH: process.env['PATH'] }))
  })
})

describe('check 9: the formatter fence', () => {
  it('passes when oxfmt skips .basalt/, the presets and the managed agent paths', async () => {
    const dir = makeTree('app')
    const r = await runCheck(dir, 9)
    expect(r.status).toBe('pass')
    expect(existsSync(resolve(dir, '.basalt/basalt-doctor-probe.json'))).toBe(false)
  })

  it('fails when .claude/** is not ignored', async () => {
    const config = {
      ignorePatterns: ['.basalt/**', '.oxlintrc.basalt.json', '.stylelintrc.basalt.json'],
    }
    const r = await runCheck(makeTree('app', { '.oxfmtrc.json': JSON.stringify(config) }), 9)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('.claude/rules/ is not in the formatter ignore list')
  })

  it('fails when .stylelintrc.basalt.json is not ignored (the one the brief names)', async () => {
    const config = { ignorePatterns: ['.basalt/**', '.claude/**', '.oxlintrc.basalt.json'] }
    const r = await runCheck(makeTree('app', { '.oxfmtrc.json': JSON.stringify(config) }), 9)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('.stylelintrc.basalt.json is not in the formatter ignore list')
  })

  it('is SKIPPED when oxfmt does not resolve before Bun 1.5', async () => {
    const r = await runCheck(makeTree('app', { 'node_modules/.bin/oxfmt': null }), 9)
    expect(r.status).toBe('skipped')
  })

  it.skipIf(!bunLints())('asks `bun fmt` on Bun 1.5, with no oxfmt installed', async () => {
    const config = { ignorePatterns: ['.basalt/**', '.claude/**', '.oxlintrc.basalt.json'] }
    const dir = makeTree('app', {
      'node_modules/.bin/oxfmt': null,
      '.oxfmtrc.json': JSON.stringify(config),
    })
    const r = await runCheck(dir, 9, { bunVersion: bunVersion() })
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('.stylelintrc.basalt.json is not in the formatter ignore list')
  })
})
