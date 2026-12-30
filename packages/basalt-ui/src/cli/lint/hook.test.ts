/**
 * The post-edit/stop split: a finding an unfinished multi-edit change produces (an unused import or
 * binding, a JSX name whose import is still to come) is held to the stop hook, which lints the final
 * state; every other finding blocks at post-edit as before. The sequence is replayed the way the
 * trial wrote it: the import first, its use second.
 *
 * It runs the CLI as a process (the hook's shim, which imports src/cli/index.ts), so it is the test of
 * src/cli/lint: naming that folder here is what makes `scripts/unit-select.ts` run it on a change to
 * a file there, since no import leads from this file to the lint command.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'bun:test'
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import { loadProject, scan } from './engine'
import type { Project } from './engine'
import { HELD_TO_STOP, runHookEvent } from './hook'

const PACKAGE = resolve(import.meta.dirname, '../../..')
const FIXTURE = resolve(PACKAGE, 'test/fixtures/hook/single')
const OXLINT = resolve(PACKAGE, '../../node_modules/.bin/oxlint')
const PLUGIN = resolve(PACKAGE, 'src/lint/index.ts')

const dirs: string[] = []
let pluginDir = ''

beforeAll(async () => {
  pluginDir = mkdtempSync(join(tmpdir(), 'basalt-hook-plugin-'))
  const build = await Bun.build({
    entrypoints: [PLUGIN],
    outdir: pluginDir,
    target: 'node',
    format: 'esm',
    naming: 'basalt-plugin.mjs',
  })
  if (!build.success) throw new Error('the basalt plugin did not bundle')
})

afterAll(() => rmSync(pluginDir, { recursive: true, force: true }))

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

const git = (dir: string, ...args: string[]): void => {
  spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: dir })
}

function write(root: string, files: Record<string, string>): void {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
}

/** The fixture as a git repo with oxlint and the basalt plugin, plus `files` as the change under way. */
function app(files: Record<string, string>, harnesses?: readonly string[]): string {
  const root = mkdtempSync(join(tmpdir(), 'basalt-hook-'))
  dirs.push(root)
  cpSync(FIXTURE, root, { recursive: true })
  mkdirSync(join(root, 'node_modules/.bin'), { recursive: true })
  symlinkSync(OXLINT, join(root, 'node_modules/.bin/oxlint'))
  writeFileSync(
    join(root, '.oxlintrc.basalt.json'),
    JSON.stringify({
      plugins: ['react', 'typescript'],
      jsPlugins: [join(pluginDir, 'basalt-plugin.mjs')],
      rules: {
        'no-unused-vars': 'error',
        'react/jsx-no-undef': 'error',
        'basalt/color-literal': 'error',
      },
    }),
  )
  if (harnesses !== undefined) {
    const path = join(root, '.basalt/manifest.json')
    const manifest = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
    writeFileSync(path, JSON.stringify({ ...manifest, harnesses }))
  }
  git(root, 'init', '-q')
  git(root, 'add', '-A')
  git(root, 'commit', '-qm', 'base')
  write(root, files)
  return root
}

function project(root: string): Project {
  const read = loadProject(root)
  if ('error' in read) throw new Error(read.error)
  return read
}

/** The ids `scan` reports for one file, before any hook filter. */
const ids = (root: string, file: string): string[] =>
  scan(project(root), [file]).map((finding) => finding.id)

/** One hook run, its exit code and the text the model would see. */
function hook(
  root: string,
  event: 'post-edit' | 'stop',
  file: string,
  session: string,
): { code: number; err: string } {
  const saved = console.error
  let err = ''
  console.error = (...args: unknown[]) => void (err += `${args.join(' ')}\n`)
  try {
    const code = runHookEvent(event, project(root), {
      cwd: root,
      session_id: session,
      stop_hook_active: false,
      tool_input: { file_path: join(root, file) },
    })
    return { code, err }
  } finally {
    console.error = saved
  }
}

describe('post-edit holds an unfinished multi-edit change to stop', () => {
  it('holds the three kinds an unfinished edit produces', () => {
    expect([...HELD_TO_STOP]).toEqual([
      'eslint/no-unused-vars',
      'eslint/no-undef',
      'react/jsx-no-undef',
    ])
  })

  it('an import added before its use does not block, and the final state is clean at stop', () => {
    const root = app({
      'src/helper.ts': 'export const helper = (): number => 1\n',
      'src/a.tsx': "import { helper } from './helper'\n\nexport const a = 1\n",
    })
    expect(ids(root, 'src/a.tsx')).toEqual(['eslint/no-unused-vars'])
    expect(hook(root, 'post-edit', 'src/a.tsx', 'import-first')).toEqual({ code: 0, err: '' })

    writeFileSync(
      join(root, 'src/a.tsx'),
      "import { helper } from './helper'\n\nexport const a = helper()\n",
    )
    expect(hook(root, 'post-edit', 'src/a.tsx', 'import-first')).toEqual({ code: 0, err: '' })
    expect(hook(root, 'stop', 'src/a.tsx', 'import-first')).toEqual({ code: 0, err: '' })
  })

  it('a JSX name written before its import does not block', () => {
    const root = app({
      'src/card.tsx': 'export const Card = () => <div />\n',
      'src/b.tsx': 'export const b = () => <Card />\n',
    })
    expect(ids(root, 'src/b.tsx')).toEqual(['react/jsx-no-undef'])
    expect(hook(root, 'post-edit', 'src/b.tsx', 'use-first')).toEqual({ code: 0, err: '' })

    writeFileSync(
      join(root, 'src/b.tsx'),
      "import { Card } from './card'\n\nexport const b = () => <Card />\n",
    )
    expect(hook(root, 'post-edit', 'src/b.tsx', 'use-first')).toEqual({ code: 0, err: '' })
    expect(hook(root, 'stop', 'src/b.tsx', 'use-first')).toEqual({ code: 0, err: '' })
  })

  it('blocks at post-edit where the harness has no stop event', () => {
    const root = app(
      {
        'src/helper.ts': 'export const helper = (): number => 1\n',
        'src/a.tsx': "import { helper } from './helper'\n\nexport const a = 1\n",
      },
      ['opencode'],
    )
    const out = hook(root, 'post-edit', 'src/a.tsx', 'no-stop')
    expect(out.code).toBe(2)
    expect(out.err).toContain('eslint/no-unused-vars')
  })

  it('never blocks on a rule in its first release, at post-edit or stop', () => {
    const root = app({ 'src/quiet.tsx': 'export const a = <div onClick={() => {}} />\n' })
    const preset = join(root, '.oxlintrc.basalt.json')
    const config = JSON.parse(readFileSync(preset, 'utf8')) as { rules: Record<string, string> }
    config.rules['basalt/inert-control'] = 'warn'
    writeFileSync(preset, JSON.stringify(config))
    expect(ids(root, 'src/quiet.tsx')).toEqual(['basalt/inert-control'])
    expect(hook(root, 'post-edit', 'src/quiet.tsx', 'grace')).toEqual({ code: 0, err: '' })
    expect(hook(root, 'stop', 'src/quiet.tsx', 'grace')).toEqual({ code: 0, err: '' })
  })

  it('refuses a seven-word heading and an uppercase tracked label at the level the site preset ships', () => {
    const shipped = JSON.parse(
      readFileSync(resolve(PACKAGE, 'configs/oxlint-site.json'), 'utf8'),
    ) as { rules: Record<string, string> }
    const files = {
      'src/words.ts': "export const HERO = { heading: 'One two three four five six seven' }\n",
      'src/label.tsx': 'export const a = <p className="uppercase tracking-wider">x</p>\n',
    }
    for (const [path, id] of [
      ['src/words.ts', 'basalt/site-copy'],
      ['src/label.tsx', 'basalt/no-eyebrow'],
    ] as const) {
      const root = app(files)
      const preset = join(root, '.oxlintrc.basalt.json')
      const config = JSON.parse(readFileSync(preset, 'utf8')) as { rules: Record<string, string> }
      config.rules[id] = shipped.rules[id] ?? 'off'
      writeFileSync(preset, JSON.stringify(config))
      expect(ids(root, path)).toEqual([id])
      const out = hook(root, 'post-edit', path, `promoted-${id.slice(7)}`)
      expect(out.code).toBe(2)
      expect(out.err).toContain(id)
    }
  })

  it('a seeded real offender still blocks at post-edit', () => {
    const root = app({ 'src/fill.ts': "export const fill = '#ff8800'\n" })
    expect(ids(root, 'src/fill.ts')).toEqual(['basalt/color-literal'])
    const out = hook(root, 'post-edit', 'src/fill.ts', 'offender')
    expect(out.code).toBe(2)
    expect(out.err).toContain('basalt/color-literal')
  })

  it('a mixed edit blocks only on the finding the edit still owns', () => {
    const root = app({
      'src/helper.ts': 'export const helper = (): number => 1\n',
      'src/mixed.tsx':
        "import { helper } from './helper'\n\nexport const fill = '#ff8800'\nexport const a = 1\n",
    })
    expect(ids(root, 'src/mixed.tsx')).toEqual(['eslint/no-unused-vars', 'basalt/color-literal'])
    const out = hook(root, 'post-edit', 'src/mixed.tsx', 'mixed')
    expect(out.code).toBe(2)
    expect(out.err).toContain('basalt/color-literal')
    expect(out.err).not.toContain('eslint/no-unused-vars')
  })

  it('a held finding the change never settles still blocks at stop', () => {
    const root = app({
      'src/left.ts': 'const unused = 1\nexport const left = 2\n',
    })
    expect(ids(root, 'src/left.ts')).toEqual(['eslint/no-unused-vars'])
    expect(hook(root, 'post-edit', 'src/left.ts', 'left-behind')).toEqual({ code: 0, err: '' })
    const out = hook(root, 'stop', 'src/left.ts', 'left-behind')
    expect(out.code).toBe(2)
    expect(out.err).toContain('eslint/no-unused-vars')
  })
})

describe('a git worktree of the app is its own install to the shipped shim', () => {
  const WT = '.claude/worktrees/wt'
  const RAW = 'export const a = <button type="button">Go</button>\n'

  /** The app with a worktree under it, each with its own manifest, shim and (unless left out) bin. */
  function checkout(worktreeInstalled = true): string {
    const root = app({})
    git(root, 'worktree', 'add', '-q', WT)
    for (const dir of worktreeInstalled ? [root, join(root, WT)] : [root]) {
      mkdirSync(join(dir, 'node_modules/.bin'), { recursive: true })
      writeFileSync(
        join(dir, 'node_modules/.bin/basalt-ui'),
        `#!${process.execPath}\nimport { run } from '${resolve(PACKAGE, 'src/cli/index.ts')}'\nprocess.exit(await run(process.argv.slice(2)))\n`,
        { mode: 0o755 },
      )
    }
    for (const dir of [root, join(root, WT)]) {
      write(dir, {
        '.basalt/hook.mjs': readFileSync(join(PACKAGE, 'agent/templates/hook.mjs.tpl'), 'utf8'),
        '.oxlintrc.basalt.json': JSON.stringify({
          plugins: ['react'],
          jsPlugins: [join(pluginDir, 'basalt-plugin.mjs')],
          rules: { 'basalt/primitive-bypass': 'error' },
        }),
      })
    }
    return root
  }

  const shim = (root: string, event: string, session: string, file?: string) =>
    spawnSync('node', [join(root, '.basalt/hook.mjs'), event], {
      input: JSON.stringify({
        cwd: root,
        session_id: session,
        ...(file === undefined ? {} : { tool_input: { file_path: join(root, file) } }),
      }),
      encoding: 'utf8',
    })

  it('hints, lints and stops on the worktree file, and leaves the main checkout as it was', () => {
    const root = checkout()
    const session = `wt-${root}`
    const first = shim(root, 'pre-edit', session, `${WT}/src/page.tsx`)
    expect(first.status).toBe(0)
    expect(first.stdout + first.stderr).toBe('')

    write(root, { [`${WT}/src/page.tsx`]: RAW })
    const post = shim(root, 'post-edit', session, `${WT}/src/page.tsx`)
    expect(post.status).toBe(2)
    expect(post.stderr).toContain(`${WT}/src/page.tsx:1 basalt/primitive-bypass`)
    expect(post.stderr.split('basalt-design skill')).toHaveLength(2)
    const again = shim(root, 'post-edit', session, `${WT}/src/page.tsx`)
    expect(again.stderr).not.toContain('basalt-design skill')

    const stopped = shim(root, 'stop', session)
    expect(stopped.status).toBe(2)
    expect(stopped.stderr).toContain(`${WT}/src/page.tsx:1 basalt/primitive-bypass`)
    expect(shim(root, 'stop', `${session}-other`).status).toBe(0)

    // The main checkout's own file is hinted and linted as before, with its own note.
    expect(shim(root, 'pre-edit', session, 'src/page.tsx').status).toBe(0)
    write(root, { 'src/page.tsx': RAW })
    const main = shim(root, 'post-edit', session, 'src/page.tsx')
    expect(main.status).toBe(2)
    expect(main.stderr).toStartWith('src/page.tsx:1 basalt/primitive-bypass')
    expect(main.stderr.split('basalt-design skill')).toHaveLength(2)
  })

  /** The app's manifest with a root of ".", which covers everything below the app. */
  const rootedAtDot = (root: string): string => {
    const manifest = JSON.parse(readFileSync(join(root, '.basalt/manifest.json'), 'utf8')) as object
    return JSON.stringify({ ...manifest, roots: { '.': 'app' } })
  }

  it('answers a patch that names files of both installs per install', () => {
    const root = checkout()
    // A root of "." covers the worktree too, so the outer bin has to leave its file alone.
    write(root, {
      '.basalt/manifest.json': rootedAtDot(root),
      'src/a.tsx': RAW,
      [`${WT}/src/b.tsx`]: RAW,
    })
    const run = spawnSync('node', [join(root, '.basalt/hook.mjs'), 'post-edit'], {
      input: JSON.stringify({
        cwd: root,
        session_id: `patch-${root}`,
        tool_input: {
          command: `*** Begin Patch\n*** Add File: src/a.tsx\n*** Add File: ${WT}/src/b.tsx\n*** End Patch\n`,
        },
      }),
      encoding: 'utf8',
    })
    expect(run.status).toBe(2)
    expect(run.stderr.match(/basalt\/primitive-bypass/g)).toHaveLength(2)
    expect(run.stderr).toContain(`${WT}/src/b.tsx:1`)
  })

  it('leaves a nested install to itself under a root of ".", at post-edit and stop', () => {
    const root = checkout()
    // An install nested in the same repository: git lists its files as the app's own changes.
    const nested = 'apps/x'
    write(root, {
      '.basalt/manifest.json': rootedAtDot(root),
      [`${nested}/.basalt/manifest.json`]: JSON.stringify({ roots: { src: 'app' } }),
      [`${nested}/src/b.tsx`]: RAW,
    })
    const session = `nested-${root}`
    const post = shim(root, 'post-edit', session, `${nested}/src/b.tsx`)
    const stopped = shim(root, 'stop', session)
    // With no bin of its own the nested install is not linted, so any finding here is the outer one's.
    expect(post.status).toBe(0)
    expect(stopped.stderr).not.toContain('basalt/primitive-bypass')
    // The same stop reports the app's own file, so the silence above is not a broken run.
    write(root, { 'src/own.tsx': RAW })
    expect(shim(root, 'stop', `${session}-own`).stderr).toContain('src/own.tsx:1')
  })

  it('allows an edit in a worktree with no node_modules and says so', () => {
    const root = checkout(false)
    const run = shim(root, 'pre-edit', 'bare', `${WT}/src/page.tsx`)
    expect(run.status).toBe(0)
    expect(run.stderr.trimEnd().split('\n')).toHaveLength(1)
    expect(run.stderr).toContain(`basalt-ui is not installed in ${WT}`)
  })
})
