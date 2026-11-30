import { afterEach, describe, expect, it } from 'bun:test'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'

import { detectHarnesses, placementOf } from '../harness'
import { patchFiles } from '../lint/hook'
import { packageRoot, run } from '../index'
import { sync } from './index'
import { portableSkill, rulePaths, subagentFor } from './formats'

const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

function repo(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'basalt-harness-'))
  dirs.push(dir)
  mkdirSync(join(dir, '.git'))
  writeFileSync(join(dir, 'package.json'), '{"name":"x"}')
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), text)
  }
  return dir
}

async function cli(dir: string, ...argv: string[]): Promise<{ code: number; log: string }> {
  const saved = { log: console.log, error: console.error }
  let log = ''
  console.log = console.error = (...args: unknown[]) => void (log += `${args.join(' ')}\n`)
  try {
    return { code: await run(argv, dir), log }
  } finally {
    console.log = saved.log
    console.error = saved.error
  }
}

/** Every file under `dir`, relative and sorted, skipping `.git`. */
function tree(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => relative(dir, join(e.parentPath, e.name)))
    .filter((p) => !p.startsWith('.git/'))
    .toSorted()
}

const read = (dir: string, path: string): string => readFileSync(join(dir, path), 'utf8')
const manifest = (dir: string): Record<string, unknown> =>
  JSON.parse(read(dir, '.basalt/manifest.json')) as Record<string, unknown>
const setManifest = (dir: string, patch: Record<string, unknown>): void =>
  writeFileSync(
    join(dir, '.basalt/manifest.json'),
    JSON.stringify({ ...manifest(dir), ...patch }, null, 2),
  )

/**
 * 0 when `sync` finds every placed file current (it writes nothing), else 1. `--check` itself also
 * reads the waiver record, which needs oxlint beside the tree; pack-agents.sh runs the real one.
 */
function check(dir: string): number {
  const saved = { log: console.log, error: console.error }
  let log = ''
  console.log = console.error = (...args: unknown[]) => void (log += `${args.join(' ')}\n`)
  try {
    const code = sync({ pkgRoot: packageRoot(), presetFiles: () => [] }, dir)
    return code === 0 && log.includes('0 written, 0 retired, 0 left') ? 0 : 1
  } finally {
    console.log = saved.log
    console.error = saved.error
  }
}

const ALL = [
  'init',
  '--no-install',
  '--profile',
  'app',
  '--harness',
  'claude-code,codex,opencode,pi',
]

describe('one source, a placement per harness', () => {
  it('places the layer for all four, sync --check passes, and remove leaves no file, block or entry', async () => {
    const dir = repo({ 'AGENTS.md': '# Own notes\n' })
    const before = new Set(tree(dir))
    expect((await cli(dir, ...ALL)).code).toBe(0)
    expect(manifest(dir)['harnesses']).toEqual(['claude-code', 'codex', 'opencode', 'pi'])
    for (const path of [
      '.claude/rules/basalt-ui.md',
      '.claude/skills/basalt-design/SKILL.md',
      '.agents/skills/basalt-design/SKILL.md',
      '.claude/agents/basalt-design-reviewer.md',
      '.codex/agents/basalt-design-reviewer.toml',
      '.opencode/agents/basalt-design-reviewer.md',
      '.claude/settings.json',
      '.codex/hooks.json',
      '.opencode/plugins/basalt-hook.js',
      '.pi/extensions/basalt-hook.js',
      '.basalt/hook.mjs',
    ]) {
      expect(existsSync(join(dir, path))).toBe(true)
    }
    // OpenCode reads .claude/skills and .agents/skills: no third copy.
    expect(existsSync(join(dir, '.opencode/skills'))).toBe(false)
    expect(existsSync(join(dir, '.agents/rules'))).toBe(false)
    const block = read(dir, 'AGENTS.md')
    expect(block).toContain('`basalt-ui` (`**`): `.claude/rules/basalt-ui.md`')
    expect(block).toContain('`.codex/agents/basalt-design-reviewer.toml`')
    expect(block).toContain('Codex runs it once you trust it in `/hooks`')
    expect(block).toContain('lints each edit in Claude Code, Codex, OpenCode and Pi')
    expect(block).toContain('OpenCode 1 loads no hook')
    expect(block).not.toMatch(/frontend-design|dataviz|shadcn skill/)
    expect(read(dir, '.codex/hooks.json')).toContain('apply_patch|Edit|Write')
    expect(check(dir)).toBe(0)

    const removed = await cli(dir, 'remove')
    expect(removed.code).toBe(0)
    expect(manifest(dir)['harnesses']).toEqual([])
    expect(manifest(dir)['managed']).toEqual({})
    expect(read(dir, 'AGENTS.md')).toBe('# Own notes\n')
    const left = tree(dir).filter((p) => !before.has(p))
    expect(
      left.filter((p) => /^\.(?:claude|agents|codex|opencode|pi)\/|^\.basalt\/hook\.mjs$/.test(p)),
    ).toEqual([])
    expect(check(dir)).toBe(0)
  })

  it('places Codex and Pi skills once in .agents/skills, rules in .agents/rules, no Claude files', async () => {
    const dir = repo()
    expect(
      (await cli(dir, 'init', '--no-install', '--profile', 'parts', '--harness', 'codex,pi')).code,
    ).toBe(0)
    expect(existsSync(join(dir, '.claude'))).toBe(false)
    expect(existsSync(join(dir, '.agents/rules/basalt-page.md'))).toBe(true)
    const skill = read(dir, '.agents/skills/basalt-app/SKILL.md')
    expect(skill).not.toContain('when_to_use:')
    expect(skill).toMatch(/^description: ".*User is adding basalt-ui/m)
    expect(read(dir, 'AGENTS.md')).toContain('lints each edit in Codex and Pi')
    expect(existsSync(join(dir, '.pi/extensions/basalt-hook.js'))).toBe(true)
    expect(existsSync(join(dir, '.opencode'))).toBe(false)
  })

  it('hook: false removes the shim and every entry, and keeps a foreign entry', async () => {
    const dir = repo({
      '.claude/settings.json':
        '{\n  "hooks": {\n    "Stop": [{ "hooks": [{ "type": "command", "command": "keep-me" }] }]\n  }\n}\n',
    })
    await cli(dir, ...ALL)
    setManifest(dir, { hook: false })
    expect(check(dir)).toBe(1)
    expect((await cli(dir, 'sync')).code).toBe(0)
    expect(existsSync(join(dir, '.basalt/hook.mjs'))).toBe(false)
    expect(existsSync(join(dir, '.codex/hooks.json'))).toBe(false)
    const settings = read(dir, '.claude/settings.json')
    expect(settings).toContain('keep-me')
    expect(settings).not.toContain('.basalt/hook.mjs')
    expect(read(dir, 'AGENTS.md')).toContain('Off (`hook: false`')
    const doctor = await cli(dir, 'doctor')
    expect(doctor.log).toContain('hook: false in .basalt/manifest.json')
  })

  it('an install without the key stays on Claude Code alone', async () => {
    const dir = repo()
    await cli(dir, 'init', '--no-install', '--profile', 'app', '--harness', 'claude-code')
    const { harnesses: _harnesses, ...old } = manifest(dir)
    writeFileSync(join(dir, '.basalt/manifest.json'), JSON.stringify(old, null, 2))
    expect(check(dir)).toBe(0)
    expect(existsSync(join(dir, '.agents'))).toBe(false)
  })

  it('init rejects an unknown harness', async () => {
    const out = await cli(repo(), 'init', '--no-install', '--profile', 'app', '--harness', 'cursor')
    expect(out.code).toBe(1)
    expect(out.log).toContain('--harness takes a comma list')
  })
})

describe('placement', () => {
  it('serves OpenCode from a directory another harness fills', () => {
    expect(placementOf(['claude-code', 'opencode']).skills).toEqual(['.claude/skills'])
    expect(placementOf(['opencode']).skills).toEqual(['.agents/skills'])
    expect(placementOf(['pi']).agents).toEqual([])
    expect(placementOf(['claude-code', 'codex'], false).hooks).toEqual([])
    expect(placementOf([]).rules).toBeNull()
  })

  it('detects a harness by its mark, else Claude Code', () => {
    expect(detectHarnesses(repo(), repo())).toEqual(['claude-code'])
    const dir = repo({ '.codex/config.toml': '', 'opencode.json': '{}' })
    expect(detectHarnesses(dir, dir)).toEqual(['codex', 'opencode'])
  })
})

describe('formats', () => {
  const skill =
    '---\nname: basalt-app\ndescription: Set up the app: run init.\nwhen_to_use: User is adding it.\n---\n\nBody\n'
  it('folds when_to_use into a quoted description', () => {
    expect(portableSkill(skill)).toBe(
      '---\nname: basalt-app\ndescription: "Set up the app: run init. User is adding it."\n---\n\nBody\n',
    )
  })

  const agent =
    '---\nname: basalt-design-reviewer\ndescription: Scores a shot dir.\ntools: Read\n---\n\nYou score.\n'
  it('writes the reviewer as Codex TOML and as an OpenCode subagent', () => {
    expect(subagentFor(agent, 'codex')).toEqual({
      ext: '.toml',
      text: "name = \"basalt-design-reviewer\"\ndescription = \"Scores a shot dir.\"\ndeveloper_instructions = '''\n\nYou score.\n'''\n",
    })
    expect(subagentFor(agent, 'opencode').text).toBe(
      '---\ndescription: "Scores a shot dir."\nmode: subagent\n---\n\nYou score.\n',
    )
  })

  it('reads a rule scope', () => {
    expect(rulePaths("---\nsource: x\npaths:\n  - 'src/**'\n  - 'app/**'\n---\n")).toEqual([
      'src/**',
      'app/**',
    ])
    expect(rulePaths('---\nsource: x\n---\n')).toEqual([])
  })

  it('reads the files of an apply_patch body', () => {
    const patch =
      '*** Begin Patch\n*** Add File: a.ts\n+x\n*** Update File: b.ts\n*** Move to: c.ts\n@@\n-y\n+z\n*** Delete File: d.ts\n*** End Patch'
    expect(patchFiles(patch).map((f) => [f.path, f.op])).toEqual([
      ['a.ts', 'add'],
      ['b.ts', 'update'],
      ['c.ts', 'update'],
      ['d.ts', 'delete'],
    ])
  })
})
