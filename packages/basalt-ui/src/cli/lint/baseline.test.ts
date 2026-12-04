/**
 * The adoption baseline on the real app preset: `lint --baseline` records what is there once, a run
 * reports only what goes above a count, a fixed finding has to be given up, and the count never
 * rises. Needs the built plugin (dist).
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { shippedPresetText } from '../../../scripts/shipped-preset'
import { renderStylelintConfig } from '../../lint/stylelint/render'
import { run } from '../index'
import { applyBaseline, countFindings, lowerBaseline } from './baseline'
import { runHookEvent } from './hook'
import { loadProject, runStylelint } from './engine'

const PKG = fileURLToPath(new URL('../../../', import.meta.url))
const OXLINT = join(PKG, '../../node_modules/.bin/oxlint')
const STYLELINT = join(PKG, 'node_modules/.bin/stylelint')
const FILE = '.basalt/baseline.json'
const ONE = "export const A = '#ff0000'\n"
const TWO = `${ONE}export const B = '#00ff00'\n`

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function put(dir: string, rel: string, text: string): void {
  mkdirSync(dirname(join(dir, rel)), { recursive: true })
  writeFileSync(join(dir, rel), text)
}

function app(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'basalt-baseline-'))
  dirs.push(dir)
  spawnSync('git', ['init', '-q'], { cwd: dir })
  put(dir, 'package.json', '{"name":"app","private":true}\n')
  put(
    dir,
    '.basalt/manifest.json',
    JSON.stringify({ format: 1, profile: 'app', version: '3.0.0', roots: { src: 'app' } }),
  )
  put(
    dir,
    '.basalt/budget.json',
    JSON.stringify({ format: 2, ejects: 3, adopted: 0, profileFloor: 'app', raises: [] }),
  )
  mkdirSync(join(dir, 'node_modules/@shadcn'), { recursive: true })
  mkdirSync(join(dir, 'node_modules/.bin'))
  symlinkSync(PKG, join(dir, 'node_modules/basalt-ui'))
  symlinkSync(join(PKG, 'node_modules/@shadcn/lint'), join(dir, 'node_modules/@shadcn/lint'))
  symlinkSync(OXLINT, join(dir, 'node_modules/.bin/oxlint'))
  put(dir, '.oxlintrc.json', shippedPresetText('app'))
  for (const [rel, text] of Object.entries(files)) put(dir, rel, text)
  return dir
}

async function capture(
  call: () => number | Promise<number>,
): Promise<{ code: number; log: string }> {
  const saved = { log: console.log, error: console.error }
  let log = ''
  console.log = console.error = (...args: unknown[]) => void (log += `${args.join(' ')}\n`)
  try {
    return { code: await call(), log }
  } finally {
    console.log = saved.log
    console.error = saved.error
  }
}

const lint = (dir: string, ...flags: string[]) => capture(() => run(['lint', ...flags], dir))
const read = (dir: string): unknown => JSON.parse(readFileSync(join(dir, FILE), 'utf8'))

describe('lint --baseline', () => {
  it('records the findings once and holds them', async () => {
    const dir = app({ 'src/old.ts': TWO })
    expect((await lint(dir)).code).toBe(1)
    const first = await lint(dir, '--baseline')
    expect(first.code, first.log).toBe(0)
    expect(read(dir)).toEqual({ 'src/old.ts': { 'basalt/color-literal': 2 } })
    const held = await lint(dir)
    expect(held.code, held.log).toBe(0)
    expect(held.log).toContain('2 findings held')
    const again = await lint(dir, '--baseline')
    expect(again.code).toBe(1)
    expect(again.log).toContain('only goes down')
  })

  it('reports every finding of a rule above its count, and a new file in full', async () => {
    const dir = app({ 'src/old.ts': ONE })
    await lint(dir, '--baseline')
    put(dir, 'src/old.ts', TWO)
    put(dir, 'src/new.ts', ONE)
    const out = await lint(dir)
    expect(out.code).toBe(1)
    expect(out.log).toContain('src/old.ts:1 basalt/color-literal')
    expect(out.log).toContain('src/old.ts:2 basalt/color-literal')
    expect(out.log).toContain('(2 in this file, 1 baselined)')
    expect(out.log).toContain('src/new.ts:1 basalt/color-literal')
    // --stats never raises
    await lint(dir, '--stats')
    expect(read(dir)).toEqual({ 'src/old.ts': { 'basalt/color-literal': 1 } })
  })

  it('fails a full lint on slack until --stats lowers the file, and removes an empty one', async () => {
    const dir = app({ 'src/old.ts': TWO })
    await lint(dir, '--baseline')
    put(dir, 'src/old.ts', ONE)
    expect((await lint(dir, '--file', 'src/old.ts')).code).toBe(0)
    const slack = await lint(dir)
    expect(slack.code).toBe(1)
    expect(slack.log).toContain('holds 1 finding more than is left')
    expect((await lint(dir, '--stats')).log).toContain(`${FILE}: lowered`)
    expect(read(dir)).toEqual({ 'src/old.ts': { 'basalt/color-literal': 1 } })
    expect((await lint(dir)).code).toBe(0)
    put(dir, 'src/old.ts', 'export const A = 1\n')
    await lint(dir, '--stats')
    expect(existsSync(join(dir, FILE))).toBe(false)
  })

  it('follows a renamed file with --stats --rename, the total unchanged', async () => {
    const dir = app({ 'src/a.ts': TWO })
    await lint(dir, '--baseline')
    rmSync(join(dir, 'src/a.ts'))
    put(dir, 'src/b.ts', TWO)
    expect((await lint(dir)).code).toBe(1)
    const moved = await lint(dir, '--stats', '--rename', 'src/a.ts=src/b.ts')
    expect(moved.code, moved.log).toBe(0)
    expect(moved.log).toContain(`${FILE}: lowered`)
    expect(read(dir)).toEqual({ 'src/b.ts': { 'basalt/color-literal': 2 } })
    const after = await lint(dir)
    expect(after.code, after.log).toBe(0)
    expect(after.log).toContain('2 findings held')
  })

  it('never raises on a rename: a grown file reports, a shrunk one is lowered', async () => {
    const dir = app({ 'src/a.ts': ONE, 'src/c.ts': TWO })
    await lint(dir, '--baseline')
    rmSync(join(dir, 'src/a.ts'))
    rmSync(join(dir, 'src/c.ts'))
    put(dir, 'src/b.ts', TWO)
    put(dir, 'src/d.ts', ONE)
    const out = await lint(
      dir,
      '--stats',
      '--rename',
      'src/a.ts=src/b.ts',
      '--rename',
      'src/c.ts=src/d.ts',
    )
    expect(out.code).toBe(0)
    expect(out.log).toContain('src/b.ts:1 basalt/color-literal')
    expect(read(dir)).toEqual({
      'src/b.ts': { 'basalt/color-literal': 1 },
      'src/d.ts': { 'basalt/color-literal': 1 },
    })
  })

  it('refuses a rename that would copy or merge counts, or has no baseline entry', async () => {
    const dir = app({ 'src/a.ts': ONE, 'src/e.ts': ONE })
    await lint(dir, '--baseline')
    const before = readFileSync(join(dir, FILE), 'utf8')
    put(dir, 'src/b.ts', ONE)
    const copy = await lint(dir, '--stats', '--rename', 'src/a.ts=src/b.ts')
    expect(copy.code).toBe(1)
    expect(copy.log).toContain('src/a.ts still exists')
    rmSync(join(dir, 'src/a.ts'))
    const merge = await lint(dir, '--stats', '--rename', 'src/a.ts=src/e.ts')
    expect(merge.log).toContain('src/e.ts already holds counts')
    const none = await lint(dir, '--stats', '--rename', 'src/x.ts=src/b.ts')
    expect(none.log).toContain('src/x.ts holds nothing')
    const gone = await lint(dir, '--stats', '--rename', 'src/a.ts=src/nope.ts')
    expect(gone.log).toContain('src/nope.ts does not exist')
    expect((await lint(dir, '--rename', 'src/a.ts=src/b.ts')).log).toContain('--stats')
    expect((await lint(dir, '--stats', '--rename', 'src/a.ts')).log).toContain('old=new')
    expect(readFileSync(join(dir, FILE), 'utf8')).toBe(before)
  })

  it('answers the edit hook and refuses a hand edit of the file', async () => {
    const dir = app({ 'src/old.ts': ONE })
    await lint(dir, '--baseline')
    const project = loadProject(dir)
    if ('error' in project) throw new Error(project.error)
    const edit = { tool_input: { file_path: join(dir, 'src/old.ts') } }
    expect((await capture(() => runHookEvent('post-edit', project, edit))).code).toBe(0)
    const denied = await capture(() =>
      runHookEvent('pre-edit', project, {
        tool_input: { file_path: join(dir, FILE), content: '{}' },
      }),
    )
    expect(denied.code).toBe(2)
    expect(denied.log).toContain('only goes down')
  })

  it('fails on a file that does not parse as counts', async () => {
    const dir = app({ 'src/old.ts': ONE, [FILE]: '{"src/old.ts":1}' })
    const out = await lint(dir)
    expect(out.code).toBe(1)
    expect(out.log).toContain('restore it from git')
  })
})

describe('the counts', () => {
  it('never holds a waiver without a reason', async () => {
    const dir = app({
      'src/bare.ts':
        "// oxlint-disable-next-line basalt/color-literal\nexport const BARE = '#00ff00'\n",
    })
    const out = await lint(dir, '--baseline')
    expect(out.code).toBe(1)
    expect(out.log).toContain('src/bare.ts:1 basalt/waiver-needs-reason')
    expect(existsSync(join(dir, FILE))).toBe(false)
  })

  it('never counts what stylelint says about a directive or an unreadable sheet', () => {
    const dir = app({
      'src/dead.css':
        '/* stylelint-disable-next-line color-no-hex -- why */\na { color: inherit; }\n',
      'src/broken.css': 'a { color: inherit\n',
      '.stylelintrc.basalt.json': renderStylelintConfig(),
    })
    mkdirSync(join(dir, 'node_modules/.bin'), { recursive: true })
    symlinkSync(STYLELINT, join(dir, 'node_modules/.bin/stylelint'))
    const project = loadProject(dir)
    if ('error' in project) throw new Error(project.error)
    const findings = runStylelint(project, ['src/dead.css', 'src/broken.css'])
    expect(findings.map((f) => f.id).toSorted()).toEqual([
      'stylelint/--report-needless-disables',
      'stylelint/CssSyntaxError',
    ])
    expect(countFindings(findings)).toEqual({})
  })

  const parse = { file: 'a.ts', line: 1, id: 'oxlint/unused-directive', message: 'x' }

  it('never holds a dead directive or a parse error, and keeps that file’s counts', () => {
    const baseline = { 'a.ts': { 'basalt/color-literal': 2, 'oxlint/unused-directive': 1 } }
    expect(applyBaseline([parse], baseline).reported).toEqual([parse])
    expect(lowerBaseline(baseline, [parse])).toEqual(baseline)
  })
})
