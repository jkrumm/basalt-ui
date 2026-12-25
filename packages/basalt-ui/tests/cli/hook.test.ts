/**
 * The managed shim, black-box: `node .basalt/hook.mjs <event>` in scratch repos copied from
 * `test/fixtures/hook/`, the way Claude Code runs it (event JSON on stdin, `CLAUDE_PROJECT_DIR`
 * set, any cwd). The preset is a stand-in (native `no-console`): the rules are proven elsewhere,
 * this proves the loop: a finding reaches exit 2 from any directory, Stop blocks once per session,
 * and every way the shim can fail exits 2 with a line naming the fix.
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { spawnSync } from 'node:child_process'
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { LINTABLE } from '../../src/lint/lintable'

const PKG = fileURLToPath(new URL('../../', import.meta.url))
const FIXTURES = join(PKG, 'test/fixtures/hook')
const OXLINT = resolve(PKG, '../../node_modules/.bin/oxlint')
const SHIM = readFileSync(join(PKG, 'agent/templates/hook.mjs.tpl'), 'utf8')
/** Runs this checkout's CLI, and leaves one character per start beside itself (`starts`). */
const BIN_STUB = `#!/usr/bin/env bun
import { appendFileSync } from 'node:fs'
import { run } from '${join(PKG, 'src/cli/index.ts')}'
appendFileSync(import.meta.dir + '/starts', '.')
process.exit(await run(process.argv.slice(2)))
`
const FINDING = /\S+:\d+ eslint\/no-console: /

const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

type Tree = { root: string; bin: string; tmp: string }

/** A scratch repo of a fixture tree, with the shim, a stub bin that runs this checkout, and oxlint. */
function tree(name: 'single' | 'workspace'): Tree {
  const root = mkdtempSync(join(tmpdir(), 'basalt-hook-'))
  dirs.push(root)
  cpSync(join(FIXTURES, name), root, { recursive: true })
  spawnSync('git', ['init', '-q'], { cwd: root })
  spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'add', '-A'], { cwd: root })
  spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base'], {
    cwd: root,
  })
  writeFileSync(join(root, '.basalt/hook.mjs'), SHIM)
  // The isolated linker puts the bin beside the dependent package, not at the root.
  const pkgDir = name === 'workspace' ? join(root, 'apps/dash') : root
  const bin = join(pkgDir, 'node_modules/.bin/basalt-ui')
  mkdirSync(dirname(bin), { recursive: true })
  writeFileSync(bin, BIN_STUB)
  chmodSync(bin, 0o755)
  symlinkSync(OXLINT, join(pkgDir, 'node_modules/.bin/oxlint'))
  const tmp = mkdtempSync(join(tmpdir(), 'basalt-hook-tmp-'))
  dirs.push(tmp)
  return { root, bin, tmp }
}

/** How often the shim started the bin since the last call. */
function starts(t: Tree): number {
  const log = join(dirname(t.bin), 'starts')
  const count = existsSync(log) ? readFileSync(log, 'utf8').length : 0
  rmSync(log, { force: true })
  return count
}

type Call = {
  event: string
  input?: Record<string, unknown>
  cwd?: string
  raw?: string
  env?: Record<string, string>
}

function hook(t: Tree, { event, input = {}, cwd = t.root, raw, env }: Call) {
  const run = spawnSync('node', [join(t.root, '.basalt/hook.mjs'), event], {
    cwd,
    input: raw ?? JSON.stringify({ cwd, ...input }),
    encoding: 'utf8',
    env: { PATH: process.env['PATH'], CLAUDE_PROJECT_DIR: t.root, TMPDIR: t.tmp, ...env },
  })
  return { code: run.status, err: run.stderr }
}

const edit = (file: string, extra: Record<string, unknown> = {}) => ({
  tool_name: 'Write',
  tool_input: { file_path: file, ...extra },
})

function offender(t: Tree, rel: string): string {
  const file = join(t.root, rel)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, 'console.log(1)\n')
  return file
}

describe('post-edit', () => {
  it('returns a finding for a seeded offender, from the root and from a package subdirectory', () => {
    const t = tree('workspace')
    const file = offender(t, 'apps/dash/src/seeded.tsx')
    for (const cwd of [t.root, join(t.root, 'apps/dash'), join(t.root, 'apps/dash/src')]) {
      const out = hook(t, { event: 'post-edit', input: edit(file), cwd })
      expect(out.code).toBe(2)
      expect(out.err).toMatch(FINDING)
      expect(out.err).toContain('apps/dash/src/seeded.tsx:1')
    }
  })

  it('passes a clean file and a file outside every declared root', () => {
    const t = tree('single')
    expect(hook(t, { event: 'post-edit', input: edit(join(t.root, 'src/clean.tsx')) }).code).toBe(0)
    const outside = offender(t, 'scripts/tool.ts')
    expect(hook(t, { event: 'post-edit', input: edit(outside) }).code).toBe(0)
  })

  it('resolves a relative file_path against the event cwd', () => {
    const t = tree('single')
    offender(t, 'src/seeded.tsx')
    const out = hook(t, { event: 'post-edit', input: edit('seeded.tsx'), cwd: join(t.root, 'src') })
    expect(out.code).toBe(2)
    expect(out.err).toContain('src/seeded.tsx:1')
  })

  it('caps what the model reads at ten lines', () => {
    const t = tree('single')
    const lines = Array.from({ length: 25 }, () => 'console.log(1)').join('\n')
    writeFileSync(join(t.root, 'src/many.tsx'), `${lines}\n`)
    const out = hook(t, { event: 'post-edit', input: edit(join(t.root, 'src/many.tsx')) })
    expect(out.code).toBe(2)
    expect(out.err.trimEnd().split('\n')).toHaveLength(11)
    expect(out.err).toContain('…and 15 more')
  })
})

describe('stop', () => {
  it('returns the agent at most once per session_id', () => {
    const t = tree('single')
    offender(t, 'src/seeded.tsx')
    const stop = (session: string, extra: Record<string, unknown> = {}) =>
      hook(t, { event: 'stop', input: { session_id: session, ...extra } })
    expect(stop('a').code).toBe(2)
    expect(stop('a').code).toBe(0)
    expect(stop('b').code).toBe(2)
  })

  it('does not re-engage while a stop hook is active, nor without a session_id', () => {
    const t = tree('single')
    offender(t, 'src/seeded.tsx')
    expect(
      hook(t, { event: 'stop', input: { session_id: 'c', stop_hook_active: true } }).code,
    ).toBe(0)
    expect(hook(t, { event: 'stop' }).code).toBe(0)
  })

  it('passes when nothing changed', () => {
    const t = tree('single')
    expect(hook(t, { event: 'stop', input: { session_id: 'd' } }).code).toBe(0)
  })
})

describe('pre-edit', () => {
  const t = (): Tree => tree('single')
  const denied = (rel: string, extra: Record<string, unknown>, tr = t()) => {
    const out = hook(tr, { event: 'pre-edit', input: edit(join(tr.root, rel), extra) })
    expect(out.code).toBe(2)
    expect(out.err).toContain('basalt hook: denied')
  }

  it('denies .basalt/**, managed .claude paths and the presets', () => {
    denied('.basalt/budget.json', { content: '{}' })
    denied('.basalt/hook.mjs', { content: '' })
    denied('.claude/rules/basalt-tokens.md', { content: '# x' })
    denied('.claude/skills/basalt-design/SKILL.md', { content: '# x' })
    denied('.oxlintrc.basalt.json', { content: '{}' })
    denied('.stylelintrc.basalt.json', { content: '{}' })
  })

  it('denies a settings.json write that removes a basalt entry, and allows one that adds a foreign entry', () => {
    const tr = t()
    const file = join(tr.root, '.claude/settings.json')
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(
      file,
      '{"hooks":{"Stop":[{"hooks":[{"type":"command","command":"node \\".basalt/hook.mjs\\" stop"}]}]}}\n',
    )
    const removed = hook(tr, {
      event: 'pre-edit',
      input: edit(file, { content: '{"hooks":{}}\n' }),
    })
    expect(removed.code).toBe(2)
    expect(removed.err).toContain('removes a basalt hook entry')
    const added = hook(tr, {
      event: 'pre-edit',
      input: edit(file, {
        old_string: '"hooks":{"Stop"',
        new_string: '"permissions":{},"hooks":{"Stop"',
      }),
    })
    expect(added.code).toBe(0)
  })

  it('denies a managed id added to the consumer lint config, and allows another edit of it', () => {
    const tr = t()
    const rules = '{"extends":["./.oxlintrc.basalt.json"],"rules":{"basalt/color-literal":"off"}}'
    denied('.oxlintrc.json', { content: rules }, tr)
    const ok = hook(tr, {
      event: 'pre-edit',
      input: edit(join(tr.root, '.oxlintrc.json'), {
        content: '{"extends":["./.oxlintrc.basalt.json"],"rules":{"no-var":"error"}}',
      }),
    })
    expect(ok.code).toBe(0)
  })

  it('lets an agent add a bespoke directory to the manifest and refuses an edit of managed', () => {
    const tr = t()
    const file = join(tr.root, '.basalt/manifest.json')
    const manifest = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
    const write = (next: Record<string, unknown>) =>
      hook(tr, { event: 'pre-edit', input: edit(file, { content: JSON.stringify(next, null, 2) }) })
    expect(write({ ...manifest, bespoke: ['src/table'] }).code).toBe(0)
    expect(
      write({ ...manifest, tokens: [{ out: 'src/t.css', format: 'css', flags: [] }] }).code,
    ).toBe(0)
    expect(write({ ...manifest, profile: 'parts' }).code).toBe(0)
    const managed = write({ ...manifest, managed: {} })
    expect(managed.code).toBe(2)
    expect(managed.err).toContain('keys managed are written by basalt-ui')
    for (const key of ['version', 'ejected', 'sibling', 'format']) {
      expect(
        write({ ...manifest, [key]: key === 'ejected' ? { x: {} } : 'basalt-v3-x' }).code,
      ).toBe(2)
    }
    expect(write({ ...manifest, bespoke: ['*'] }).err).toContain('bespoke')
    const partial = hook(tr, {
      event: 'pre-edit',
      input: edit(file, {
        old_string: '"deepRender": []',
        new_string: '"deepRender": ["src/stage.ts"]',
      }),
    })
    expect(partial.code).toBe(0)
  })

  it('allows an ordinary source edit', () => {
    const tr = t()
    const out = hook(tr, {
      event: 'pre-edit',
      input: edit(join(tr.root, 'src/a.tsx'), { content: 'x' }),
    })
    expect(out.code).toBe(0)
  })
})

describe('a shim that cannot run the bin allows the edit, with one line naming the fix', () => {
  const fixed =
    /Install the dependencies, then run basalt-ui doctor|Run \w+ install, then basalt-ui doctor/

  it('a missing bin', () => {
    const t = tree('workspace')
    rmSync(join(t.root, 'apps/dash/node_modules/.bin/basalt-ui'))
    const out = hook(t, {
      event: 'post-edit',
      input: edit(join(t.root, 'apps/dash/src/clean.tsx')),
    })
    expect(out.code).toBe(0)
    expect(out.err.trim().split('\n')).toHaveLength(1)
    expect(out.err).toMatch(fixed)
  })

  it('a thrown error in the bin', () => {
    const t = tree('single')
    writeFileSync(t.bin, '#!/usr/bin/env bun\nthrow new Error("boom")\n')
    const out = hook(t, { event: 'post-edit', input: edit(join(t.root, 'src/clean.tsx')) })
    expect(out.code).toBe(0)
    expect(out.err).toMatch(fixed)
  })

  it('an unknown event', () => {
    const out = hook(tree('single'), { event: 'sideways' })
    expect(out.code).toBe(2)
    expect(out.err).toContain('unknown event "sideways"')
    expect(out.err).toMatch(fixed)
  })

  it('an event that is not JSON blocks (the bin ran); a missing manifest allows', () => {
    const t = tree('single')
    const bad = hook(t, { event: 'post-edit', raw: 'not json' })
    expect(bad.code).toBe(2)
    expect(bad.err).toMatch(fixed)
    rmSync(join(t.root, '.basalt/manifest.json'))
    for (const rel of ['.basalt/budget.json', '.claude/settings.json']) {
      const none = hook(t, { event: 'pre-edit', input: edit(join(t.root, rel)) })
      expect(none.code).toBe(0)
      expect(none.err).toMatch(fixed)
    }
  })

  it('allows every edit, and Stop, when the bin is missing (no Bun, no install)', () => {
    const t = tree('single')
    rmSync(t.bin)
    const guarded = hook(t, { event: 'pre-edit', input: edit(join(t.root, 'src/a.tsx')) })
    expect(guarded.code).toBe(0)
    expect(guarded.err).toMatch(fixed)
    const outside = hook(t, { event: 'pre-edit', input: edit(join(t.root, 'scripts/tool.ts')) })
    expect(outside.code).toBe(0)
    expect(outside.err).toMatch(fixed)
    expect(hook(t, { event: 'stop', input: { session_id: 'e' } }).code).toBe(0)
  })

  it('an unknown flag under --hook exits 2, not 1', () => {
    const t = tree('single')
    const run = spawnSync(t.bin, ['lint', '--hook', 'post-edit', '--bogus'], {
      cwd: t.root,
      input: '{}',
      encoding: 'utf8',
    })
    expect(run.status).toBe(2)
    expect(run.stderr).toContain('--bogus')
  })
})

describe('the Stop counter', () => {
  it('lives in the notes directory, not loose in TMPDIR, and a counter older than a week goes', () => {
    const t = tree('single')
    const file = offender(t, 'src/a.tsx')
    const stop = (session: string) =>
      hook(t, { event: 'stop', input: { session_id: session, ...edit(file) } })
    expect(stop('first').code).toBe(2)
    expect(readdirSync(t.tmp).filter((name) => name.startsWith('basalt-stop-'))).toEqual([])
    const [dir] = readdirSync(t.tmp).filter((name) => name.startsWith('basalt-notes-'))
    const markers = join(t.tmp, dir!)
    const [counter] = readdirSync(markers)
    expect(counter).toMatch(/^[0-9a-f]{40}$/)
    const old = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000)
    utimesSync(join(markers, counter!), old, old)
    writeFileSync(join(markers, 'kept.txt'), '')
    hook(t, { event: 'post-edit', input: { session_id: 'second', ...edit(file) } })
    expect(readdirSync(markers)).not.toContain(counter!)
    expect(readdirSync(markers)).toContain('kept.txt')
  })
})

describe('the once-per-session markers', () => {
  it('sit in one directory, and a marker older than a week goes with the next one', () => {
    const t = tree('single')
    const file = offender(t, 'src/a.tsx')
    const say = (session: string) =>
      hook(t, { event: 'post-edit', input: { session_id: session, ...edit(file) } })
    say('first')
    const [dir] = readdirSync(t.tmp).filter((name) => name.startsWith('basalt-notes-'))
    const markers = join(t.tmp, dir!)
    const [first] = readdirSync(markers)
    writeFileSync(join(markers, 'kept.txt'), '')
    const old = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000)
    for (const name of [first!, 'kept.txt']) utimesSync(join(markers, name), old, old)
    say('second')
    const left = readdirSync(markers)
    expect(left).not.toContain(first!)
    expect(left).toContain('kept.txt')
    expect(left.length).toBe(2)
  })
})

describe('an edit no file of which can hold a finding starts no bin', () => {
  const run = (t: Tree, event: string, file: string, extra: Record<string, unknown> = {}) => {
    const out = hook(t, { event, input: edit(file, extra) })
    return { ...out, starts: starts(t) }
  }
  const patch = (t: Tree, event: string, ...headers: string[]) => {
    const command = ['*** Begin Patch', ...headers, '*** End Patch', ''].join('\n')
    const out = hook(t, { event, input: { tool_name: 'apply_patch', tool_input: { command } } })
    return { ...out, starts: starts(t) }
  }
  const quiet = { code: 0, err: '', starts: 0 }

  it('skips a file that is not lintable, outside the install, or under no root', () => {
    const t = tree('single')
    const elsewhere = tree('single')
    for (const event of ['pre-edit', 'post-edit']) {
      expect(run(t, event, join(t.root, 'src/notes.md'))).toEqual(quiet)
      expect(run(t, event, offender(elsewhere, 'src/a.tsx'))).toEqual(quiet)
      expect(run(t, event, offender(t, 'scripts/tool.ts'))).toEqual(quiet)
      expect(run(t, event, offender(t, 'src-old/tool.ts'))).toEqual(quiet)
    }
  })

  it('asks the bin about a lintable file under a root, also through a symlink into the install', () => {
    const t = tree('single')
    const file = offender(t, 'src/a.tsx')
    expect(run(t, 'pre-edit', file)).toMatchObject({ code: 0, starts: 1 })
    const link = join(t.tmp, 'link')
    symlinkSync(t.root, link)
    expect(run(t, 'post-edit', join(link, 'src/a.tsx'))).toMatchObject({ code: 2, starts: 1 })
  })

  it('asks before an edit of a dot path or a managed file, whatever its extension', () => {
    const t = tree('single')
    const manifest = join(t.root, '.basalt/manifest.json')
    const read = JSON.parse(readFileSync(manifest, 'utf8')) as object
    writeFileSync(manifest, JSON.stringify({ ...read, managed: { 'docs/owned.md': '0' } }))
    const rules = { content: '{"rules":{"basalt/color-literal":"off"}}' }
    expect(run(t, 'pre-edit', join(t.root, '.oxlintrc.json'), rules)).toMatchObject({
      code: 2,
      starts: 1,
    })
    const owned = join(t.root, 'docs/owned.md')
    expect(run(t, 'pre-edit', owned, { content: 'x' })).toMatchObject({ code: 2, starts: 1 })
    expect(run(t, 'post-edit', owned)).toEqual(quiet)
  })

  it('does not count a dot folder above the install', () => {
    const t = tree('single')
    const root = join(t.tmp, '.worktrees/app')
    cpSync(t.root, root, { recursive: true })
    const moved = { ...t, root, bin: join(root, 'node_modules/.bin/basalt-ui') }
    expect(run(moved, 'pre-edit', join(root, 'notes.md'))).toEqual(quiet)
    expect(run(moved, 'pre-edit', join(root, 'src/a.tsx'))).toMatchObject({ code: 0, starts: 1 })
  })

  it('skips a patch only when every file qualifies and none is deleted', () => {
    const t = tree('single')
    offender(t, 'src/a.tsx')
    const md = '*** Add File: notes.md'
    expect(patch(t, 'pre-edit', md, '*** Add File: docs/more.md')).toEqual(quiet)
    expect(patch(t, 'post-edit', md, '*** Update File: src/a.tsx')).toMatchObject({
      code: 2,
      starts: 1,
    })
    const gone = patch(t, 'pre-edit', md, '*** Delete File: .claude/rules/basalt-tokens.md')
    expect(gone).toMatchObject({ code: 2, starts: 1 })
    expect(gone.err).toContain('basalt hook: denied')
  })

  it('asks the bin when the event names no file, or BASALT_CWD moves the install', () => {
    const t = tree('single')
    for (const input of [{}, edit(''), { tool_input: { command: 'ls' } }]) {
      expect(hook(t, { event: 'pre-edit', input }).code).toBe(0)
      expect(starts(t)).toBe(1)
    }
    const env = { BASALT_CWD: t.root }
    hook(t, { event: 'post-edit', input: edit(join(t.root, 'notes.md')), env })
    expect(starts(t)).toBe(1)
  })
})

describe('a stop with no changed lintable file starts no bin', () => {
  const stop = (t: Tree, env?: Record<string, string>) => {
    const input = { session_id: `stop-${t.root}` }
    const out = hook(t, { event: 'stop', input, ...(env === undefined ? {} : { env }) })
    return { ...out, starts: starts(t) }
  }
  const quiet = { code: 0, err: '', starts: 0 }

  it('skips a clean tree, and one whose changes are not lintable or under no root', () => {
    const t = tree('single')
    expect(stop(t)).toEqual(quiet)
    writeFileSync(join(t.root, 'src/notes.md'), 'x\n')
    offender(t, 'scripts/tool.ts')
    expect(stop(t)).toEqual(quiet)
  })

  it('asks the bin about a changed, an untracked and a renamed file, which still blocks once', () => {
    const seeds: ((t: Tree) => void)[] = [
      (t) => void offender(t, 'src/clean.tsx'),
      (t) => void offender(t, 'src/new/deep.tsx'),
    ]
    for (const seed of seeds) {
      const t = tree('single')
      seed(t)
      const first = stop(t)
      expect(first).toMatchObject({ code: 2, starts: 1 })
      expect(first.err).toMatch(FINDING)
      expect(stop(t)).toMatchObject({ code: 0, starts: 1 })
    }
    // Renamed to a name with no lintable extension, only the old name says that a source file changed.
    for (const to of ['src/moved.tsx', 'src/moved.txt']) {
      const t = tree('single')
      spawnSync('git', ['mv', 'src/clean.tsx', to], { cwd: t.root })
      expect(stop(t)).toMatchObject({ code: 0, starts: 1 })
    }
  })

  it('finds a change of an install below the repository root', () => {
    const t = tree('single')
    const root = join(t.root, 'apps/web')
    for (const dir of ['.basalt', 'src', 'node_modules']) {
      cpSync(join(t.root, dir), join(root, dir), { recursive: true })
    }
    spawnSync('git', ['add', 'apps/web/src', 'apps/web/.basalt'], { cwd: t.root })
    const user = ['-c', 'user.name=t', '-c', 'user.email=t@t']
    spawnSync('git', [...user, 'commit', '-qm', 'web'], { cwd: t.root })
    const web = { ...t, root, bin: join(root, 'node_modules/.bin/basalt-ui') }
    expect(stop(web)).toEqual(quiet)
    offender(web, 'src/clean.tsx')
    expect(stop(web).starts).toBe(1)
  })

  it('asks the bin where git fails, or BASALT_CWD moves the install', () => {
    const t = tree('single')
    expect(stop(t, { BASALT_CWD: t.root }).starts).toBe(1)
    rmSync(join(t.root, '.git'), { recursive: true })
    expect(stop(t)).toMatchObject({ code: 2, starts: 1 })
  })
})

describe('the shim', () => {
  it('carries the extensions and the root rule of the CLI', () => {
    expect(SHIM).toContain(`const LINTABLE = ${String(LINTABLE)}\n`)
    const rule = /=> (\w+)\.some\((.+)\)\n/.exec(SHIM.slice(SHIM.indexOf('const inRoots = ')))?.[2]
    const cli = /project\.roots\.some\(\(\[r\]\) => (.+)\)\n/.exec(
      readFileSync(join(PKG, 'src/cli/lint/engine.ts'), 'utf8'),
    )?.[1]
    expect(cli).toBeDefined()
    expect(rule).toBe(`(r) => ${cli}`)
  })

  it('is at most 290 lines and runs the local bin, never bunx', () => {
    // It runs when nothing else can (no bin, no runtime), so it stays small enough to read whole. The cap
    // was 250 until the shim took the tests that answer an event without the bin (Issue 10747).
    expect(SHIM.trimEnd().split('\n').length).toBeLessThanOrEqual(290)
    expect(SHIM).toContain('node_modules/.bin/basalt-ui')
    expect(SHIM).not.toMatch(/\b(?:bunx|npx)\b/)
    expect(existsSync(OXLINT)).toBe(true)
  })
})
