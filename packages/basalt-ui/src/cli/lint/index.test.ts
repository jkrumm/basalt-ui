import { afterEach, describe, expect, it } from 'bun:test'
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { run } from '../index'

const FIXTURE = fileURLToPath(new URL('../../../test/fixtures/hook/single', import.meta.url))
const OXLINT = resolve(
  fileURLToPath(new URL('../../../../../node_modules/.bin/oxlint', import.meta.url)),
)
const STYLELINT = resolve(
  fileURLToPath(new URL('../../../node_modules/.bin/stylelint', import.meta.url)),
)
const PROBE = `export default {
  meta: { name: 'basalt' },
  rules: {
    'no-foo': {
      create: (context) => ({
        Literal: (node) => {
          if (node.value === 'foo') context.report({ node, message: 'a foo. Use a bar.' })
        },
      }),
    },
  },
}
`

/** A probe under the name of a rule still in its first release, written at `warn` as the preset does. */
const GRACE_PRESET = JSON.stringify({
  jsPlugins: ['./grace-plugin.mjs'],
  rules: { 'basalt/inert-control': 'warn' },
})
const gracePlugin = PROBE.replace("'no-foo'", "'inert-control'")

const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

const git = (dir: string, ...args: string[]): void => {
  spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: dir })
}

/** The single-root fixture as a git repo with oxlint linked, plus `files`; `commit` snapshots it first. */
function repo(files: Record<string, string> = {}, { commit = true } = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'basalt-lint-'))
  dirs.push(dir)
  cpSync(FIXTURE, dir, { recursive: true })
  mkdirSync(join(dir, 'node_modules/.bin'), { recursive: true })
  symlinkSync(OXLINT, join(dir, 'node_modules/.bin/oxlint'))
  writeFileSync(join(dir, 'probe-plugin.mjs'), PROBE)
  writeFileSync(
    join(dir, '.oxlintrc.basalt.json'),
    JSON.stringify({
      jsPlugins: ['./probe-plugin.mjs'],
      rules: { 'no-console': 'error', 'basalt/no-foo': 'error' },
    }),
  )
  git(dir, 'init', '-q')
  if (commit) {
    git(dir, 'add', '-A')
    git(dir, 'commit', '-qm', 'base')
  }
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), text)
  }
  return dir
}

async function lint(dir: string, ...flags: string[]): Promise<{ code: number; log: string }> {
  const saved = { log: console.log, error: console.error }
  let log = ''
  const sink = (...args: unknown[]): void => void (log += `${args.join(' ')}\n`)
  console.log = sink
  console.error = sink
  try {
    return { code: await run(['lint', ...flags], dir), log }
  } finally {
    console.log = saved.log
    console.error = saved.error
  }
}

const FOO = "export const a = 'foo'\n"
const waiver = (n: number): string =>
  Array.from(
    { length: n },
    (_, i) =>
      `// oxlint-disable-next-line basalt/no-foo -- case ${i}\nexport const w${i} = 'foo'\n`,
  ).join('')
const RECORD = '.basalt/record.txt'
const recordOf = (dir: string): string[] =>
  readFileSync(join(dir, RECORD), 'utf8')
    .split('\n')
    .filter((line) => line !== '' && !line.startsWith('#'))

describe('lint --no-oxlint', () => {
  const files = {
    'src/a.tsx': FOO,
    'src/a.css': '.a {\n  color: #fff;\n  margin: var(--basalt-nope);\n}\n',
    '.stylelintrc.basalt.json': JSON.stringify({ rules: { 'color-no-hex': true } }),
  }
  const withStylelint = (): string => {
    const dir = repo(files)
    symlinkSync(STYLELINT, join(dir, 'node_modules/.bin/stylelint'))
    return dir
  }

  it('leaves out the oxlint findings and no other', async () => {
    const dir = withStylelint()
    const full = await lint(dir)
    const rest = await lint(dir, '--no-oxlint')
    for (const id of ['stylelint/color-no-hex', 'basalt/unknown-token']) {
      expect(full.log).toContain(id)
      expect(rest.log).toContain(id)
    }
    expect(full.log).toContain('basalt/no-foo')
    expect(rest.log).not.toContain('basalt/no-foo')
    expect(rest.code).toBe(1)
  })

  it.each(['--stats', '--baseline'])('is refused with %s', async (flag) => {
    const out = await lint(repo(), '--no-oxlint', flag)
    expect(out.code).toBe(1)
    expect(out.log).toContain('drop --no-oxlint')
  })

  it('does not count a baselined oxlint finding as slack', async () => {
    const dir = repo({ '.basalt/baseline.json': '{ "src/a.tsx": { "basalt/no-foo": 1 } }\n' })
    writeFileSync(join(dir, 'src/a.tsx'), FOO)
    expect((await lint(dir, '--no-oxlint')).code).toBe(0)
  })

  it('asks git once which of 50 changed files are ignored', async () => {
    const dir = repo(
      Object.fromEntries(
        Array.from({ length: 50 }, (_, i) => [`src/f${i}.ts`, 'export const a = 1\n']),
      ),
    )
    const shim = mkdtempSync(join(tmpdir(), 'basalt-git-'))
    dirs.push(shim)
    const calls = join(shim, 'calls')
    writeFileSync(
      join(shim, 'git'),
      `#!/bin/sh\necho "$*" >> '${calls}'\nexec '${Bun.which('git')}' "$@"\n`,
      { mode: 0o755 },
    )
    const path = process.env['PATH']
    process.env['PATH'] = `${shim}:${path}`
    try {
      expect((await lint(dir, '--changed', '--no-oxlint')).log).toContain('scanned 50 files')
    } finally {
      process.env['PATH'] = path
    }
    const asked = readFileSync(calls, 'utf8')
      .split('\n')
      .filter((line) => line.includes('check-ignore'))
    expect(asked).toHaveLength(1)
  })
})

describe('lint', () => {
  it('reports a finding as file:line rule: message and exits 1; clean exits 0', async () => {
    const dirty = await lint(repo({ 'src/a.tsx': FOO }))
    expect(dirty.code).toBe(1)
    expect(dirty.log).toContain('src/a.tsx:1 basalt/no-foo: a foo. Use a bar.')
    expect(dirty.log).toContain('scanned 2 files in src')
    const clean = await lint(repo())
    expect(clean.code).toBe(0)
    expect(clean.log).toContain('scanned 1 file in src')
  })

  it('exits 1 and says why when the config in use does not extend the preset', async () => {
    const dir = repo({ 'src/a.tsx': FOO })
    writeFileSync(join(dir, '.oxlintrc.json'), '{}\n')
    const out = await lint(dir)
    expect(out.code).toBe(1)
    expect(out.log).toContain('.oxlintrc.json does not extend .oxlintrc.basalt.json')
    expect(out.log).not.toContain('no findings')
  })

  it('exits 1 when a jsPlugin of the preset does not resolve from the install root', async () => {
    const dir = repo({ 'src/a.tsx': FOO })
    writeFileSync(
      join(dir, '.oxlintrc.basalt.json'),
      JSON.stringify({ jsPlugins: ['basalt-ui/lint'], rules: { 'no-console': 'error' } }),
    )
    const out = await lint(dir)
    expect(out.code).toBe(1)
    expect(out.log).toContain('jsPlugin basalt-ui/lint does not resolve')
  })

  it('prints a finding of a rule in its first release and fails neither lint nor the hook', async () => {
    const dir = repo({ 'src/a.tsx': FOO })
    writeFileSync(join(dir, 'grace-plugin.mjs'), gracePlugin)
    writeFileSync(join(dir, '.oxlintrc.basalt.json'), GRACE_PRESET)
    const out = await lint(dir)
    expect(out.code).toBe(0)
    expect(out.log).toContain('warning src/a.tsx:1 basalt/inert-control')
    expect(out.log).toContain('no errors in 2 files')
    expect(await lint(dir, '--agent')).toEqual({ code: 0, log: '' })

    // An app that raises it to error has asked for the failure.
    writeFileSync(join(dir, '.oxlintrc.basalt.json'), GRACE_PRESET.replace('warn', 'error'))
    expect((await lint(dir)).code).toBe(1)
  })

  it('--agent is terse and exits 2 on a finding, silent when clean', async () => {
    const dirty = await lint(repo({ 'src/a.tsx': FOO }), '--agent')
    expect(dirty.code).toBe(2)
    expect(dirty.log).toBe('src/a.tsx:1 basalt/no-foo: a foo. Use a bar.\n')
    expect(await lint(repo(), '--agent')).toEqual({ code: 0, log: '' })
  })

  it('--file lints the named file only and refuses one outside every declared root', async () => {
    const dir = repo({ 'src/a.tsx': FOO, 'src/b.tsx': FOO })
    const one = await lint(dir, '--file', 'src/a.tsx')
    expect(one.code).toBe(1)
    expect(one.log).toContain('scanned 1 file')
    expect(one.log).not.toContain('b.tsx')
    const outside = await lint(dir, '--file', 'scripts/x.ts')
    expect(outside.code).toBe(1)
    expect(outside.log).toContain('is not under a declared root')
  })

  it('--changed lints what git reports changed; nothing changed is clean', async () => {
    const dir = repo({ 'src/a.tsx': FOO }, { commit: false })
    git(dir, 'add', '-A')
    git(dir, 'commit', '-qm', 'base')
    const none = await lint(dir, '--changed')
    expect(none.code).toBe(0)
    expect(none.log).toContain('scanned 0 files')
    writeFileSync(join(dir, 'src/c.tsx'), FOO)
    const some = await lint(dir, '--changed')
    expect(some.code).toBe(1)
    expect(some.log).toContain('src/c.tsx:1')
    expect(some.log).not.toContain('src/a.tsx')
  })

  it('--changed lints a file whose name git would quote', async () => {
    const dir = repo()
    writeFileSync(join(dir, 'src/Übersicht.tsx'), FOO)
    const untracked = await lint(dir, '--changed')
    expect(untracked.log).toContain('src/Übersicht.tsx:1')
    git(dir, 'add', '-A')
    const staged = await lint(dir, '--changed')
    expect(staged.log).toContain('src/Übersicht.tsx:1')
  })

  it('--changed fails when git cannot list the changes, instead of reading as clean', async () => {
    const dir = repo({ 'src/a.tsx': FOO })
    rmSync(join(dir, '.git'), { recursive: true })
    const out = await lint(dir, '--changed')
    expect(out.code).toBe(1)
    expect(out.log).toContain('git could not list the changed files')
  })

  it('--changed skips what a full scan skips (.claude, .basalt, .astro, node_modules)', async () => {
    const dir = repo()
    const manifest = JSON.parse(readFileSync(join(dir, '.basalt/manifest.json'), 'utf8')) as {
      roots: Record<string, string>
    }
    writeFileSync(
      join(dir, '.basalt/manifest.json'),
      JSON.stringify({ ...manifest, roots: { '.': 'app' } }),
    )
    for (const path of [
      '.claude/hooks/x.mjs',
      '.basalt/y.mjs',
      '.astro/types.d.ts',
      'node_modules/z/index.js',
    ]) {
      mkdirSync(dirname(join(dir, path)), { recursive: true })
      writeFileSync(join(dir, path), FOO)
    }
    const out = await lint(dir, '--changed')
    expect(out.code).toBe(0)
    expect(out.log).toContain('scanned 0 files')
  })

  it('a full scan skips what Astro generates into .astro', async () => {
    const dir = repo()
    const manifest = JSON.parse(readFileSync(join(dir, '.basalt/manifest.json'), 'utf8')) as {
      roots: Record<string, string>
    }
    writeFileSync(
      join(dir, '.basalt/manifest.json'),
      JSON.stringify({ ...manifest, roots: { '.': 'app' } }),
    )
    mkdirSync(join(dir, '.astro'), { recursive: true })
    writeFileSync(join(dir, '.astro/types.d.ts'), FOO)
    const out = await lint(dir)
    // The probe plugin at the root reports on itself; nothing is reported under .astro.
    expect(out.log).not.toContain('.astro')
    expect(out.log).toContain('probe-plugin.mjs:')
  })

  it('a full scan skips the directory a shot round wrote, and still scans a sibling', async () => {
    const dir = repo()
    const manifest = JSON.parse(readFileSync(join(dir, '.basalt/manifest.json'), 'utf8')) as {
      roots: Record<string, string>
    }
    writeFileSync(
      join(dir, '.basalt/manifest.json'),
      JSON.stringify({ ...manifest, roots: { '.': 'app' } }),
    )
    mkdirSync(join(dir, 'shots-1'), { recursive: true })
    writeFileSync(join(dir, 'shots-1/board.html'), '<p>board</p>\n')
    writeFileSync(join(dir, 'shots-1/metrics.json'), '{}\n')
    writeFileSync(join(dir, 'shots-1/probe.ts'), FOO)
    mkdirSync(join(dir, 'shots-2'), { recursive: true })
    writeFileSync(join(dir, 'shots-2/probe.ts'), FOO)
    const out = await lint(dir)
    expect(out.log).not.toContain('shots-1/')
    expect(out.log).toContain('shots-2/probe.ts:')
    const changed = await lint(dir, '--changed')
    expect(changed.log).not.toContain('shots-1/')
    expect(changed.log).toContain('shots-2/probe.ts:')
  })

  it('a scan of zero files fails and says so', async () => {
    const dir = repo()
    rmSync(join(dir, 'src'), { recursive: true })
    const out = await lint(dir)
    expect(out.code).toBe(1)
    expect(out.log).toContain('scanned 0 files')
  })

  it('--stats writes the record, one line per waiver and seam; a plain lint writes nothing', async () => {
    const dir = repo({
      'src/w.tsx': waiver(2),
      'src/c.tsx': 'const c = col<{ n: number }>()\nexport const a = c.cell("a", {})\n',
    })
    expect((await lint(dir)).code).toBe(0)
    expect(existsSync(join(dir, RECORD))).toBe(false)
    const first = await lint(dir, '--stats')
    expect(first.code).toBe(0)
    expect(first.log).toContain(`${RECORD}: written`)
    expect(first.log).toContain('waivers: 2 (basalt/no-foo 2)')
    expect(first.log).toContain('seams: 1 (cell 1)')
    expect(first.log).toContain('ejects: 0 of 3')
    expect(recordOf(dir)).toEqual([
      'seam cell src/c.tsx',
      'waiver basalt/no-foo src/w.tsx -- case 0',
      'waiver basalt/no-foo src/w.tsx -- case 1',
    ])
    expect((await lint(dir, '--stats')).log).toContain(`${RECORD}: unchanged`)
  })

  it('records a directive that names no rule as `*`, not a generated header', async () => {
    const dir = repo({
      'src/b.tsx': '// oxlint-disable-next-line\nexport const b = 1\n',
      'src/routeTree.gen.ts': '/* eslint-disable */\nexport const tree = 1\n',
    })
    await lint(dir, '--stats')
    expect(recordOf(dir)).toEqual(['waiver * src/b.tsx -- (no reason)'])
  })

  it.each(['--raise', '--consumer', '--write-budget'])('refuses the retired %s', async (flag) => {
    const out = await lint(repo(), flag)
    expect(out.code).toBe(1)
    expect(out.log).toContain(flag)
  })

  it('--stats prints findings, waivers per rule, seams and ejects', async () => {
    const out = await lint(repo({ 'src/w.tsx': waiver(1), 'src/a.tsx': FOO }), '--stats')
    expect(out.log).toContain('findings: 1 (basalt/no-foo 1)')
    expect(out.log).toContain('waivers: 1 (basalt/no-foo 1)')
    expect(out.log).toContain('seams: 0')
    expect(out.log).toContain('ejects: 0 of 3')
  })

  it('a reasoned waiver of a core rule the preset runs is counted, in either spelling (lint-7.2)', async () => {
    const dir = repo()
    writeFileSync(
      join(dir, '.oxlintrc.basalt.json'),
      JSON.stringify({
        jsPlugins: ['./probe-plugin.mjs'],
        rules: { 'basalt/no-foo': 'error', 'no-use-before-define': 'error' },
      }),
    )
    const late = (i: number, id: string): string =>
      `// oxlint-disable-next-line ${id} -- runs after b${i} exists\nexport const a${i} = (): number => b${i}\nconst b${i} = ${i}\n`
    writeFileSync(
      join(dir, 'src/u.tsx'),
      [
        late(0, 'no-use-before-define'),
        late(1, 'no-use-before-define'),
        late(2, 'eslint/no-use-before-define'),
      ].join(''),
    )
    writeFileSync(
      join(dir, 'src/v.tsx'),
      "// eslint-disable-next-line basalt/no-foo -- the eslint spelling oxlint honours\nexport const v = 'foo'\n",
    )
    const out = await lint(dir, '--stats')
    expect(out.code).toBe(0)
    expect(out.log).toContain(
      'waivers: 4 (basalt/no-foo 1, eslint/no-use-before-define 1, no-use-before-define 2)',
    )
    expect(recordOf(dir)).toHaveLength(4)
  })

  it('a file-level directive in a deepRender file records the findings it suppresses', async () => {
    const dir = repo({
      'src/deep.tsx': `/* oxlint-disable basalt/no-foo -- deep render */\nexport const a = 'foo'\nexport const b = 'foo'\n`,
    })
    const manifest = JSON.parse(readFileSync(join(dir, '.basalt/manifest.json'), 'utf8')) as object
    writeFileSync(
      join(dir, '.basalt/manifest.json'),
      JSON.stringify({ ...manifest, deepRender: ['src/deep.tsx'] }),
    )
    const out = await lint(dir, '--stats')
    expect(out.log).toContain('waivers: 1 (basalt/no-foo 1)')
    expect(recordOf(dir)).toEqual([
      'waiver basalt/no-foo src/deep.tsx (file-level directive, holds 2 findings) -- deep render',
    ])
    expect(readFileSync(join(dir, 'src/deep.tsx'), 'utf8')).toContain('deep render')
    expect(
      spawnSync('git', ['status', '--porcelain'], { cwd: dir, encoding: 'utf8' }).stdout,
    ).not.toContain('basalt-recount')
  })

  it('a left-over recount copy of a killed run does not change the record', async () => {
    const source = `/* oxlint-disable basalt/no-foo -- deep render */\nexport const a = 'foo'\n`
    const dir = repo({
      'src/deep.tsx': source,
      'src/deep.basalt-recount.tsx': source,
      [`src/deep.basalt-recount-${process.pid}.tsx`]: source,
    })
    const manifest = JSON.parse(readFileSync(join(dir, '.basalt/manifest.json'), 'utf8')) as object
    writeFileSync(
      join(dir, '.basalt/manifest.json'),
      JSON.stringify({ ...manifest, deepRender: ['src/deep.tsx'] }),
    )
    expect((await lint(dir, '--stats')).code).toBe(0)
    expect(recordOf(dir)).toEqual([
      'waiver basalt/no-foo src/deep.tsx (file-level directive, holds 1 findings) -- deep render',
    ])
  })

  it('rejects an unknown flag with exit 1', async () => {
    const bad = await lint(repo(), '--bogus')
    expect(bad.code).toBe(1)
    expect(bad.log).toContain('--bogus')
  })

  it('runs without a manifest on the 2.x `basalt.roots` key', async () => {
    const dir = repo({ 'src/a.tsx': FOO })
    rmSync(join(dir, '.basalt'), { recursive: true })
    const out = await lint(dir)
    expect(out.code).toBe(1)
    expect(out.log).toContain('src/a.tsx:1 basalt/no-foo')
  })
})
