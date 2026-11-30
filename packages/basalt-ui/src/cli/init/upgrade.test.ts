/**
 * `init` over a 2.x install: what it retires, what it keeps, and what `doctor` check 13 then names.
 * The whole path over a real 2.29.0 install is `scripts/pack-consumers.sh`.
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import { buildContext, runChecks } from '../doctor'
import { isShipped2x, normalise2x, parseLegacyLedger } from '../legacy-2x'
import { parseManifest } from '../manifest'
import { init } from './index'

const repos: string[] = []
afterEach(() => {
  for (const dir of repos.splice(0)) rmSync(dir, { recursive: true, force: true })
})

const sha = (text: string): string => createHash('sha256').update(text).digest('hex')
/** The digest 2.x recorded: of the normalised bytes it wrote. */
const ledgerDigest = (text: string): string => sha(normalise2x(text))

function put(dir: string, path: string, content: string): void {
  mkdirSync(dirname(join(dir, path)), { recursive: true })
  writeFileSync(join(dir, path), content)
}
const read = (dir: string, path: string): string => readFileSync(join(dir, path), 'utf8')

const RULE = "---\npaths:\n  - 'web/src/**'\n---\n\n# Mantine rule 2.x wrote\n"
const SKILL = '# 2.x skill\n'
const DESIGN = '# Design\n\nMantine, the 2.x seed.\n'
const LINTRC = '{ "extends": ["./node_modules/basalt-ui/configs/oxlint.json"] }\n'
const FILES: Record<string, string> = {
  '.claude/rules/basalt-mantine.md': RULE,
  '.claude/rules/basalt-batteries.md': '# batteries\n',
  '.claude/skills/basalt-design/references/catalogue.md': SKILL,
  'DESIGN.md': DESIGN,
}
const SETTINGS = `{
  "permissions": { "deny": [] },
  "hooks": {
    "PreToolUse": [
      { "matcher": "Write|Edit|MultiEdit", "hooks": [{ "type": "command", "command": "bunx basalt-ui guard-hook" }] }
    ]
  }
}
`

/** A repo holding a 2.x install; `edits` overwrite files after the ledger was taken. */
function repo2x(edits: Record<string, string> = {}): string {
  const dir = mkdtempSync(resolve(tmpdir(), 'basalt-2x-'))
  repos.push(dir)
  mkdirSync(join(dir, '.git'))
  put(
    dir,
    'package.json',
    JSON.stringify({ name: 'old', basalt: { roots: ['web/src'], severity: { rawHex: 'off' } } }),
  )
  put(dir, 'web/src/main.ts', 'export const a = 1\n')
  put(dir, '.oxlintrc.json', LINTRC)
  put(dir, '.claude/settings.json', SETTINGS)
  for (const [path, text] of Object.entries(FILES)) put(dir, path, text)
  put(
    dir,
    '.basalt/manifest.json',
    JSON.stringify({
      version: 1,
      basaltVersion: '2.29.0',
      files: Object.fromEntries(Object.entries(FILES).map(([p, t]) => [p, ledgerDigest(t)])),
    }),
  )
  for (const [path, text] of Object.entries(edits)) put(dir, path, text)
  return dir
}

async function runInit(dir: string, argv = ['--profile', 'parts']) {
  const saved = { log: console.log, error: console.error }
  let log = ''
  console.log = console.error = (...args: unknown[]): void => {
    log += `${args.join(' ')}\n`
  }
  try {
    const code = await init(argv, dir, { run: () => true, doctor: async () => 0 })
    return { code, log }
  } finally {
    Object.assign(console, saved)
  }
}

const leftovers = async (dir: string): Promise<string> => {
  const [result] = await runChecks(buildContext(dir, { baseRef: null }), [13])
  return `${result?.status}: ${result?.detail}`
}

describe('init over a 2.x install', () => {
  it('writes the 3.x manifest on the 2.x roots and retires what 2.x placed unedited', async () => {
    const dir = repo2x()
    const { code, log } = await runInit(dir)
    expect(code).toBe(0)
    const manifest = parseManifest(read(dir, '.basalt/manifest.json'))
    if ('error' in manifest) throw new Error(manifest.error)
    expect(Object.keys(manifest.manifest.roots)).toEqual(['web/src'])
    for (const gone of ['.claude/rules/basalt-mantine.md', '.claude/rules/basalt-batteries.md']) {
      expect(existsSync(join(dir, gone))).toBe(false)
      expect(log).toContain(`retired ${gone}`)
    }
    expect(existsSync(join(dir, '.claude/skills/basalt-design/references/catalogue.md'))).toBe(
      false,
    )
    expect(read(dir, 'DESIGN.md')).not.toContain('Mantine')
    expect(read(dir, '.oxlintrc.json')).not.toContain('configs/oxlint.json')
    const settings = read(dir, '.claude/settings.json')
    expect(settings).not.toContain('guard-hook')
    expect(settings).toContain('"permissions": { "deny": [] }')
    expect(settings).toContain('.basalt/hook.mjs')
  })

  it('keeps every edited file byte for byte, and doctor names each with its step', async () => {
    const edits = {
      '.claude/rules/basalt-mantine.md': `${RULE}- ours\n`,
      'DESIGN.md': `${DESIGN}\nours\n`,
      '.oxlintrc.json':
        '{ "extends": ["./node_modules/basalt-ui/configs/oxlint.json"], "rules": {} }\n',
      Makefile: '# basalt-ui check-theme ran here\nlint:\n\tbasalt-ui check-theme\n',
    }
    const dir = repo2x(edits)
    const { log } = await runInit(dir)
    expect(log).toContain('kept .claude/rules/basalt-mantine.md: edited since 2.x placed it')
    expect(read(dir, '.claude/rules/basalt-mantine.md')).toBe(
      edits['.claude/rules/basalt-mantine.md'],
    )
    expect(read(dir, 'DESIGN.md')).toBe(edits['DESIGN.md'])
    const found = await leftovers(dir)
    expect(found).toStartWith('fail')
    for (const want of [
      '.claude/rules/basalt-mantine.md: a 2.x file that 3.x does not place',
      '(basalt-app setup: 2.x file)',
      'Makefile: still runs the removed `check-theme`',
      '(basalt-app setup: 2.x command)',
      '.oxlintrc.json: extends basalt-ui/configs/oxlint.json',
      '(basalt-app setup: 2.x lint config)',
      'basalt.severity',
      '(basalt-app setup: 2.x config)',
    ]) {
      expect(found).toContain(want)
    }
  })

  it('with .basalt/ deleted, takes the 2.x roots and keeps a file it cannot know', async () => {
    const dir = repo2x()
    rmSync(join(dir, '.basalt'), { recursive: true })
    // Not a shipped content, so without the ledger it stays. The catalog retiring real 2.x files,
    // rendered paths and all, is pack-consumers.sh over a 2.29.0 install.
    const { code } = await runInit(dir)
    expect(code).toBe(0)
    const manifest = parseManifest(read(dir, '.basalt/manifest.json'))
    if ('error' in manifest) throw new Error(manifest.error)
    expect(Object.keys(manifest.manifest.roots)).toEqual(['web/src'])
    expect(existsSync(join(dir, 'tokens.css'))).toBe(false)
    expect(existsSync(join(dir, '.claude/rules/basalt-mantine.md'))).toBe(true)
    expect(await leftovers(dir)).toContain('.claude/rules/basalt-mantine.md')
  })

  it('names a leftover in a workspace package under no declared root', async () => {
    const dir = repo2x()
    await runInit(dir)
    put(
      dir,
      'package.json',
      JSON.stringify({ name: 'old', workspaces: ['packages/*'], basalt: { roots: ['web/src'] } }),
    )
    const scripts = { theme: 'basalt-ui check-theme' }
    put(dir, 'packages/shared/package.json', JSON.stringify({ name: 'shared', scripts }))
    expect(await leftovers(dir)).toContain('packages/shared/package.json: still runs the removed')
  })

  it('reads the hooks of a settings file, not its permission rules', async () => {
    const dir = repo2x()
    await runInit(dir)
    const local = '.claude/settings.local.json'
    put(
      dir,
      local,
      JSON.stringify({ permissions: { allow: ['Bash(bunx basalt-ui check-theme:*)'] } }),
    )
    expect(await leftovers(dir)).not.toContain(local)
    const hook = { type: 'command', command: 'basalt-ui check-theme' }
    put(dir, local, JSON.stringify({ hooks: { Stop: [{ hooks: [hook] }] } }))
    expect(await leftovers(dir)).toContain(`${local}: still runs the removed`)
  })

  it('declares the same roots when run again with no --root', async () => {
    const dir = repo2x()
    await runInit(dir)
    const before = read(dir, '.basalt/manifest.json')
    await runInit(dir)
    expect(read(dir, '.basalt/manifest.json')).toBe(before)
    expect(existsSync(join(dir, 'tokens.css'))).toBe(false)
  })

  it('writes nothing over a manifest neither version reads', async () => {
    const dir = repo2x({ '.basalt/manifest.json': '{ "format": 99 }' })
    const { code } = await runInit(dir)
    expect(code).toBe(1)
    expect(existsSync(join(dir, 'web/src/tokens.css'))).toBe(false)
    expect(existsSync(join(dir, '.claude/rules/basalt-mantine.md'))).toBe(true)
  })
})

describe('the 2.x catalog', () => {
  it('reads a 2.x ledger and no 3.x manifest as one', () => {
    expect(parseLegacyLedger('{"version":1,"files":{"a":"b"}}')).toEqual({ a: 'b' })
    expect(parseLegacyLedger('{"format":1,"files":{}}')).toBeNull()
    expect(parseLegacyLedger('{"profile":"app","files":{}}')).toBeNull()
  })

  it('trusts the ledger over the catalog where the ledger has the path', () => {
    const path = '.claude/rules/basalt-mantine.md'
    expect(isShipped2x(path, RULE, { [path]: ledgerDigest(RULE) })).toBe(true)
    expect(isShipped2x(path, `${RULE}x\n`, { [path]: ledgerDigest(RULE) })).toBe(false)
    expect(isShipped2x(path, RULE, null)).toBe(false)
  })
})
