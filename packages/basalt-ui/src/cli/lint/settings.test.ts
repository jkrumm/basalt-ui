import { afterEach, describe, expect, it } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { wrappedHook } from '../doctor/fixture.test'
import {
  basaltEntries,
  codexHookCommand,
  dropGuardHook,
  hookCommand,
  mergeSettings,
  SHIM,
} from './settings'

const fixture = (name: string): string =>
  readFileSync(
    fileURLToPath(new URL(`../../../test/fixtures/hook/merge/${name}`, import.meta.url)),
    'utf8',
  )

const merged = (text: string | null): string => {
  const out = mergeSettings(text)
  if ('error' in out) throw new Error(out.error)
  return out.text
}

type Settings = { hooks: Record<string, { matcher?: string; hooks: { command: string }[] }[]> }
const entries = (text: string): Settings['hooks'] => (JSON.parse(text) as Settings).hooks
const basaltOf = (text: string, event: string) =>
  (entries(text)[event] ?? []).filter((e) => e.hooks.some((h) => h.command.includes(SHIM)))

describe('dropGuardHook', () => {
  const guard = (command: string) => ({ type: 'command', command })
  const mine = guard('./my-guard.sh')
  const text = (hooks: unknown) => `${JSON.stringify({ model: 'x', hooks }, null, 2)}\n`

  it.each([
    'bunx basalt-ui guard-hook',
    'node_modules/.bin/basalt-ui guard-hook',
    './apps/web/node_modules/.bin/basalt-ui guard-hook',
    '"$CLAUDE_PROJECT_DIR"/node_modules/.bin/basalt-ui guard-hook',
    '"$CLAUDE_PROJECT_DIR/node_modules/.bin/basalt-ui" guard-hook',
  ])('drops %s and every container it leaves empty', (command) => {
    const before = text({ PreToolUse: [{ matcher: 'Write', hooks: [guard(command)] }] })
    expect(JSON.parse(dropGuardHook(before) ?? '')).toEqual({ model: 'x' })
  })

  it('keeps a foreign hook beside it, in the same entry and in another', () => {
    const own = guard('bunx basalt-ui guard-hook')
    const out = dropGuardHook(
      text({ PreToolUse: [{ hooks: [own, mine] }, { hooks: [own] }, { hooks: [mine] }] }),
    )
    expect(JSON.parse(out ?? '')).toEqual({
      model: 'x',
      hooks: { PreToolUse: [{ hooks: [mine] }, { hooks: [mine] }] },
    })
  })

  it.each([
    'bunx basalt-ui guard-hook && ./other.sh',
    'my-basalt-ui guard-hook',
    'bunx basalt-ui lint --hook post-edit',
  ])('leaves %s, a command that is not only the guard', (command) => {
    expect(dropGuardHook(text({ PreToolUse: [{ hooks: [guard(command)] }] }))).toBeNull()
  })

  it('leaves a file that is not JSON', () => {
    expect(dropGuardHook('{ // bunx basalt-ui guard-hook')).toBeNull()
  })
})

describe('mergeSettings', () => {
  it('registers the command text doctor check 8 reads', () => {
    for (const arg of ['post-edit', 'stop', 'pre-edit'])
      expect(hookCommand(arg)).toBe(wrappedHook(arg))
  })

  it('writes the three wrapped entries into a missing file', () => {
    const text = merged(null)
    expect(Object.keys(entries(text))).toEqual(['PostToolUse', 'Stop', 'PreToolUse'])
    for (const event of Object.keys(basaltEntries())) expect(basaltOf(text, event)).toHaveLength(1)
    expect(basaltOf(text, 'Stop')[0]?.hooks[0]?.command).toContain('case $s in 0|2)')
  })

  it('keeps a live-library guard byte-identical and adds the basalt events around it', () => {
    const before = fixture('shutterflow.json')
    const guard = JSON.stringify(entries(before)['PreToolUse']?.[0], null, 2)
    const after = merged(before)
    expect(after).toContain(guard.replaceAll('\n', '\n      '))
    expect(entries(after)['PreToolUse']?.[0]).toEqual(entries(before)['PreToolUse']?.[0])
    expect(basaltOf(after, 'PreToolUse')).toHaveLength(1)
    expect(basaltOf(after, 'PostToolUse')).toHaveLength(1)
  })

  it('leaves every other line of a hand-formatted file untouched (compact arrays, other keys)', () => {
    const before = fixture('rb.json')
    const after = merged(before)
    for (const line of before.split('\n')) expect(after).toContain(line)
    const legacy = entries(after)['PreToolUse']?.[0]?.hooks[0]?.command
    expect(legacy).toBe('bunx basalt-ui guard-hook')
    expect(JSON.parse(after).permissions).toEqual({ allow: ['Bash(bun run:*)'] })
  })

  it('is a no-op the second time, byte for byte', () => {
    for (const name of ['shutterflow.json', 'rb.json', 'tabs.json']) {
      const once = merged(fixture(name))
      expect(merged(once)).toBe(once)
    }
    const fresh = merged(null)
    expect(merged(fresh)).toBe(fresh)
  })

  it('replaces a stale basalt entry in place and keeps its neighbours', () => {
    const stale = JSON.stringify(
      {
        hooks: {
          Stop: [
            { hooks: [{ type: 'command', command: 'make first' }] },
            {
              hooks: [
                { type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.basalt/hook.mjs" stop' },
              ],
            },
            { hooks: [{ type: 'command', command: 'make last' }] },
          ],
        },
      },
      null,
      2,
    )
    const after = merged(stale)
    const stop = entries(after)['Stop'] ?? []
    expect(stop.map((e) => e.hooks[0]?.command.split(' ')[0])).toEqual(['make', '{', 'make'])
    expect(stop[1]?.hooks[0]?.command).toContain('the edit is allowed')
  })

  it('never drops a foreign command that shares an entry with a basalt one', () => {
    const shared = JSON.stringify({
      hooks: {
        Stop: [
          {
            hooks: [
              { type: 'command', command: 'node .basalt/hook.mjs stop' },
              { type: 'command', command: 'make mine' },
            ],
          },
        ],
      },
    })
    const stop = entries(merged(shared))['Stop'] ?? []
    expect(JSON.stringify(stop)).toContain('make mine')
  })

  it("indents with the file's own unit", () => {
    const after = merged(fixture('tabs.json'))
    expect(after).toContain('\n\t\t"PostToolUse": [')
    expect(entries(after)['Stop']?.[0]?.hooks[0]?.command).toBe('make stop-check')
  })

  it('refuses unparseable JSON and a wrong shape, and writes nothing', () => {
    expect(mergeSettings(fixture('broken.json'))).toEqual({
      error: expect.stringContaining('not valid JSON'),
    })
    expect(mergeSettings('[]')).toEqual({ error: expect.stringContaining('not a JSON object') })
    expect(mergeSettings('{"hooks": []}')).toEqual({
      error: expect.stringContaining('"hooks" is not an object'),
    })
    expect(mergeSettings('{"hooks": {"Stop": {}}}')).toEqual({
      error: expect.stringContaining('is not an array'),
    })
  })
})

describe('registered shell hooks', () => {
  const dirs: string[] = []
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
  })
  const tree = (shim?: string): string => {
    const dir = mkdtempSync(join(tmpdir(), 'basalt-command-'))
    dirs.push(dir)
    mkdirSync(join(dir, '.basalt'))
    if (shim !== undefined) writeFileSync(join(dir, SHIM), shim)
    return dir
  }
  const run = (command: string, dir: string, path = process.env['PATH']) =>
    spawnSync('/bin/sh', ['-c', command], {
      cwd: dir,
      env: { PATH: path, CLAUDE_PROJECT_DIR: dir },
      input: JSON.stringify({ session_id: dir }),
      encoding: 'utf8',
    })

  for (const [name, command] of [
    ['Claude', hookCommand],
    ['Codex', codexHookCommand],
  ] as const) {
    it.each(['missing shim', 'missing node'])(
      `${name}: %s reports the allowed edit to the model`,
      (missing) => {
        const dir = tree(missing === 'missing node' ? 'process.exit(0)' : undefined)
        const out = run(
          command('post-edit'),
          dir,
          missing === 'missing node' ? '/nonexistent' : undefined,
        )
        expect(out.status).toBe(0)
        const json = JSON.parse(out.stdout) as {
          hookSpecificOutput: { hookEventName: string; additionalContext: string }
        }
        expect(json.hookSpecificOutput.hookEventName).toBe('PostToolUse')
        expect(json.hookSpecificOutput.additionalContext).toContain('the shim did not run')
        expect(json.hookSpecificOutput.additionalContext).toContain('the edit is allowed')
        expect(out.stderr.trim()).toBe(json.hookSpecificOutput.additionalContext)
      },
    )

    it(`${name}: preserves successful context and blocked findings`, () => {
      const success = tree(
        `process.stdout.write('{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"note"}}'); process.stderr.write('warning')`,
      )
      const out = run(command('post-edit'), success)
      expect(out.status).toBe(0)
      expect(JSON.parse(out.stdout).hookSpecificOutput.additionalContext).toBe('note')
      expect(out.stderr.trim()).toBe('warning')
      const blocked = tree("process.stderr.write('finding'); process.exit(2)")
      const denied = run(command('post-edit'), blocked)
      expect(denied.status).toBe(2)
      expect(denied.stdout).toBe('')
      expect(denied.stderr.trim()).toBe('finding')
    })

    it(`${name}: passes through the shipped shim's fail-open context`, () => {
      const shim = readFileSync(
        new URL('../../../agent/templates/hook.mjs.tpl', import.meta.url),
        'utf8',
      )
      const out = run(command('post-edit'), tree(shim))
      expect(out.status).toBe(0)
      expect(JSON.parse(out.stdout).hookSpecificOutput.additionalContext).toContain(
        'the manifest could not be read',
      )
      expect(out.stderr).toContain('the edit is allowed')
    })

    it.each(['pre-edit', 'stop'])(
      `${name}: %s still fails open without post-edit JSON`,
      (event) => {
        const out = run(command(event), tree())
        expect(out.status).toBe(0)
        expect(out.stdout).toBe('')
        expect(out.stderr).toContain('the shim did not run')
      },
    )
  }
})
