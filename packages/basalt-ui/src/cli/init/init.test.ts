/**
 * `init --profile` on the v3 manifest: one temp repo per case, the package manager injected, no
 * network. The commands under test are the `run()` dispatch and `init()`; nothing is installed.
 */
import { afterEach, describe, expect, it } from 'bun:test'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import stylelint from 'stylelint'

import { ruleSettings } from '../../lint/preset'
import { SLOTS } from '../../ui/slots'
import { readBudget, seedBudget } from '../budget'
import { run } from '../index'
import { packageRoot } from '../project'
import { sync } from '../sync'
import { parseManifest } from '../manifest'
import type { Manifest, Profile } from '../manifest'
import { COMMAND_OPTIONS } from '../help'
import { SESSION_NOTE, sessionNoteText } from '../agent-note'
import { ownedBy } from '../sync/sibling'
import { buildContext, runChecks } from '../doctor/index'
import { FLAGS, init } from './index'
import {
  keptCatalogs,
  LINGUI_VERSION,
  readSeedMessages,
  renderCatalogue,
  untranslated,
} from './locales'
import { peerPlan } from './steps'
import type { InitDeps } from './index'

const repos: string[] = []
afterEach(() => {
  for (const dir of repos.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function put(dir: string, path: string, content: string): void {
  mkdirSync(dirname(join(dir, path)), { recursive: true })
  writeFileSync(join(dir, path), content)
}

const read = (dir: string, path: string): string => readFileSync(join(dir, path), 'utf8')

/** A repo (`.git` marks the root) with a package.json and, optionally, more files. */
function repo(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(resolve(tmpdir(), 'basalt-init-'))
  repos.push(dir)
  mkdirSync(join(dir, '.git'))
  put(dir, 'package.json', JSON.stringify({ name: 'fixture', devDependencies: {} }))
  put(dir, 'bun.lock', '')
  for (const [path, content] of Object.entries(files)) put(dir, path, content)
  return dir
}

/** Every file under `dir` with its bytes, `.git` left out. */
function snapshot(dir: string): Record<string, string> {
  const files: Record<string, string> = {}
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name).slice(dir.length + 1)
    if (!path.startsWith('.git/')) files[path] = readFileSync(join(dir, path), 'utf8')
  }
  return files
}

type Outcome = { code: number; log: string; commands: string[][]; formats: string[][] }

/** Runs `init` with console captured, a recording package manager and a stub for the closing doctor. */
async function runInit(argv: string[], cwd: string, deps: InitDeps = {}): Promise<Outcome> {
  const saved = { log: console.log, error: console.error }
  const commands: string[][] = []
  const formats: string[][] = []
  let log = ''
  const sink = (...args: unknown[]): void => {
    log += `${args.join(' ')}\n`
  }
  console.log = sink
  console.error = sink
  try {
    const code = await init(argv, cwd, {
      run: (command) => (
        (command.includes('oxfmt') || command[1] === 'fmt' ? formats : commands).push(command),
        true
      ),
      doctor: async () => 0,
      // The oxlint and oxfmt path, on any local Bun; the `bun lint` path passes its own.
      bunVersion: '1.4.5',
      ...deps,
    })
    return { code, log, commands, formats }
  } finally {
    console.log = saved.log
    console.error = saved.error
  }
}

const manifestOf = (dir: string): Manifest => {
  const parsed = parseManifest(read(dir, '.basalt/manifest.json'))
  if ('error' in parsed) throw new Error(parsed.error)
  return parsed.manifest
}

const PROFILES: Profile[] = ['tokens', 'site', 'bridge', 'parts', 'app']

const STOCK_DIR = resolve(import.meta.dirname, '../../../tests/fixtures/stock')
const stockFile = (path: string): string => readFileSync(join(STOCK_DIR, path), 'utf8')
const VITE_TEMPLATE = 'create-vite-react-ts'

/** The untouched create-vite 9.4.0 files `init` looks at, at the paths create-vite writes them. */
const stockVite = (): Record<string, string> =>
  Object.fromEntries(
    [
      'vite.config.ts',
      'index.html',
      'src/main.tsx',
      'src/App.tsx',
      'src/App.css',
      'src/index.css',
    ].map((path) => [path, stockFile(`${VITE_TEMPLATE}/${path}`)]),
  )

const ENTRY =
  "@import 'basalt-ui/tailwind.css';\n@import './tokens.css';\n@import './basalt.tokens.css';\n@import '../.basalt/sources.css';\n"
const ROUTER_VITE = `import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { basalt } from 'basalt-ui/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    basalt(),
  ],
})
`

describe('init: the declaration', () => {
  it('exits 1 without --profile or with an unknown one, and writes nothing', async () => {
    const dir = repo()
    const before = snapshot(dir)
    for (const argv of [[], ['--no-install'], ['--profile', 'bogus']]) {
      const { code, log } = await runInit(argv, dir)
      expect(code).toBe(1)
      expect(log).toContain('--profile')
    }
    expect(snapshot(dir)).toEqual(before)
  })

  it('exits 1 on an unknown flag through the CLI dispatch, and for a bogus profile', async () => {
    const dir = repo()
    const saved = { log: console.log, error: console.error }
    console.log = console.error = () => {}
    try {
      expect(await run(['init', '--profile', 'bogus'], dir)).toBe(1)
      expect(await run(['init', '--profile', 'tokens', '--nope'], dir)).toBe(1)
      expect(await run(['init', '--no-merge-lint'], dir)).toBe(1)
    } finally {
      console.log = saved.log
      console.error = saved.error
    }
  })

  it('declares every --root with the profile', async () => {
    const dir = repo()
    const { code } = await runInit(
      ['--profile', 'bridge', '--root', 'apps/web/src', '--root', 'apps/admin/src'],
      dir,
    )
    expect(code).toBe(0)
    expect(manifestOf(dir).roots).toEqual({
      'apps/admin/src': 'bridge',
      'apps/web/src': 'bridge',
    })
    expect(manifestOf(dir).profile).toBe('bridge')
  })

  it('declares . when no --root is given', async () => {
    const dir = repo()
    await runInit(['--profile', 'tokens'], dir)
    expect(manifestOf(dir).roots).toEqual({ '.': 'tokens' })
  })

  it('refuses a path outside the repo', async () => {
    const dir = repo()
    for (const flag of [
      ['--root', '../x'],
      ['--tokens-out', '/tmp/t.css'],
    ]) {
      const { code, log } = await runInit(['--profile', 'tokens', ...flag], dir)
      expect(code).toBe(1)
      expect(log).toContain('relative to the repo root')
    }
  })

  it.each(['vite.config.ts', 'vite.config.cjs', 'index.html'])(
    'refuses a root that holds the app (%s), and names its src directory',
    async (file) => {
      const dir = repo({ [`apps/room/${file}`]: '' })
      const { code, log } = await runInit(['--profile', 'app', '--root', 'apps/room'], dir)
      expect(code).toBe(1)
      expect(log).toContain('not its source: use apps/room/src')
    },
  )

  it('seeds an --extra file that does not exist, and never over one that does', async () => {
    const dir = repo()
    const { code } = await runInit(
      ['--profile', 'tokens', '--tokens-out', 'src/tokens.css', '--extra', 'src/basalt.tokens.ts'],
      dir,
    )
    expect(code).toBe(0)
    expect(read(dir, 'src/basalt.tokens.ts')).toContain('export default')
    expect(existsSync(join(dir, 'src/basalt.tokens.css'))).toBe(true)
    const own = 'export default { series: { app: { a: { light: "#111111", dark: "#eeeeee" } } } }\n'
    put(dir, 'src/basalt.tokens.ts', own)
    await runInit(
      ['--profile', 'tokens', '--tokens-out', 'src/tokens.css', '--extra', 'src/basalt.tokens.ts'],
      dir,
    )
    expect(read(dir, 'src/basalt.tokens.ts')).toBe(own)
    expect(read(dir, 'src/basalt.tokens.css')).toContain('--basalt-app-a: #111111;')
  })

  it('imports the series sheet on a re-run over an entry that is already wired', async () => {
    const dir = repo({
      'vite.config.ts':
        "import react from '@vitejs/plugin-react'\nexport default { plugins: [react()] }\n",
      'src/index.css':
        "@import 'basalt-ui/tailwind.css';\n@import './tokens.css';\n@import '../.basalt/sources.css';\n",
    })
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    const wired =
      "@import 'basalt-ui/tailwind.css';\n@import './tokens.css';\n@import './basalt.tokens.css';\n@import '../.basalt/sources.css';\n"
    expect(read(dir, 'src/index.css')).toBe(wired)
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(read(dir, 'src/index.css')).toBe(wired)
  })

  it('keeps the series file the manifest records when --extra is not passed again', async () => {
    const dir = repo({ 'src/series.tokens.ts': 'export default { series: {} }\n' })
    await runInit(['--profile', 'app', '--root', 'src', '--extra', 'src/series.tokens.ts'], dir)
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    const { extra, tokens } = manifestOf(dir)
    expect(extra).toBe('src/series.tokens.ts')
    expect(tokens.filter((t) => t.flags.includes('--extra'))).toHaveLength(1)
    expect(existsSync(join(dir, 'src/basalt.tokens.ts'))).toBe(false)
  })

  it('gives an app profile the series file by default, a tokens one only by --extra', async () => {
    const app = repo()
    await runInit(['--profile', 'app', '--root', 'src'], app)
    expect(manifestOf(app).extra).toBe('src/basalt.tokens.ts')
    expect(existsSync(join(app, 'src/basalt.tokens.ts'))).toBe(true)
    const tokens = repo()
    await runInit(['--profile', 'tokens'], tokens)
    expect(manifestOf(tokens).extra).toBeUndefined()
    expect(existsSync(join(tokens, 'src/basalt.tokens.ts'))).toBe(false)
  })
})

describe('init: a tokens fixture', () => {
  const args = ['--profile', 'tokens', '--tokens-out', 'src/tokens.css', '--accent', '#0f8a7e']

  it('writes the manifest tokens[], the output and the stylelint preset, and no oxlint preset', async () => {
    const dir = repo({ 'src/page.astro': '<div>x</div>\n' })
    const { code } = await runInit(args, dir)
    expect(code).toBe(0)
    expect(manifestOf(dir).tokens).toEqual([
      { out: 'src/tokens.css', format: 'css', flags: ['--accent', '#0f8a7e'] },
    ])
    expect(read(dir, 'src/tokens.css').split('\n')[0]).toContain('@generated')
    expect(existsSync(join(dir, '.stylelintrc.basalt.json'))).toBe(true)
    expect(existsSync(join(dir, '.oxlintrc.basalt.json'))).toBe(false)
    expect(existsSync(join(dir, '.oxlintrc.json'))).toBe(false)
    expect(existsSync(join(dir, '.claude'))).toBe(false)
    expect(existsSync(join(dir, 'DESIGN.md'))).toBe(false)
  })

  it('stylelint with that config flags a seeded .astro offender and ignores the tokens file', async () => {
    const dir = repo({
      'src/offender.astro': '---\n---\n<div>x</div>\n<style>\n  .a { color: #ff0000; }\n</style>\n',
    })
    await runInit(args, dir)
    const { results } = await stylelint.lint({
      files: [join(dir, 'src/**/*.{css,astro}')],
      configFile: join(dir, '.stylelintrc.basalt.json'),
      cwd: dir,
      allowEmptyInput: false,
    })
    const bySource = new Map(results.map((r) => [r.source?.slice(dir.length + 1), r]))
    expect(bySource.get('src/offender.astro')?.warnings.map((w) => w.rule)).toContain(
      'color-no-hex',
    )
    const tokens = bySource.get('src/tokens.css')
    expect(tokens === undefined || tokens.ignored === true).toBe(true)
    expect(tokens?.warnings ?? []).toEqual([])
  })

  it('declares a json row without --selector and an extra row beside the sheet', async () => {
    const dir = repo({ 'src/basalt.tokens.ts': 'export default { series: {}, vars: {} }\n' })
    const { code } = await runInit(
      [...args, '--tokens-json-out', 'src/tokens.json', '--extra', 'src/basalt.tokens.ts'],
      dir,
    )
    expect(code).toBe(0)
    const { tokens, extra } = manifestOf(dir)
    expect(extra).toBe('src/basalt.tokens.ts')
    expect(tokens.map((t) => [t.out, t.format])).toEqual([
      ['src/tokens.css', 'css'],
      ['src/tokens.json', 'json'],
      ['src/basalt.tokens.css', 'css'],
    ])
    expect(tokens[1]?.flags).toEqual(['--accent', '#0f8a7e', '--format', 'json'])
    expect(tokens[2]?.flags).toEqual(['--extra', 'src/basalt.tokens.ts'])
    expect(existsSync(join(dir, 'src/basalt.tokens.css'))).toBe(true)
  })
})

describe('init: presets by profile', () => {
  it('a bridge fixture gets both presets, an extending .oxlintrc.json and the agent layer', async () => {
    const dir = repo({ 'src/main.tsx': 'export {}\n' })
    expect((await runInit(['--profile', 'bridge', '--root', 'src'], dir)).code).toBe(0)
    const oxlint = JSON.parse(read(dir, '.oxlintrc.basalt.json')) as { jsPlugins: string[] }
    expect(oxlint.jsPlugins).toContain('basalt-ui/lint')
    expect(existsSync(join(dir, '.stylelintrc.basalt.json'))).toBe(true)
    expect(JSON.parse(read(dir, '.oxlintrc.json'))).toEqual({
      extends: ['./.oxlintrc.basalt.json'],
      settings: ruleSettings(SLOTS),
    })
    expect(existsSync(join(dir, '.claude/rules'))).toBe(true)
    expect(read(dir, 'AGENTS.md')).toContain('basalt:begin')
  })

  it('a tokens fixture gets no oxlint preset', async () => {
    const dir = repo()
    await runInit(['--profile', 'tokens'], dir)
    expect(existsSync(join(dir, '.oxlintrc.basalt.json'))).toBe(false)
    expect(existsSync(join(dir, '.stylelintrc.basalt.json'))).toBe(true)
  })

  it('each oxlint profile gets its own shipped preset (page-root runs at app only)', async () => {
    const presets = new Set<string>()
    for (const profile of PROFILES.filter((p) => p !== 'tokens')) {
      const dir = repo()
      await runInit(['--profile', profile, '--root', 'src'], dir)
      presets.add(read(dir, '.oxlintrc.basalt.json'))
    }
    expect(presets.size).toBe(4)
  })

  it("drops create-vite's stock only-export-components rule and keeps the rest", async () => {
    const stock = {
      rules: {
        'react/only-export-components': ['warn', { allowConstantExport: true }],
        'no-console': 'warn',
      },
    }
    const dir = repo({ '.oxlintrc.json': JSON.stringify(stock) })
    await runInit(['--profile', 'bridge', '--root', 'src'], dir)
    expect(JSON.parse(read(dir, '.oxlintrc.json'))).toEqual({
      rules: { 'no-console': 'warn' },
      extends: ['./.oxlintrc.basalt.json'],
      settings: ruleSettings(SLOTS),
    })
  })

  it('prints the line to delete when the only-export-components rule has another shape', async () => {
    const custom = {
      rules: { 'react/only-export-components': ['error', { allowExportNames: ['x'] }] },
    }
    const dir = repo({ '.oxlintrc.json': JSON.stringify(custom) })
    const { log } = await runInit(['--profile', 'bridge', '--root', 'src'], dir)
    expect(JSON.parse(read(dir, '.oxlintrc.json')).rules).toEqual(custom.rules)
    expect(log).toContain('delete react/only-export-components')
  })

  it('extends a commented .oxlintrc.json by printing the line, never rewriting it', async () => {
    const dir = repo({ '.oxlintrc.json': '{\n  // mine\n  "rules": {}\n}\n' })
    const { code, log } = await runInit(['--profile', 'bridge', '--root', 'src'], dir)
    expect(code).toBe(0)
    expect(read(dir, '.oxlintrc.json')).toBe('{\n  // mine\n  "rules": {}\n}\n')
    expect(log).toContain('"./.oxlintrc.basalt.json" to "extends"')
    expect(log).toContain('copy `settings.shadcn` and `settings.jsx-a11y`')
  })
})

describe('init: the budget, the install and the seeds', () => {
  it('seeds .basalt/budget.json with seedBudget(profile) and it reads back', async () => {
    for (const profile of PROFILES) {
      const dir = repo()
      await runInit(['--profile', profile], dir)
      const read = readBudget(dir)
      expect('budget' in read && read.budget).toEqual({
        ...seedBudget(profile),
        rootFloors: { '.': profile },
      })
    }
  })

  it('never overwrites an existing budget', async () => {
    const dir = repo({
      '.basalt/budget.json': JSON.stringify({ ...seedBudget('app'), ejects: 7 }),
    })
    await runInit(['--profile', 'app'], dir)
    const read = readBudget(dir)
    expect('budget' in read && read.budget.ejects).toBe(7)
  })

  it('installs the tokens peers at their declared range, saved exact, with the lockfile’s package manager, never bunx', async () => {
    const dir = repo()
    const { commands } = await runInit(['--profile', 'tokens'], dir)
    expect(commands).toHaveLength(1)
    const [command] = commands
    expect(command?.slice(0, 4)).toEqual(['bun', 'add', '--dev', '--exact'])
    expect(command?.slice(4).map((spec) => spec.replace(/@[\^~]?\d.*$/, ''))).toEqual([
      'stylelint',
      'postcss-html',
      'oxfmt',
    ])
    expect(command?.slice(4).every((spec) => /@[\^~]?\d+\.\d+\.\d+$/.test(spec))).toBe(true)
  })

  it('bridge adds the frame peers, oxlint and @shadcn/lint; pnpm and npm lockfiles pick their own command', async () => {
    const dir = repo()
    const { commands } = await runInit(['--profile', 'bridge', '--root', 'src'], dir)
    const names = (command: string[] | undefined): string[] =>
      (command ?? [])
        .filter((arg, i) => i > 1 && !arg.startsWith('-'))
        .map((s) => s.replace(/@[\d~^].*$/, ''))
    expect(commands[0]?.slice(0, 3)).toEqual(['bun', 'add', '--exact'])
    expect(names(commands[0])).toEqual(['tailwindcss'])
    expect(commands[1]?.slice(0, 4)).toEqual(['bun', 'add', '--dev', '--exact'])
    expect(names(commands[1])).toEqual([
      'stylelint',
      'postcss-html',
      'oxlint',
      '@shadcn/lint',
      'oxfmt',
      '@tailwindcss/vite',
      'basalt-config',
    ])

    const pnpm = repo({ 'pnpm-lock.yaml': '' })
    rmSync(join(pnpm, 'bun.lock'))
    expect((await runInit(['--profile', 'tokens'], pnpm)).commands[0]?.[0]).toBe('pnpm')
    const npm = repo()
    rmSync(join(npm, 'bun.lock'))
    expect((await runInit(['--profile', 'tokens'], npm)).commands[0]?.slice(0, 2)).toEqual([
      'npm',
      'install',
    ])
  })

  it('prints an install line a shell runs unchanged, its peer range quoted', async () => {
    const { log } = await runInit(['--profile', 'app', '--root', 'src', '--no-install'], repo())
    const line = log.split('\n').find((l) => l.includes('install the peers') && l.includes('--dev'))
    expect(line).toContain("'basalt-config@^1.1.1 || ^2.0.0'")
  })

  it('installs neither oxlint nor oxfmt on Bun 1.5, and writes the format script on bun fmt', async () => {
    const dir = repo()
    const run = await runInit(['--profile', 'app', '--root', 'src'], dir, { bunVersion: '1.5.0' })
    const names = [...run.commands, ...run.formats]
      .flat()
      .map((spec) => spec.replace(/@[\d~^].*$/, ''))
    expect(names).toContain('basalt-config')
    expect(names).toContain('@shadcn/lint')
    expect(names).not.toContain('oxlint')
    expect(run.commands.flat().some((spec) => spec.startsWith('oxfmt@'))).toBe(false)
    expect(
      run.formats.every((command) => command.slice(0, 3).join(' ') === 'bun fmt --no-script'),
    ).toBe(true)
    expect(
      (JSON.parse(read(dir, 'package.json')) as { scripts: Record<string, string> }).scripts,
    ).toMatchObject({
      format: 'bun fmt --no-script',
    })
  })

  it('skips the install when the peers already sit at their pins', async () => {
    const dir = repo()
    const first = await runInit(['--profile', 'app', '--root', 'src'], dir)
    const pins = Object.fromEntries(
      first.commands.flatMap((command) =>
        command
          .filter((arg) => !arg.startsWith('-') && arg.lastIndexOf('@') > 0)
          .map((spec) => {
            const at = spec.lastIndexOf('@')
            return [spec.slice(0, at), spec.slice(at + 1)]
          }),
      ),
    )
    put(dir, 'package.json', JSON.stringify({ name: 'fixture', devDependencies: pins }))
    expect((await runInit(['--profile', 'app', '--root', 'src'], dir)).commands).toEqual([])
  })

  it('leaves a newer in-range version of a peer alone on a second init', async () => {
    const dir = repo()
    put(
      dir,
      'package.json',
      JSON.stringify({ name: 'fixture', dependencies: { '@tanstack/react-query': '5.199.0' } }),
    )
    const { commands } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(commands.flat().join(' ')).not.toContain('@tanstack/react-query')
  })

  it('keeps a newer in-range @tanstack/router-plugin and pins it only where it is older or absent', async () => {
    const withPlugin = (spec: string): string => {
      const dir = repo()
      put(
        dir,
        'package.json',
        JSON.stringify({ name: 'fixture', devDependencies: { '@tanstack/router-plugin': spec } }),
      )
      return dir
    }
    const newer = await runInit(['--profile', 'app', '--root', 'src'], withPlugin('^1.170.3'))
    expect(newer.commands.flat().join(' ')).not.toContain('@tanstack/router-plugin')
    expect(newer.commands.flat().some((arg) => arg.startsWith('@tailwindcss/vite@'))).toBe(true)

    const older = await runInit(['--profile', 'app', '--root', 'src'], withPlugin('1.100.0'))
    expect(older.commands.flat().join(' ')).toContain('@tanstack/router-plugin@1.170.3')
  })

  it('prints one line for a dependency the app already had whose version it changes, and none for a kept one', async () => {
    const dir = repo()
    put(
      dir,
      'package.json',
      JSON.stringify({
        name: 'fixture',
        devDependencies: { oxlint: '^1.90.0', '@tanstack/router-plugin': '^1.170.3' },
      }),
    )
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    const changed = log
      .split('\n')
      .filter((line) => line.includes('is outside what basalt-ui supports'))
    expect(changed).toHaveLength(1)
    expect(changed[0]).toMatch(/^peers: oxlint \^1\.90\.0 is outside .*installing \d+\.\d+\.\d+$/)
  })

  it('reinstalls a ranged peer declared outside its range and keeps one inside it', async () => {
    const dir = repo()
    put(
      dir,
      'package.json',
      JSON.stringify({
        name: 'fixture',
        devDependencies: { tailwindcss: '^3.4.17', '@tailwindcss/vite': '^4.3.9' },
      }),
    )
    const { commands, log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    const args = commands.flat()
    expect(args.some((arg) => arg.startsWith('tailwindcss@'))).toBe(true)
    expect(args.some((arg) => arg.startsWith('@tailwindcss/vite@'))).toBe(false)
    expect(log).toContain('peers: tailwindcss ^3.4.17 is outside what basalt-ui supports')
  })

  it('installs every peer the app profile needs, and no oxfmt for a Prettier repo', async () => {
    const { commands } = await runInit(['--profile', 'app', '--root', 'src'], repo())
    const all = commands.flat().map((s) => s.replace(/@[\d~^].*$/, ''))
    for (const name of [
      'tailwindcss',
      '@tailwindcss/vite',
      '@tanstack/react-query',
      '@tanstack/react-router',
      '@tanstack/router-plugin',
      'lucide-react',
      'oxlint',
      'oxfmt',
    ]) {
      expect(all).toContain(name)
    }
    const engines = Object.keys(
      (
        JSON.parse(readFileSync(join(packageRoot(), 'package.json'), 'utf8')) as {
          dependencies: Record<string, string>
        }
      ).dependencies,
    )
    expect(all.filter((name) => engines.includes(name))).toEqual([])
    const prettier = repo({ '.prettierignore': 'dist\n' })
    const kept = await runInit(['--profile', 'app', '--root', 'src'], prettier)
    expect(kept.commands.flat().join(' ')).not.toContain('oxfmt')
  })

  it('installs lucide-react for the app profile only, and keeps the version an app declares', async () => {
    const { commands } = await runInit(['--profile', 'app', '--root', 'src'], repo())
    expect(commands.flat()).toContain('lucide-react@^1.74.0')
    expect(peerPlan(packageRoot(), 'app', false).runtime).toHaveProperty('lucide-react', '^1.74.0')
    for (const profile of PROFILES.filter((p) => p !== 'app')) {
      expect(peerPlan(packageRoot(), profile, false).runtime, profile).not.toHaveProperty(
        'lucide-react',
      )
    }
    const declared = repo()
    put(
      declared,
      'package.json',
      JSON.stringify({ name: 'fixture', dependencies: { 'lucide-react': '^0.460.0' } }),
    )
    const kept = await runInit(['--profile', 'app', '--root', 'src'], declared)
    expect(kept.commands.flat().join(' ')).not.toContain('lucide-react')
  })

  it('gives a new app TypeScript 7, keeps a declared one, and leaves the other profiles alone', async () => {
    const native = /@7\.\d+\.\d+$/
    expect(peerPlan(packageRoot(), 'app', false).dev['typescript']).toMatch(/^7\.\d+\.\d+$/)
    const { commands } = await runInit(['--profile', 'app', '--root', 'src'], repo())
    expect(commands.flat().find((s) => s.startsWith('typescript@'))).toMatch(native)
    for (const profile of PROFILES.filter((p) => p !== 'app' && p !== 'site')) {
      expect(peerPlan(packageRoot(), profile, false).dev, profile).not.toHaveProperty('typescript')
    }
    // A site type-checks with `astro check`, which needs the 6.0 compiler API.
    expect(peerPlan(packageRoot(), 'site', false).dev['typescript']).toMatch(/^6\.\d+\.\d+$/)
    const declared = repo()
    put(
      declared,
      'package.json',
      JSON.stringify({ name: 'fixture', devDependencies: { typescript: '~5.9.3' } }),
    )
    const kept = await runInit(['--profile', 'app', '--root', 'src'], declared)
    expect(kept.commands.flat().join(' ')).not.toContain('typescript@')
    // A sibling installs into its own package; the repo root's TypeScript is the app's.
    for (const field of ['dependencies', 'devDependencies']) {
      const root = repo()
      put(root, 'package.json', JSON.stringify({ name: 'root', [field]: { typescript: '~5.9.3' } }))
      put(root, 'apps/web/package.json', JSON.stringify({ name: 'web', basalt: { sibling: true } }))
      const sibling = await runInit(['--profile', 'app', '--root', 'src'], join(root, 'apps/web'))
      const added = sibling.commands.flat().join(' ')
      expect(added, field).toContain('lucide-react@')
      expect(added, field).not.toContain('typescript@')
    }
  })

  it('installs the peers into the workspace app package, never the workspace root', async () => {
    const workspace = repo({
      'apps/room/package.json': JSON.stringify({
        name: 'room',
        dependencies: { 'basalt-ui': '3.0.0' },
      }),
      'apps/arena/package.json': JSON.stringify({
        name: 'arena',
        dependencies: { 'basalt-ui': '3.0.0' },
      }),
      'apps/room/index.html': '<!doctype html>\n',
      'apps/arena/index.html': '<!doctype html>\n',
      'bun.lock': '',
    })
    put(
      workspace,
      'package.json',
      JSON.stringify({ name: 'root', private: true, workspaces: ['apps/*'] }),
    )
    const dirs: string[] = []
    await runInit(['--profile', 'app', '--root', 'apps/room/src'], workspace, {
      run: (command, dir) => {
        if (!command.includes('oxfmt')) dirs.push(dir)
        return true
      },
      doctor: async () => 0,
    })
    expect(dirs.length).toBeGreaterThan(0)
    expect(new Set(dirs)).toEqual(new Set([join(workspace, 'apps/room')]))
    expect(JSON.parse(read(workspace, 'package.json')).dependencies).toBeUndefined()
  })

  it('deletes the stock lint config beside a workspace app, and keeps a changed one', async () => {
    const stock = readFileSync(
      resolve(packageRoot(), 'tests/fixtures/stock/create-vite-react-ts/.oxlintrc.json'),
      'utf8',
    )
    const mine = '{ "rules": {} }\n'
    const workspace = repo({
      'apps/room/package.json': JSON.stringify({ name: 'room' }),
      'apps/room/src/a.ts': 'export const a = 1\n',
      'apps/room/.oxlintrc.json': stock,
      'apps/hall/package.json': JSON.stringify({ name: 'hall' }),
      'apps/hall/src/a.ts': 'export const a = 1\n',
      'apps/hall/.oxlintrc.json': mine,
    })
    put(workspace, 'package.json', JSON.stringify({ name: 'root', workspaces: ['apps/*'] }))

    await runInit(
      ['--profile', 'bridge', '--root', 'apps/room/src', '--root', 'apps/hall/src'],
      workspace,
    )

    expect(existsSync(join(workspace, 'apps/room/.oxlintrc.json'))).toBe(false)
    expect(read(workspace, 'apps/hall/.oxlintrc.json')).toBe(mine)
  })

  it('judges a workspace app on its own TypeScript, not the workspace root one', async () => {
    const workspace = repo({
      'apps/room/package.json': JSON.stringify({
        name: 'room',
        dependencies: { 'basalt-ui': '3.0.0' },
      }),
      'apps/room/index.html': '<!doctype html>\n',
    })
    put(
      workspace,
      'package.json',
      JSON.stringify({
        name: 'root',
        workspaces: ['apps/*'],
        devDependencies: { typescript: '~5.9.3' },
      }),
    )
    const { commands } = await runInit(['--profile', 'app', '--root', 'apps/room/src'], workspace)
    expect(commands.flat().some((arg) => arg.startsWith('typescript@'))).toBe(true)
  })

  it('places the peers and TypeScript in a pnpm workspace app that pnpm-workspace.yaml lists', async () => {
    const workspace = repo({
      'apps/room/package.json': JSON.stringify({
        name: 'room',
        dependencies: { 'basalt-ui': '3.0.0' },
      }),
      'apps/room/index.html': '<!doctype html>\n',
      'pnpm-lock.yaml': '',
      'pnpm-workspace.yaml': "packages:\n  - 'apps/*'\n",
    })
    put(
      workspace,
      'package.json',
      JSON.stringify({ name: 'root', devDependencies: { typescript: '~5.9.3' } }),
    )
    const runs: { command: readonly string[]; dir: string }[] = []
    await runInit(['--profile', 'app', '--root', 'apps/room/src'], workspace, {
      run: (command, dir) => {
        if (!command.includes('oxfmt')) runs.push({ command, dir })
        return true
      },
      doctor: async () => 0,
    })
    expect(new Set(runs.map((r) => r.dir))).toEqual(new Set([join(workspace, 'apps/room')]))
    const added = runs.flatMap((r) => r.command)
    expect(added.some((arg) => arg.startsWith('typescript@'))).toBe(true)
    expect(added).not.toContain('-w')
  })

  it('names the app package in the printed install, and prints it for a workspace whose app is unknown', async () => {
    const files = {
      'apps/room/package.json': JSON.stringify({
        name: 'room',
        dependencies: { 'basalt-ui': '3.0.0' },
      }),
      'apps/arena/package.json': JSON.stringify({
        name: 'arena',
        dependencies: { 'basalt-ui': '3.0.0' },
      }),
      'apps/room/index.html': '<!doctype html>\n',
      'apps/arena/index.html': '<!doctype html>\n',
    }
    const workspace = repo(files)
    put(workspace, 'package.json', JSON.stringify({ name: 'root', workspaces: ['apps/*'] }))
    const named = await runInit(
      ['--profile', 'app', '--root', 'apps/room/src', '--no-install'],
      workspace,
    )
    expect(named.log).toMatch(/install the peers \(--no-install\): in apps\/room: bun add/)

    const ambiguous = repo(files)
    put(ambiguous, 'package.json', JSON.stringify({ name: 'root', workspaces: ['apps/*'] }))
    const ran = await runInit(['--profile', 'app', '--root', 'src'], ambiguous)
    expect(ran.commands).toEqual([])
    expect(ran.log).toContain('install the peers (run it in the app package;')
    expect(JSON.parse(read(ambiguous, 'package.json')).dependencies).toBeUndefined()

    // pnpm adds at the workspace root with -w; the line printed for the app package carries no -w.
    const pnpm = repo(files)
    rmSync(join(pnpm, 'bun.lock'))
    put(pnpm, 'pnpm-lock.yaml', '')
    put(pnpm, 'pnpm-workspace.yaml', "packages:\n  - 'apps/*'\n")
    put(pnpm, 'package.json', JSON.stringify({ name: 'root', workspaces: ['apps/*'] }))
    const printed = await runInit(['--profile', 'app', '--root', 'src'], pnpm)
    expect(printed.log).toMatch(/run it in the app package;.*: pnpm add /)
    expect(printed.log).not.toMatch(/pnpm add [^\n]* -w /)
  })

  it('rewrites a ranged peer to the resolved version where the repo saves exact versions', async () => {
    const dir = repo({ 'bunfig.toml': '[install]\nexact = true\n', 'bun.lock': '' })
    put(dir, 'package.json', JSON.stringify({ name: 'fixture' }))
    await runInit(['--profile', 'app', '--root', 'src'], dir, {
      run: (command) => {
        if (command.includes('oxfmt')) return true
        const add = command.includes('--dev') ? 'devDependencies' : 'dependencies'
        const pkg = JSON.parse(read(dir, 'package.json'))
        for (const spec of command.filter((a) => /^@?[^@]+@/.test(a))) {
          const name = spec.slice(0, spec.lastIndexOf('@'))
          const range = spec.slice(name.length + 1)
          pkg[add] = { ...pkg[add], [name]: range }
          put(dir, `node_modules/${name}/package.json`, JSON.stringify({ name, version: '9.8.7' }))
        }
        put(dir, 'package.json', JSON.stringify(pkg, null, 2))
        return true
      },
      doctor: async () => 0,
    })
    const pkg = JSON.parse(read(dir, 'package.json'))
    expect(pkg.dependencies['lucide-react']).toBe('9.8.7')
    expect(pkg.dependencies['@tanstack/react-query']).toBe('9.8.7')
    expect(pkg.devDependencies['@tailwindcss/vite']).toBe('9.8.7')
    expect(JSON.stringify(pkg)).not.toMatch(/"\^/)
  })

  it("a sibling app takes the repo root's exact-version setting", async () => {
    const root = repo({ 'bunfig.toml': '[install]\nexact = true\n', 'bun.lock': '' })
    put(root, 'package.json', JSON.stringify({ name: 'root' }))
    put(root, 'apps/web/package.json', JSON.stringify({ name: 'web', basalt: { sibling: true } }))
    const app = join(root, 'apps/web')
    await runInit(['--profile', 'app', '--root', 'src'], app, {
      run: (command) => {
        if (command.includes('oxfmt')) return true
        const add = command.includes('--dev') ? 'devDependencies' : 'dependencies'
        const pkg = JSON.parse(read(app, 'package.json'))
        for (const spec of command.filter((a) => /^@?[^@]+@/.test(a))) {
          const name = spec.slice(0, spec.lastIndexOf('@'))
          pkg[add] = { ...pkg[add], [name]: spec.slice(name.length + 1) }
          put(app, `node_modules/${name}/package.json`, JSON.stringify({ name, version: '9.8.7' }))
        }
        put(app, 'package.json', JSON.stringify(pkg, null, 2))
        return true
      },
      doctor: async () => 0,
    })
    expect(JSON.stringify(JSON.parse(read(app, 'package.json')))).not.toMatch(/"\^/)
  })

  it('--no-install runs no command and prints it', async () => {
    const dir = repo()
    const { code, commands, log } = await runInit(['--profile', 'tokens', '--no-install'], dir)
    expect(code).toBe(0)
    expect(commands).toEqual([])
    expect(log).toContain('bun add --dev --exact stylelint@')
    expect(log).toContain('doctor not run')
  })

  it('exits 1 and names the command when the install fails, but still places the files', async () => {
    const dir = repo()
    const { code, log } = await runInit(['--profile', 'tokens'], dir, { run: () => false })
    expect(code).toBe(1)
    expect(log).toContain('the peer install failed: bun add')
    expect(existsSync(join(dir, '.stylelintrc.basalt.json'))).toBe(true)
  })

  it('seeds DESIGN.md above tokens, only when no declared root has one', async () => {
    const plain = repo()
    await runInit(['--profile', 'app', '--root', 'src'], plain)
    expect(read(plain, 'DESIGN.md')).toContain('fixture')
    expect(read(plain, 'DESIGN.md')).toContain('src/basalt.tokens.ts')

    const owned = repo({ 'apps/web/DESIGN.md': '# mine\n' })
    await runInit(['--profile', 'app', '--root', 'apps/web/src'], owned)
    expect(existsSync(join(owned, 'DESIGN.md'))).toBe(false)
  })

  it('writes the formatter ignore, the generated token sheets included, merging into an existing .oxfmtrc.json', async () => {
    const dir = repo({
      '.oxfmtrc.json': JSON.stringify({ semi: false, ignorePatterns: ['dist/**'] }),
    })
    await runInit(['--profile', 'bridge', '--root', 'src'], dir)
    const config = JSON.parse(read(dir, '.oxfmtrc.json')) as {
      semi: boolean
      ignorePatterns: string[]
    }
    expect(config.semi).toBe(false)
    expect(config.ignorePatterns).toEqual([
      'dist/**',
      '.basalt/**',
      '.claude/**',
      'src/tokens.css',
      'src/basalt.tokens.css',
      '.oxlintrc.basalt.json',
      '.stylelintrc.basalt.json',
    ])
  })

  it('writes no second oxfmt config beside oxfmt.config.ts, and prints the ignore lines', async () => {
    for (const name of ['oxfmt.config.ts', '.oxfmtrc.jsonc']) {
      const dir = repo({ [name]: "export default { ignorePatterns: ['dist/**'] }\n" })
      const { log } = await runInit(['--profile', 'bridge', '--root', 'src'], dir)
      expect(existsSync(join(dir, '.oxfmtrc.json'))).toBe(false)
      expect(read(dir, name)).toBe("export default { ignorePatterns: ['dist/**'] }\n")
      expect(log).toContain(`add to ignorePatterns in ${name}`)
      expect(log).toContain('src/tokens.css')
      expect(JSON.parse(read(dir, 'package.json')).scripts?.format).toBe('oxfmt .')
    }
  })

  it("a sibling app writes no .oxfmtrc.json beside the repo root's oxfmt.config.ts", async () => {
    const root = repo({ 'oxfmt.config.ts': 'export default {}\n' })
    put(root, 'apps/web/package.json', JSON.stringify({ name: 'web', basalt: { sibling: true } }))
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], join(root, 'apps/web'))
    expect(existsSync(join(root, 'apps/web/.oxfmtrc.json'))).toBe(false)
    expect(log).toContain('add to ignorePatterns in ../../oxfmt.config.ts')
  })

  it("a sibling app adds no lint or format script beside the repo root's Makefile", async () => {
    const root = repo({ Makefile: 'check-v3:\n\ttrue\n' })
    put(root, 'apps/web/package.json', JSON.stringify({ name: 'web', basalt: { sibling: true } }))
    await runInit(['--profile', 'app', '--root', 'src'], join(root, 'apps/web'))
    const scripts = JSON.parse(read(root, 'apps/web/package.json')).scripts ?? {}
    expect(scripts.lint).toBeUndefined()
    expect(scripts.format).toBeUndefined()
  })

  it('adds no root lint or format script beside a Makefile or a check script', async () => {
    const made = repo({ Makefile: 'check:\n\ttrue\n' })
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], made)
    const scripts = JSON.parse(read(made, 'package.json')).scripts ?? {}
    expect(scripts.lint).toBeUndefined()
    expect(scripts.format).toBeUndefined()
    expect(log).toContain('run `basalt-ui lint` from the Makefile or the check script')

    const gated = repo()
    put(
      gated,
      'package.json',
      JSON.stringify({ name: 'fixture', scripts: { check: 'make check' } }),
    )
    await runInit(['--profile', 'app', '--root', 'src'], gated)
    const gatedScripts = JSON.parse(read(gated, 'package.json')).scripts
    expect(gatedScripts.check).toBe('make check')
    expect(gatedScripts.lint).toBeUndefined()
    expect(gatedScripts.format).toBeUndefined()
  })

  it("an app ignores the router's generated tree for the linter and the formatter", async () => {
    const dir = repo({ '.oxlintrc.json': JSON.stringify({ extends: ['./.oxlintrc.basalt.json'] }) })
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    const lint = JSON.parse(read(dir, '.oxlintrc.json')) as { ignorePatterns: string[] }
    const fmt = JSON.parse(read(dir, '.oxfmtrc.json')) as { ignorePatterns: string[] }
    expect(lint.ignorePatterns).toEqual(['src/routeTree.gen.ts'])
    expect(fmt.ignorePatterns).toContain('src/routeTree.gen.ts')
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect((JSON.parse(read(dir, '.oxlintrc.json')) as typeof lint).ignorePatterns).toEqual([
      'src/routeTree.gen.ts',
    ])
  })

  it('appends to a .prettierignore for a prettier repo', async () => {
    const dir = repo({ '.prettierignore': 'dist' })
    await runInit(['--profile', 'tokens'], dir)
    expect(read(dir, '.prettierignore')).toBe(
      'dist\n.basalt/**\n.claude/**\ntokens.css\n.oxlintrc.basalt.json\n.stylelintrc.basalt.json\n',
    )
    expect(existsSync(join(dir, '.oxfmtrc.json'))).toBe(false)
  })

  it('replaces the stock vite.config and index.css whole, and the rendered ones again on a re-run', async () => {
    const dir = repo(stockVite())
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(read(dir, 'vite.config.ts')).toBe(ROUTER_VITE)
    expect(read(dir, 'src/index.css')).toBe(ENTRY)
    expect(log).toContain('vite.config.ts: added the Vite plugins')
    const once = snapshot(dir)
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(snapshot(dir)).toEqual(once)
  })

  it.each(['cjs', 'cts'])(
    'finds a vite.config.%s: keeps a custom one and still wires the stylesheet',
    async (ext) => {
      const config = `vite.config.${ext}`
      const text = 'module.exports = { custom: true }\n'
      const dir = repo({
        [config]: text,
        'src/index.css': stockFile(`${VITE_TEMPLATE}/src/index.css`),
      })
      const { log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
      expect(read(dir, config)).toBe(text)
      expect(read(dir, 'src/index.css')).toBe(ENTRY)
      expect(log).toContain(`kept ${config}: not the stock create-vite config`)
    },
  )

  it('picks the config Vite loads when two exist: vite.config.js before vite.config.ts', async () => {
    const stock = stockFile(`${VITE_TEMPLATE}/vite.config.ts`)
    const dir = repo({
      'vite.config.js': 'export default {}\n',
      'vite.config.ts': stock,
    })
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(read(dir, 'vite.config.ts')).toBe(stock)
    expect(log).toContain('kept vite.config.js: not the stock create-vite config')
  })

  it('renders the plain list for a code-routed app and the Start list for --start', async () => {
    const plain = repo({
      ...stockVite(),
      'src/main.tsx': 'const router = createBasaltRouter({})\n',
    })
    await runInit(['--profile', 'app', '--root', 'src'], plain)
    expect(read(plain, 'vite.config.ts')).toContain('plugins: [react(), tailwindcss(), basalt()]')
    const start = repo(stockVite())
    await runInit(['--profile', 'app', '--start', '--root', 'src'], start)
    expect(read(start, 'vite.config.ts')).toContain(
      "import { tanstackStart } from '@tanstack/react-start/plugin/vite'",
    )
  })

  it('leaves a vite.config and a stylesheet it does not recognise byte-identical, and says so', async () => {
    const config =
      "import react from '@vitejs/plugin-react'\nexport default { plugins: [react()] }\n"
    const sheet = ':root { --gap: 4px; color-scheme: light dark }\n.sidebar { width: 12rem }\n'
    const dir = repo({ 'vite.config.ts': config, 'src/index.css': sheet })
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(read(dir, 'vite.config.ts')).toBe(config)
    expect(read(dir, 'src/index.css')).toBe(sheet)
    expect(log).toContain(
      'kept vite.config.ts: not the stock create-vite config; doctor names the plugins it needs',
    )
    expect(log).toContain('kept src/index.css: not the stock create-vite stylesheet')
    expect(log).not.toContain('to do: import { basalt }')
  })

  it('ignores .basalt/sources.css, the shot rounds and the last-shot pointer beside the Vite config, once', async () => {
    const vite = {
      'vite.config.ts':
        "import react from '@vitejs/plugin-react'\nexport default { plugins: [react()] }\n",
    }
    const fresh = repo(vite)
    await runInit(['--profile', 'app', '--root', 'src'], fresh)
    expect(read(fresh, '.gitignore')).toBe(
      '.basalt/sources.css\nshots-*/\n.basalt/last-shot.json\ntest-results/\nplaywright-report/\n',
    )
    await runInit(['--profile', 'app', '--root', 'src'], fresh)
    expect(read(fresh, '.gitignore')).toBe(
      '.basalt/sources.css\nshots-*/\n.basalt/last-shot.json\ntest-results/\nplaywright-report/\n',
    )

    const existing = repo({ ...vite, '.gitignore': 'node_modules\ndist' })
    await runInit(['--profile', 'app', '--root', 'src'], existing)
    expect(read(existing, '.gitignore')).toBe(
      'node_modules\ndist\n.basalt/sources.css\nshots-*/\n.basalt/last-shot.json\ntest-results/\nplaywright-report/\n',
    )

    const listed = repo({ ...vite, '.gitignore': '/.basalt/sources.css\nshots-*/\n' })
    await runInit(['--profile', 'app', '--root', 'src'], listed)
    expect(read(listed, '.gitignore')).toBe(
      '/.basalt/sources.css\nshots-*/\n.basalt/last-shot.json\ntest-results/\nplaywright-report/\n',
    )

    const half = repo({ ...vite, '.gitignore': '.basalt/sources.css\n' })
    await runInit(['--profile', 'app', '--root', 'src'], half)
    expect(read(half, '.gitignore')).toBe(
      '.basalt/sources.css\nshots-*/\n.basalt/last-shot.json\ntest-results/\nplaywright-report/\n',
    )

    const below = repo({ 'apps/web/vite.config.ts': vite['vite.config.ts'] })
    await runInit(['--profile', 'app', '--root', 'apps/web/src'], below)
    expect(read(below, 'apps/web/.gitignore')).toBe(
      '.basalt/sources.css\nshots-*/\n.basalt/last-shot.json\n',
    )
    // `shot` run at the install root writes there too.
    expect(read(below, '.gitignore')).toStartWith('shots-*/\n.basalt/last-shot.json\n')
  })

  it('points the css at the .basalt/sources.css next to the Vite config, below the repo root', async () => {
    const dir = repo({
      'apps/web/vite.config.ts': stockFile(`${VITE_TEMPLATE}/vite.config.ts`),
      'apps/web/src/index.css': stockFile(`${VITE_TEMPLATE}/src/index.css`),
    })
    await runInit(['--profile', 'app', '--root', 'apps/web/src'], dir)
    expect(read(dir, 'apps/web/src/index.css')).toBe(ENTRY)
  })

  it('leaves the css alone when no Vite config says where sources.css lands', async () => {
    const css = stockFile(`${VITE_TEMPLATE}/src/index.css`)
    const dir = repo({ 'src/index.css': css })
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(read(dir, 'src/index.css')).toBe(css)
  })

  it('names one stylesheet entry in init, docs/vite.md and the basalt-app skill', async () => {
    const dir = repo(stockVite())
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    const entry = read(dir, 'src/index.css').trimEnd()
    const pkg = join(import.meta.dirname, '../../..')
    for (const file of ['docs/vite.md', 'agent/skills/basalt-app/references/setup.md']) {
      const text = readFileSync(join(pkg, file), 'utf8')
      const lines = entry.split('\n')
      expect(lines.every((line) => text.includes(line))).toBe(true)
      // The order is the entry's: tailwind.css, then the app's tokens, then the sources.
      const at = lines.map((line) => text.indexOf(line))
      expect(at).toEqual(at.toSorted((a, b) => a - b))
    }
  })

  it('has the lint script run basalt-ui lint once, and names no script it does not know', async () => {
    const withLint = (lint: string | undefined): string => {
      const dir = repo()
      put(dir, 'package.json', JSON.stringify({ name: 'fixture', scripts: lint ? { lint } : {} }))
      return dir
    }
    // create-vite's bare `oxlint` becomes `basalt-ui lint`, which runs oxlint over the roots itself.
    const dir = withLint('oxlint')
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(JSON.parse(read(dir, 'package.json')).scripts.lint).toBe('basalt-ui lint')
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(JSON.parse(read(dir, 'package.json')).scripts.lint).toBe('basalt-ui lint')

    const eslint = withLint('eslint .')
    await runInit(['--profile', 'app', '--root', 'src'], eslint)
    expect(JSON.parse(read(eslint, 'package.json')).scripts.lint).toBe('eslint . && basalt-ui lint')

    const fresh = withLint(undefined)
    await runInit(['--profile', 'app', '--root', 'src'], fresh)
    expect(JSON.parse(read(fresh, 'package.json')).scripts.lint).toBe('basalt-ui lint')

    const own = withLint('oxlint --fix')
    await runInit(['--profile', 'app', '--root', 'src'], own)
    expect(JSON.parse(read(own, 'package.json')).scripts.lint).toBe('oxlint --fix')

    const made = repo({ Makefile: 'check:\n\tbasalt-ui lint\n' })
    await runInit(['--profile', 'app', '--root', 'src'], made)
    expect(JSON.parse(read(made, 'package.json')).scripts?.lint).toBeUndefined()
  })

  it('adds no root lint script when an app package under the declared root already lints', async () => {
    const dir = repo({
      'apps/web/package.json': JSON.stringify({
        name: 'web',
        scripts: { lint: 'basalt-ui lint', build: 'vite build' },
        dependencies: { 'basalt-ui': '3.0.0' },
      }),
      'apps/web/index.html': '<!doctype html>\n',
    })
    put(dir, 'package.json', JSON.stringify({ name: 'root', workspaces: ['apps/*'] }))
    expect((await runInit(['--profile', 'app', '--root', 'apps/web/src'], dir)).code).toBe(0)
    expect(JSON.parse(read(dir, 'package.json')).scripts?.lint).toBeUndefined()
  })

  it('names the gate `check`, keeps one the app has, and lints alone where nothing builds', async () => {
    const withScripts = async (
      scripts: Record<string, string>,
      lockfile = 'bun.lock',
    ): Promise<Record<string, string>> => {
      const dir = repo()
      rmSync(join(dir, 'bun.lock'))
      put(dir, lockfile, '')
      put(dir, 'package.json', JSON.stringify({ name: 'fixture', scripts }))
      await runInit(['--profile', 'app', '--root', 'src'], dir)
      return JSON.parse(read(dir, 'package.json')).scripts
    }
    const stock = { lint: 'oxlint', build: 'vite build' }
    expect((await withScripts(stock))['check']).toBe('bun run lint && bun run build')
    expect((await withScripts(stock, 'package-lock.json'))['check']).toBe(
      'npm run lint && npm run build',
    )
    expect((await withScripts({ ...stock, check: 'make check' }))['check']).toBe('make check')
    expect((await withScripts({ lint: 'oxlint' }))['check']).toBe('bun run lint')
  })

  it('writes the gate when only a hook runs the lint, and into a workspace app package', async () => {
    const hooked = repo({
      'lefthook.yml': 'pre-commit:\n  commands:\n    a:\n      run: basalt-ui lint\n',
    })
    put(hooked, 'package.json', JSON.stringify({ name: 'a', scripts: { build: 'vite build' } }))
    await runInit(['--profile', 'app', '--root', 'src'], hooked)
    expect(JSON.parse(read(hooked, 'package.json')).scripts.check).toBe(
      'basalt-ui lint && bun run build',
    )

    const workspace = repo({
      'apps/web/package.json': JSON.stringify({
        name: 'web',
        scripts: { lint: 'basalt-ui lint', build: 'vite build' },
        dependencies: { 'basalt-ui': '3.0.0' },
      }),
      'apps/web/index.html': '<!doctype html>\n',
    })
    put(workspace, 'package.json', JSON.stringify({ name: 'root', workspaces: ['apps/*'] }))
    await runInit(['--profile', 'app', '--root', 'apps/web/src'], workspace)
    expect(JSON.parse(read(workspace, 'apps/web/package.json')).scripts.check).toBe(
      'bun run lint && bun run build',
    )

    // Nothing builds: the package that lints holds the gate, not the bare root.
    const lintOnly = repo({
      'lefthook.yml': 'pre-commit:\n  commands:\n    a:\n      run: basalt-ui lint\n',
      'apps/web/package.json': JSON.stringify({
        name: 'web',
        scripts: { lint: 'basalt-ui lint' },
        dependencies: { 'basalt-ui': '3.0.0' },
      }),
      'apps/web/index.html': '<!doctype html>\n',
    })
    put(lintOnly, 'package.json', JSON.stringify({ name: 'root', workspaces: ['apps/*'] }))
    await runInit(['--profile', 'app', '--root', 'apps/web/src'], lintOnly)
    expect(JSON.parse(read(lintOnly, 'apps/web/package.json')).scripts.check).toBe('bun run lint')
  })

  it('declares the same flags to the dispatcher and to its own parser', () => {
    expect(Object.keys(FLAGS).toSorted()).toEqual(
      Object.keys(COMMAND_OPTIONS['init'] ?? {}).toSorted(),
    )
  })

  it('refuses a package below the git root that no workspace lists, and writes nothing', async () => {
    const dir = repo({ 'apps/web/package.json': JSON.stringify({ name: 'web' }) })
    const before = snapshot(dir)
    const { code, log } = await runInit(
      ['--profile', 'app', '--root', 'src'],
      join(dir, 'apps/web'),
    )
    expect(code).toBe(1)
    expect(log).toContain('"basalt": { "sibling": true }')
    expect(log).toContain('Nothing was written')
    expect(snapshot(dir)).toEqual(before)
  })

  it('refuses from a folder inside such a package too', async () => {
    const dir = repo({ 'apps/web/package.json': JSON.stringify({ name: 'web' }) })
    put(dir, 'apps/web/src/main.ts', '')
    const before = snapshot(dir)
    const { code } = await runInit(['--profile', 'app', '--root', 'src'], join(dir, 'apps/web/src'))
    expect(code).toBe(1)
    expect(snapshot(dir)).toEqual(before)
  })

  it('sends a folder inside a declared sibling to the sibling, and writes nothing', async () => {
    const dir = repo({
      'apps/web/package.json': JSON.stringify({ name: 'web', basalt: { sibling: true } }),
      'apps/web/src/main.ts': '',
    })
    const before = snapshot(dir)
    const { code, log } = await runInit(
      ['--profile', 'app', '--root', 'src'],
      join(dir, 'apps/web/src'),
    )
    expect(code).toBe(1)
    expect(log).toContain('run init from')
    expect(snapshot(dir)).toEqual(before)
  })

  it('sends a folder inside a declared sibling to it even when a workspace lists the sibling', async () => {
    const dir = repo({
      'apps/web/package.json': JSON.stringify({ name: 'web', basalt: { sibling: true } }),
      'apps/web/src/main.ts': '',
    })
    put(dir, 'package.json', JSON.stringify({ name: 'root', workspaces: ['apps/*'] }))
    const before = snapshot(dir)
    const { code } = await runInit(['--profile', 'app', '--root', 'src'], join(dir, 'apps/web/src'))
    expect(code).toBe(1)
    expect(snapshot(dir)).toEqual(before)
  })

  it('places an app the root names with basalt.app at the git root, with no workspaces', async () => {
    const dir = repo({ 'apps/web/package.json': JSON.stringify({ name: 'web' }) })
    put(dir, 'package.json', JSON.stringify({ name: 'root', basalt: { app: 'apps/web' } }))
    const { code } = await runInit(
      ['--profile', 'app', '--root', 'apps/web/src'],
      join(dir, 'apps/web'),
    )
    expect(code).toBe(0)
    expect(existsSync(join(dir, '.basalt/manifest.json'))).toBe(true)
  })

  it('places everything at the git root when run from a workspace package below it', async () => {
    const dir = repo({ 'apps/web/package.json': JSON.stringify({ name: 'web' }) })
    put(dir, 'package.json', JSON.stringify({ name: 'root', workspaces: ['apps/*'] }))
    const { code } = await runInit(
      ['--profile', 'app', '--root', 'apps/web/src'],
      join(dir, 'apps/web'),
    )
    expect(code).toBe(0)
    expect(existsSync(join(dir, '.basalt/manifest.json'))).toBe(true)
    expect(existsSync(join(dir, '.claude/skills/basalt-design/SKILL.md'))).toBe(true)
    expect(existsSync(join(dir, 'apps/web/.claude'))).toBe(false)
    expect(existsSync(join(dir, 'apps/web/.basalt'))).toBe(false)
  })

  it("keeps an app's AGENTS block and DESIGN.md beside it when asked, and the repo root clean", async () => {
    const dir = repo({
      'apps/console/package.json': JSON.stringify({ name: 'console' }),
      'AGENTS.md': '# The repo\n',
    })
    put(dir, 'package.json', JSON.stringify({ name: 'root', workspaces: ['apps/*'] }))
    const args = [
      '--profile',
      'app',
      '--root',
      'apps/console/src',
      '--agents',
      'apps/console/AGENTS.md',
      '--design',
      'apps/console/DESIGN.md',
    ]
    const { code } = await runInit(args, join(dir, 'apps/console'))
    expect(code).toBe(0)
    expect(read(dir, 'AGENTS.md')).toBe('# The repo\n')
    expect(read(dir, 'apps/console/AGENTS.md')).toContain('Edit `apps/console/DESIGN.md`')
    expect(existsSync(join(dir, 'DESIGN.md'))).toBe(false)
    expect(existsSync(join(dir, 'apps/console/DESIGN.md'))).toBe(true)
    const manifest = JSON.parse(read(dir, '.basalt/manifest.json'))
    expect([manifest.agents, manifest.design]).toEqual([
      'apps/console/AGENTS.md',
      'apps/console/DESIGN.md',
    ])
    const again = await runInit(args, dir)
    expect(again.code).toBe(0)
    expect(read(dir, 'AGENTS.md')).toBe('# The repo\n')
  }, 30_000)

  it('refuses an agents or design path that is no markdown file below the repo', async () => {
    const dir = repo()
    for (const flag of ['--agents', '--design']) {
      for (const bad of ['../AGENTS.md', '/etc/AGENTS.md', 'apps/console', 'apps/*/DESIGN.md']) {
        const out = await runInit(['--profile', 'tokens', flag, bad], dir)
        expect([flag, bad, out.code]).toEqual([flag, bad, 1])
      }
    }
  })

  it('ends in doctor, and exits 0 on a doctor that reports', async () => {
    const dir = repo()
    const ran: string[] = []
    const { code, log } = await runInit(['--profile', 'tokens'], dir, {
      doctor: async (root) => (ran.push(root), 1),
    })
    expect(ran).toEqual([dir])
    expect(code).toBe(0)
    expect(log).toContain('basalt-app/references/setup.md')
  })
})

describe('init: with sync', () => {
  it('leaves an install `sync --check` finds current, through the default preset seam', async () => {
    const dir = repo()
    await runInit(['--profile', 'bridge', '--root', 'src'], dir)
    const saved = { log: console.log, error: console.error }
    console.log = console.error = () => {}
    try {
      expect(await run(['sync', '--check'], dir)).toBe(0)
    } finally {
      console.log = saved.log
      console.error = saved.error
    }
  })
})

describe('init: the viewport meta and the seeded viewports', () => {
  const META =
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />'
  const PAGE =
    '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <title>app</title>\n  </head>\n  <body>\n    <div id="root"></div>\n  </body>\n</html>\n'
  const argv = ['--profile', 'app', '--root', 'src']

  it("replaces the stock line of create-vite's index.html, once, and puts no zoom lock anywhere", async () => {
    const dir = createVite()
    expect((await runInit(argv, dir)).code).toBe(0)
    const html = read(dir, 'index.html')
    expect(html.split(META).length - 1).toBe(1)
    expect(html).toBe(
      stockFile(`${VITE_TEMPLATE}/index.html`)
        .replace(/<meta name="viewport"[^>]*>/, META)
        .replace(/ *<link rel="icon"[^>]*>\n/, ''),
    )
    // The agent files name the lock to forbid it; only the app's own files must not carry one.
    for (const [path, text] of Object.entries(snapshot(dir))) {
      if (path.startsWith('.claude/')) continue
      expect(text).not.toContain('maximum-scale')
      expect(text).not.toContain('user-scalable')
    }
  })

  it('keeps an index.html that is not the stock page byte-identical and says so', async () => {
    for (const page of [
      PAGE,
      PAGE.replace(
        '<title>',
        '<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>',
      ),
    ]) {
      const dir = createVite()
      put(dir, 'index.html', page)
      const { code, log } = await runInit(argv, dir)
      expect(code).toBe(0)
      expect(read(dir, 'index.html')).toBe(page)
      expect(log).toContain('kept index.html: not the stock create-vite page')
    }
  })

  it('seeds the manifest viewports, and keeps an owner-edited list on a second init', async () => {
    const dir = createVite()
    expect((await runInit(argv, dir)).code).toBe(0)
    expect(manifestOf(dir).viewports).toEqual(['1800x1200', '390x844'])
    const edited = { ...manifestOf(dir), viewports: ['1800x1200'] }
    put(dir, '.basalt/manifest.json', `${JSON.stringify(edited, null, 2)}\n`)
    expect((await runInit(argv, dir)).code).toBe(0)
    expect(manifestOf(dir).viewports).toEqual(['1800x1200'])
  })
})

describe('init: twice produces no diff', () => {
  it.each(PROFILES)('%s', async (profile) => {
    const dir = repo(stockVite())
    const argv = ['--profile', profile, '--root', 'src', '--tokens-out', 'src/tokens.css']
    expect((await runInit(argv, dir)).code).toBe(0)
    const once = snapshot(dir)
    expect((await runInit(argv, dir)).code).toBe(0)
    expect(snapshot(dir)).toEqual(once)
  })
})

/** What `bun create vite --template react-ts` leaves, to the files `init` looks at. */
const createVite = (): string => repo(stockVite())

const SEEDED = [
  'src/main.tsx',
  'src/routes/__root.tsx',
  'src/routes/_app.tsx',
  'src/lib/nav.tsx',
  'src/components/route-pending.tsx',
  'src/components/route-error.tsx',
  'src/components/route-missing.tsx',
  'src/routes/_app/index.tsx',
] as const

const template = (name: string): string =>
  readFileSync(join(import.meta.dirname, '../../../agent/templates', name), 'utf8').replaceAll(
    '{{APP_NAME}}',
    'fixture',
  )

describe('init: the router scaffold', () => {
  it('keeps basalt-ui/page out of the first load: no entry or pending seed imports a screen that composes it', () => {
    for (const entry of ['main.tpl', 'main.i18n.tpl', 'router.start.tpl']) {
      const source = template(entry)
      expect(source).not.toContain("from 'basalt-ui/page'")
      for (const screen of ['route-error', 'route-missing']) {
        expect(source).not.toContain(`from './components/${screen}'`)
        expect(source).toContain(`import('./components/${screen}')`)
      }
    }
    for (const pending of ['_app-pending.tpl', '_app-pending.i18n.tpl']) {
      expect(template(pending)).not.toContain("from 'basalt-ui")
    }
  })

  it('writes every router seed on a create-vite app, replacing its stock entry', async () => {
    const dir = createVite()
    const { code, log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(code).toBe(0)
    expect(read(dir, 'src/main.tsx')).toBe(template('main.tpl'))
    expect(read(dir, 'src/routes/__root.tsx')).toBe(template('__root.tpl'))
    expect(read(dir, 'src/routes/_app.tsx')).toBe(template('_app.tpl'))
    expect(read(dir, 'src/lib/nav.tsx')).toBe(template('nav.tpl'))
    expect(read(dir, 'src/components/route-pending.tsx')).toBe(template('_app-pending.tpl'))
    expect(read(dir, 'src/components/route-error.tsx')).toBe(template('_app-error.tpl'))
    expect(read(dir, 'src/components/route-missing.tsx')).toBe(template('_app-missing.tpl'))
    expect(read(dir, 'src/routes/_app/index.tsx')).toBe(template('_app-index.tpl'))
    expect(log).toContain("src/main.tsx: replaced create-vite's entry")
    expect(log).toContain('wrote src/routes/_app.tsx')
    expect(existsSync(join(dir, 'src/App.tsx'))).toBe(false)
  })

  it('writes the start page under the _app layout once, and a second run keeps what the app made of it', async () => {
    const dir = createVite()
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    const page = read(dir, 'src/routes/_app/index.tsx')
    expect(page).toContain("createFileRoute('/_app/')")
    expect(page).toContain('<Page>')
    put(dir, 'src/routes/_app/index.tsx', `${page}// mine\n`)
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(read(dir, 'src/routes/_app/index.tsx')).toBe(`${page}// mine\n`)
    expect(log).toContain('kept src/routes/_app/index.tsx: it exists')
  })

  it('seeds no _app layout or nav beside a root route the app keeps, and a second run writes none', async () => {
    const dir = createVite()
    put(dir, 'src/routes/__root.tsx', 'export const Route = 1\n')
    put(dir, 'src/routes/index.tsx', 'export const Route = 2\n')
    const { code, log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(code).toBe(0)
    expect(read(dir, 'src/routes/__root.tsx')).toBe('export const Route = 1\n')
    for (const path of ['src/routes/_app.tsx', 'src/lib/nav.tsx', 'src/routes/_app/index.tsx']) {
      expect(existsSync(join(dir, path))).toBe(false)
    }
    expect(log).toContain('skipped src/routes/_app.tsx: the app keeps its own root route')
    expect(log).toContain('no _app layout or nav was seeded')
    for (const [, part] of read(dir, 'src/main.tsx').matchAll(
      /from '\.\/(components\/route-\w+)'/g,
    )) {
      expect(existsSync(join(dir, 'src', `${part}.tsx`))).toBe(true)
    }
    const before = snapshot(dir)
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(snapshot(dir)).toEqual(before)
  })

  it('seeds no _app layout beside a page that already serves /, and a re-run refills a deleted nav', async () => {
    const dir = createVite()
    put(dir, 'src/routes/index.tsx', 'export const Route = 2\n')
    const first = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(first.log).toContain('skipped src/routes/_app.tsx: a route file already serves /')
    expect(existsSync(join(dir, 'src/routes/_app.tsx'))).toBe(false)
    expect(existsSync(join(dir, 'src/lib/nav.tsx'))).toBe(false)

    const fresh = createVite()
    await runInit(['--profile', 'app', '--root', 'src'], fresh)
    expect(existsSync(join(fresh, 'src/routes/_app/index.tsx'))).toBe(true)
    rmSync(join(fresh, 'src/lib/nav.tsx'))
    await runInit(['--profile', 'app', '--root', 'src'], fresh)
    expect(existsSync(join(fresh, 'src/lib/nav.tsx'))).toBe(true)
  })

  it('writes the start page beside a route group directory, which serves no path itself', async () => {
    const dir = createVite()
    put(dir, 'src/routes/(auth)/login.tsx', 'export const Route = 1\n')
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(existsSync(join(dir, 'src/routes/_app/index.tsx'))).toBe(true)
  })

  it('writes no start page when a route file already serves `/`, so `/` never has two routes', async () => {
    const dir = createVite()
    put(dir, 'src/routes/_app.index.tsx', 'export const Route = 1\n')
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(read(dir, 'src/routes/_app.index.tsx')).toBe('export const Route = 1\n')
    expect(existsSync(join(dir, 'src/routes/_app/index.tsx'))).toBe(false)
    expect(log).toContain('skipped src/routes/_app/index.tsx: a route file already serves /')
  })

  it("swaps create-vite's `tsc -b && vite build` so the route tree exists before tsc, and writes the first tree", async () => {
    const dir = createVite()
    put(
      dir,
      'package.json',
      JSON.stringify({ name: 'fixture', scripts: { dev: 'vite', build: 'tsc -b && vite build' } }),
    )
    const trees: string[] = []
    const { code, log } = await runInit(['--profile', 'app', '--root', 'src'], dir, {
      routeTree: async (appDir) => (trees.push(appDir), null),
    })
    expect(code).toBe(0)
    expect(JSON.parse(read(dir, 'package.json')).scripts.build).toBe('vite build && tsc -b')
    expect(log).toContain('build runs `vite build && tsc -b`')
    expect(trees).toEqual([dir])
    const again = await runInit(['--profile', 'app', '--root', 'src'], dir, {
      routeTree: async () => null,
    })
    expect(again.log).not.toContain('build runs')
    expect(JSON.parse(read(dir, 'package.json')).scripts.build).toBe('vite build && tsc -b')
  })

  it("leaves a build script that is not exactly create-vite's, and prints when the tree cannot be written", async () => {
    const dir = createVite()
    put(
      dir,
      'package.json',
      JSON.stringify({ name: 'fixture', scripts: { build: 'tsc -b --force && vite build' } }),
    )
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], dir, {
      routeTree: async () => 'router-plugin is not installed',
    })
    expect(JSON.parse(read(dir, 'package.json')).scripts.build).toBe('tsc -b --force && vite build')
    expect(log).toContain('run `vite build` once to write src/routeTree.gen.ts')
  })

  it("deletes create-vite's untouched App.tsx and App.css, and names an edited one as dead", async () => {
    const dir = createVite()
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(existsSync(join(dir, 'src/App.tsx'))).toBe(false)
    expect(existsSync(join(dir, 'src/App.css'))).toBe(false)
    expect(log).toContain('removed src/App.tsx')
    expect(log).toContain('removed src/App.css')

    const edited = createVite()
    const app = `${read(edited, 'src/App.tsx')}// mine\n`
    put(edited, 'src/App.tsx', app)
    const kept = await runInit(['--profile', 'app', '--root', 'src'], edited)
    expect(read(edited, 'src/App.tsx')).toBe(app)
    expect(existsSync(join(edited, 'src/App.css'))).toBe(true)
    expect(kept.log).toContain('src/App.tsx and src/App.css are no longer imported by the entry')
  })

  it('writes the seeds into an empty src/', async () => {
    const dir = repo()
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    for (const path of SEEDED) expect(existsSync(join(dir, path))).toBe(true)
  })

  it('changes no seed on a second init or a sync after a local edit', async () => {
    const dir = createVite()
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    for (const path of SEEDED) put(dir, path, `${read(dir, path)}// mine\n`)
    const edited = snapshot(dir)
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(snapshot(dir)).toEqual(edited)
    expect(log).toContain('kept src/routes/_app.tsx')
    expect(log).toContain('src/main.tsx: it exists and is not')
    expect(sync({ pkgRoot: packageRoot() }, dir)).toBe(0)
    for (const path of SEEDED) expect(read(dir, path)).toBe(edited[path] ?? '')
  })

  it('leaves a non-stock main.tsx and prints the template lines', async () => {
    const mine = "import { render } from './mine'\nrender()\n"
    const dir = repo({ 'src/main.tsx': mine })
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(read(dir, 'src/main.tsx')).toBe(mine)
    expect(log).toContain('to do: make src/main.tsx mount the router')
    expect(log).toContain('<RouterProvider router={router} />')
    expect(existsSync(join(dir, 'src/routes/_app.tsx'))).toBe(true)
  })

  it('writes no seeds below the app profile, for a Start app, or with shell: false', async () => {
    const parts = repo()
    await runInit(['--profile', 'parts', '--root', 'src'], parts)
    const start = repo()
    put(
      start,
      'package.json',
      JSON.stringify({ name: 'x', dependencies: { '@tanstack/react-start': '1.0.0' } }),
    )
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], start)
    expect(log).toContain('TanStack Start app')
    const shellLess = repo()
    put(shellLess, 'package.json', JSON.stringify({ name: 'x', basalt: { shell: false } }))
    await runInit(['--profile', 'app', '--root', 'src'], shellLess)
    for (const dir of [parts, start, shellLess]) {
      for (const path of SEEDED) expect(existsSync(join(dir, path))).toBe(false)
    }
  })

  it('leaves a code-routed app and its vite config without the router plugin', async () => {
    const config =
      "import react from '@vitejs/plugin-react'\nexport default { plugins: [react()] }\n"
    const dir = repo({
      'vite.config.ts': config,
      'src/main.tsx': 'const router = createBasaltRouter({})\n',
    })
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(log).toContain('code-routed app')
    expect(existsSync(join(dir, 'src/routes/__root.tsx'))).toBe(false)
    expect(read(dir, 'vite.config.ts')).not.toContain('tanstackRouter')
  })

  it('adds the router plugin once and keeps one that is there', async () => {
    const dir = createVite()
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    const first = read(dir, 'vite.config.ts')
    await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(read(dir, 'vite.config.ts')).toBe(first)
    expect(first.match(/tanstackRouter\(/g)).toHaveLength(1)
    expect(first).toContain('    react(),\n    tailwindcss(),\n    basalt(),')
  })

  it('keeps a vite.config that is not stock, named by doctor and not by a to-do', async () => {
    const config = 'export default defineConfig(() => ({}))\n'
    const dir = repo({ 'vite.config.ts': config })
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(read(dir, 'vite.config.ts')).toBe(config)
    expect(log).toContain('kept vite.config.ts: not the stock create-vite config')
  })

  it('writes the seeds in a directory without a package.json', async () => {
    const dir = repo()
    rmSync(join(dir, 'package.json'))
    const { code } = await runInit(['--profile', 'app', '--root', 'src', '--no-install'], dir)
    expect(code).toBe(0)
    expect(read(dir, 'src/routes/_app.tsx')).toContain(`name: '${basename(dir)}'`)
  })

  it('writes an app name with a quote or a $ literally into the brand', async () => {
    const dir = repo()
    put(dir, 'package.json', JSON.stringify({ name: "it's $&-app" }))
    await runInit(['--profile', 'app', '--root', 'src', '--no-install'], dir)
    expect(read(dir, 'src/routes/_app.tsx')).toContain("name: 'it\\'s $&-app'")
  })
})

describe('init --start: the TanStack Start host', () => {
  const startApp = (extra: Record<string, string> = {}): string =>
    repo({
      'package.json': JSON.stringify({
        name: 'fixture',
        dependencies: { '@tanstack/react-start': '1.169.7' },
      }),
      'vite.config.ts': stockFile(`${VITE_TEMPLATE}/vite.config.ts`),
      ...extra,
    })

  it('writes the Start seeds, no main.tsx, and puts tanstackStart() before the React plugin', async () => {
    const dir = startApp()
    const { code } = await runInit(['--profile', 'app', '--start', '--root', 'src'], dir)
    expect(code).toBe(0)
    expect(read(dir, 'src/routes/__root.tsx')).toBe(
      template('__root.start.tpl').replace('{{CSS_ENTRY}}', '../index.css'),
    )
    expect(read(dir, 'src/router.tsx')).toBe(template('router.start.tpl'))
    const shared = {
      'src/routes/_app.tsx': '_app.tpl',
      'src/lib/nav.tsx': 'nav.tpl',
      'src/components/route-pending.tsx': '_app-pending.tpl',
      'src/components/route-error.tsx': '_app-error.tpl',
      'src/components/route-missing.tsx': '_app-missing.tpl',
      'src/routes/_app/index.tsx': '_app-index.tpl',
    }
    for (const [path, tpl] of Object.entries(shared)) expect(read(dir, path)).toBe(template(tpl))
    expect(existsSync(join(dir, 'src/main.tsx'))).toBe(false)
    const vite = read(dir, 'vite.config.ts')
    expect(vite).toContain("import { tanstackStart } from '@tanstack/react-start/plugin/vite'")
    expect(vite).toContain(
      '    tanstackStart({ router: { autoCodeSplitting: true } }),\n    react(),\n    tailwindcss(),\n    basalt(),',
    )
    expect(vite).not.toContain('tanstackRouter')
  })

  it('writes src/index.css as the one stylesheet entry when the app has none, and keeps it on a re-run', async () => {
    const dir = startApp()
    await runInit(['--profile', 'app', '--start', '--root', 'src'], dir)
    const css = read(dir, 'src/index.css')
    expect(css).toContain("@import 'basalt-ui/tailwind.css';")
    expect(css).toContain('.basalt/sources.css')
    const first = snapshot(dir)
    await runInit(['--profile', 'app', '--start', '--root', 'src'], dir)
    expect(snapshot(dir)).toEqual(first)
  })

  it('links a stylesheet at the app root from src/routes', async () => {
    const dir = startApp({ 'index.css': "@import 'tailwindcss';\n" })
    await runInit(['--profile', 'app', '--start', '--root', 'src'], dir)
    expect(read(dir, 'src/routes/__root.tsx')).toContain("from '../../index.css?url'")
    expect(existsSync(join(dir, 'src/index.css'))).toBe(false)
  })

  it('links the stylesheet the app already has', async () => {
    const dir = startApp({ 'src/styles.css': "@import 'tailwindcss';\n" })
    await runInit(['--profile', 'app', '--start', '--root', 'src'], dir)
    expect(read(dir, 'src/routes/__root.tsx')).toContain("from '../styles.css?url'")
  })

  it('says what is left: the dependency the app owns, the files Start replaces, the first route tree', async () => {
    const dir = repo({
      'vite.config.ts': 'export default defineConfig(() => ({}))\n',
      'index.html': '<div id="root"></div>\n',
      'src/main.tsx': 'import "./x"\n',
    })
    const { code, log } = await runInit(['--profile', 'app', '--start', '--root', 'src'], dir)
    expect(code).toBe(0)
    expect(log).toContain('to do: add @tanstack/react-start')
    expect(log).toContain('to do: delete index.html and src/main.tsx')
    expect(log).toContain('kept vite.config.ts: not the stock create-vite config')
    expect(log).toContain('vite build')
    expect(read(dir, 'src/main.tsx')).toBe('import "./x"\n')
  })

  it('installs nothing for @tanstack/react-start: the app owns it', async () => {
    const dir = startApp()
    const { commands } = await runInit(['--profile', 'app', '--start', '--root', 'src'], dir)
    expect(commands.flat().join(' ')).not.toContain('react-start')
  })

  it('is refused below the app profile, and the flag is listed for the CLI dispatch', async () => {
    const dir = repo()
    const before = snapshot(dir)
    const { code, log } = await runInit(['--profile', 'parts', '--start'], dir)
    expect(code).toBe(1)
    expect(log).toContain('--start needs --profile app')
    expect(snapshot(dir)).toEqual(before)
    expect(Object.keys(COMMAND_OPTIONS['init'] ?? {})).toContain('start')
  })

  it('leaves a Start app without the flag as it is: no seeds, the old hint', async () => {
    const dir = startApp()
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], dir)
    expect(log).toContain('TanStack Start app')
    expect(existsSync(join(dir, 'src/router.tsx'))).toBe(false)
  })
})

describe('init: the session note', () => {
  it('ends a first run that writes agent files with the note once, and a second run prints none', async () => {
    const dir = createVite()
    const argv = ['--profile', 'app', '--root', 'src']
    const first = await runInit(argv, dir)
    expect(first.code).toBe(0)
    expect(first.log.split(SESSION_NOTE)).toHaveLength(2)
    const note = first.log.slice(first.log.indexOf(SESSION_NOTE))
    expect(note).toContain('.claude/skills/basalt-design/SKILL.md')
    expect(note).toContain('basalt-ui lint --changed')
    expect(note).toContain('.claude/agents/basalt-design-reviewer.md')
    expect(note).not.toMatch(/continue in a new session|stop here|before you write/i)
    const second = await runInit(argv, dir)
    expect(second.log).not.toContain('Agent sessions:')
  })

  it("a sibling's note lists the files it placed, not the old app's", async () => {
    const root = repo()
    put(root, '.claude/skills/basalt-app/SKILL.md', '# old\n')
    put(root, '.claude/agents/basalt-design-reviewer.md', '# old\n')
    put(root, 'apps/web/package.json', JSON.stringify({ name: 'web', basalt: { sibling: true } }))
    const { log } = await runInit(['--profile', 'app', '--root', 'src'], join(root, 'apps/web'))
    const note = log.slice(log.indexOf('An agent that cannot start a new session'))
    expect(note).toContain('.claude/skills/basalt-v3-app/SKILL.md')
    expect(note).not.toContain('.claude/skills/basalt-app/SKILL.md')
    expect(note).not.toContain('.claude/agents/basalt-design-reviewer.md')
  })

  it("a sibling's note leaves out another sibling's files", async () => {
    const root = repo()
    put(root, 'package.json', JSON.stringify({ name: 'root', workspaces: ['apps/*'] }))
    put(root, 'apps/a/package.json', JSON.stringify({ name: 'a', basalt: { sibling: true } }))
    put(root, 'apps/b/package.json', JSON.stringify({ name: 'b', basalt: { sibling: true } }))
    await runInit(['--profile', 'app', '--root', 'src'], join(root, 'apps/a'))
    await runInit(['--profile', 'app', '--root', 'src'], join(root, 'apps/b'))
    expect(existsSync(join(root, '.claude/skills/basalt-v3-b-app/SKILL.md'))).toBe(true)
    const a = sessionNoteText([root], ownedBy(join(root, 'apps/a'), 'basalt-v3-'))
    expect(a).toContain('.claude/skills/basalt-v3-app/SKILL.md')
    expect(a).not.toContain('basalt-v3-b-')
  })

  it('names no agent product or terminal', () => {
    expect(SESSION_NOTE.replaceAll('.claude/', '')).not.toMatch(
      /claude|opencode|codex|cursor|tmux|herdr/i,
    )
  })
})

describe('init --locales: a bilingual scaffold passes its own gate', () => {
  const argv = ['--profile', 'app', '--root', 'src', '--locales', 'en,de']
  const pkgRoot = resolve(import.meta.dirname, '../../..')
  const oxlint = resolve(pkgRoot, '../../node_modules/.bin/oxlint')

  /** oxlint over `path` in a scaffolded app whose node_modules reach this package and its shadcn lint. */
  function lint(dir: string, path: string): { code: number; out: string } {
    mkdirSync(join(dir, 'node_modules/@shadcn'), { recursive: true })
    if (!existsSync(join(dir, 'node_modules/basalt-ui'))) {
      symlinkSync(pkgRoot, join(dir, 'node_modules/basalt-ui'))
      symlinkSync(
        join(pkgRoot, 'node_modules/@shadcn/lint'),
        join(dir, 'node_modules/@shadcn/lint'),
      )
    }
    const run = Bun.spawnSync([oxlint, path], { cwd: dir })
    return { code: run.exitCode ?? -1, out: `${run.stdout}${run.stderr}` }
  }

  it('pins the Lingui packages at the version the playground runs', () => {
    const playground = JSON.parse(
      readFileSync(resolve(pkgRoot, '../../apps/playground/package.json'), 'utf8'),
    ) as { dependencies: Record<string, string>; devDependencies: Record<string, string> }
    const own = { ...playground.dependencies, ...playground.devDependencies }
    for (const name of ['@lingui/core', '@lingui/react', '@lingui/cli', '@lingui/vite-plugin']) {
      expect(own[name], name).toBe(LINGUI_VERSION)
    }
  })

  it('installs the catalogue packages for a translated app only', () => {
    const plain = peerPlan(pkgRoot, 'app', true, false, false)
    expect(
      Object.keys({ ...plain.runtime, ...plain.dev }).some((n) => n.startsWith('@lingui')),
    ).toBe(false)
    const plan = peerPlan(pkgRoot, 'app', true, true, false)
    expect(plan.runtime).toMatchObject({
      '@lingui/core': LINGUI_VERSION,
      '@lingui/react': LINGUI_VERSION,
    })
    expect(plan.dev).toMatchObject({
      '@lingui/cli': LINGUI_VERSION,
      '@lingui/vite-plugin': LINGUI_VERSION,
    })
  })

  it('writes the config, the plugin, the declaration, a catalogue per language and the provider', async () => {
    const dir = createVite()
    const { code, commands } = await runInit(argv, dir)
    expect(code).toBe(0)
    expect(commands.flat().join(' ')).toContain(`@lingui/vite-plugin@${LINGUI_VERSION}`)
    expect(manifestOf(dir).locales).toEqual(['en', 'de'])
    expect(read(dir, 'lingui.config.ts')).toContain("locales: ['en', 'de']")
    expect(read(dir, 'src/po.d.ts')).toContain("declare module '*.po'")
    const vite = read(dir, 'vite.config.ts')
    expect(vite).toContain("import { lingui } from '@lingui/vite-plugin'")
    expect(vite.indexOf('lingui(')).toBeLessThan(vite.indexOf('react()'))
    expect(read(dir, 'src/main.tsx')).toContain('<LocalizedProvider')
    expect(read(dir, 'src/lib/localized-provider.tsx')).toContain('locale={shown.locale}')
    expect(read(dir, 'src/lib/i18n.ts')).toContain("import('basalt-ui/messages/de')")
    // The source catalogue is static, so a failed language chunk has a fallback that cannot fail too.
    expect(read(dir, 'src/lib/i18n.ts')).toContain(
      "import { messages as sourceMessages } from '../locales/en.po'",
    )
    expect(read(dir, 'src/locales/en.po')).toContain('msgstr "Home"')
    expect(read(dir, 'src/locales/de.po')).toContain('msgstr "Zur Startseite"')
    expect(read(dir, 'src/locales/de.po')).not.toContain('msgstr ""\n\nmsgid')
    expect(read(dir, '.gitignore')).toContain('src/locales/*.js')
    const oxlintrc = JSON.parse(read(dir, '.oxlintrc.json')) as { ignorePatterns: string[] }
    expect(oxlintrc.ignorePatterns).toContain('src/locales/*.js')
    expect(read(dir, '.oxfmtrc.json')).toContain('src/locales/*.js')
    const scripts = (JSON.parse(read(dir, 'package.json')) as { scripts: Record<string, string> })
      .scripts
    expect(scripts['check']).toStartWith('lingui extract --clean && lingui compile --strict && ')
  })

  it('keeps a partial language across --locales, and drops one that becomes the source', async () => {
    const dir = createVite()
    const rerun = async (locales: string) => {
      expect((await runInit([...argv.slice(0, -1), locales], dir)).code).toBe(0)
      return manifestOf(dir).partialLocales
    }
    expect(await rerun('en,de')).toBeUndefined()
    const path = '.basalt/manifest.json'
    put(dir, path, JSON.stringify({ ...JSON.parse(read(dir, path)), partialLocales: ['de'] }))
    expect(await rerun('en,de')).toEqual(['de'])
    expect(await rerun('de,en')).toBeUndefined()
  })

  it('passes its own lint, and a literal string beside it fails it', async () => {
    const dir = createVite()
    expect((await runInit(argv, dir)).code).toBe(0)
    const clean = lint(dir, 'src')
    expect(clean.code, clean.out).toBe(0)
    put(dir, 'src/routes/_app/extra.tsx', 'export const A = () => <h2 title="Plain words" />\n')
    const dirty = lint(dir, 'src')
    expect(dirty.code).not.toBe(0)
    expect(dirty.out).toContain('extra.tsx')
  })

  it('passes doctor check 14, and fails it once the gate stops extracting before the compile', async () => {
    const dir = createVite()
    expect((await runInit(argv, dir)).code).toBe(0)
    const check = async () => (await runChecks(buildContext(dir, {}), [14]))[0]
    expect(await check()).toMatchObject({ status: 'pass' })
    const pkg = JSON.parse(read(dir, 'package.json')) as { scripts: Record<string, string> }
    pkg.scripts['check'] = (pkg.scripts['check'] ?? '').replace('lingui extract --clean && ', '')
    put(dir, 'package.json', JSON.stringify(pkg))
    const result = await check()
    expect(result?.status).toBe('fail')
    expect(result?.detail).toContain('lingui extract')
  })

  it('puts the gate in the nested app package, where lingui.config.ts is', async () => {
    const workspace = repo({
      'apps/web/package.json': JSON.stringify({
        name: 'web',
        scripts: { lint: 'basalt-ui lint', build: 'vite build' },
        dependencies: { 'basalt-ui': '3.0.0' },
      }),
      'apps/web/index.html': '<!doctype html>\n',
    })
    put(
      workspace,
      'package.json',
      JSON.stringify({ name: 'root', workspaces: ['apps/*'], scripts: { build: 'turbo build' } }),
    )
    await runInit(['--profile', 'app', '--root', 'apps/web/src', '--locales', 'en,de'], workspace)
    expect(read(workspace, 'apps/web/lingui.config.ts')).toContain("locales: ['en', 'de']")
    expect(JSON.parse(read(workspace, 'apps/web/package.json')).scripts.check).toStartWith(
      'lingui extract --clean && lingui compile --strict && ',
    )
    expect(JSON.parse(read(workspace, 'package.json')).scripts.check).toBeUndefined()
    expect(manifestOf(workspace).catalogs).toEqual(['apps/web/src/locales/{locale}.po'])
  })

  it('reads a regional tag through its base language', async () => {
    const dir = createVite()
    const { log } = await runInit(
      ['--profile', 'app', '--root', 'src', '--locales', 'en,de-AT'],
      dir,
    )
    expect(read(dir, 'src/locales/de-AT.po')).toContain('msgstr "Zur Startseite"')
    expect(read(dir, 'src/lib/i18n.ts')).toContain("'de-AT': () => import('basalt-ui/messages/de')")
    expect(log).not.toContain("translate the seeds' messages")
  })

  it('leaves the catalogue empty where the package ships no words, and says so', async () => {
    const dir = createVite()
    const { log } = await runInit(['--profile', 'app', '--root', 'src', '--locales', 'en,ja'], dir)
    expect(read(dir, 'src/locales/ja.po')).toContain('msgstr ""\n')
    expect(read(dir, 'src/locales/ja.po')).not.toContain('Zur Startseite')
    expect(log).toContain("translate the seeds' messages in src/locales/ja.po")
    expect(renderCatalogue('de', 'en', readSeedMessages(pkgRoot))).toContain('msgstr "Start"')
  })

  it('writes no catalogue for one language, for a Start app, and keeps the plain seeds', async () => {
    const one = createVite()
    await runInit(['--profile', 'app', '--root', 'src', '--locales', 'en'], one)
    expect(read(one, 'src/main.tsx')).toBe(template('main.tpl'))
    expect(existsSync(join(one, 'lingui.config.ts'))).toBe(false)
    const start = createVite()
    const { log } = await runInit([...argv, '--start'], start)
    expect(existsSync(join(start, 'lingui.config.ts'))).toBe(false)
    expect(log).toContain('docs/recipes/localise-app.md')
  })

  it("writes no scaffold beside the app's own catalogue, on the first run or the next", async () => {
    const pattern = 'packages/i18n/locales/*/{locale}.po'
    const dir = createVite()
    const first = await runInit(
      ['--profile', 'app', '--root', 'src', '--locales', 'en,zh', '--catalogs', pattern],
      dir,
    )
    expect(first.code).toBe(0)
    expect(manifestOf(dir).catalogs).toEqual([pattern])
    for (const path of [
      'lingui.config.ts',
      'src/po.d.ts',
      'src/lib/i18n.ts',
      'src/lib/localized-provider.tsx',
      'src/locales/en.po',
      'src/routes/__root.tsx',
    ]) {
      expect(existsSync(join(dir, path)), path).toBe(false)
    }
    expect(first.commands.flat().join(' ')).not.toContain('@lingui')
    expect(read(dir, 'vite.config.ts')).not.toContain('lingui')
    expect(read(dir, '.gitignore')).not.toContain('locales/*.js')
    expect(first.log).toContain('basalt-ui docs localise-app')
    expect(first.log).not.toContain("translate the seeds' messages")
    const once = snapshot(dir)
    expect((await runInit(['--profile', 'app', '--root', 'src'], dir)).code).toBe(0)
    expect(snapshot(dir)).toEqual(once)
  })

  it('keeps the Lingui plugin once the catalogue moves elsewhere', async () => {
    const dir = createVite()
    expect((await runInit(argv, dir)).code).toBe(0)
    const vite = read(dir, 'vite.config.ts')
    const moved = ['--profile', 'app', '--root', 'src', '--catalogs', 'packages/i18n/{locale}.po']
    expect((await runInit(moved, dir)).code).toBe(0)
    expect(read(dir, 'vite.config.ts')).toBe(vite)
  })

  it('reads a Chinese tag in the simplified script as the zh-hans pack', async () => {
    const dir = createVite()
    const { log } = await runInit(['--profile', 'app', '--root', 'src', '--locales', 'en,zh'], dir)
    expect(read(dir, 'src/locales/zh.po')).toContain('msgstr "首页"')
    expect(read(dir, 'src/lib/i18n.ts')).toContain(
      "'zh': () => import('basalt-ui/messages/zh-hans')",
    )
    expect(log).not.toContain("translate the seeds' messages")
    expect(untranslated(['en', 'zh-CN', 'zh-TW'])).toEqual(['zh-TW'])
    expect(keptCatalogs(['apps/*/src/locales/{locale}.po'], 'apps/web')).toBeUndefined()
    expect(keptCatalogs(['./src/locales/{locale}.po'], '')).toBeUndefined()
    expect(keptCatalogs(['apps/*/{locale}.po'], 'apps/web')).toEqual(['apps/*/{locale}.po'])
  })

  it('reads a Brazilian tag as the pt-br pack and leaves European Portuguese untranslated', async () => {
    const dir = createVite()
    const { log } = await runInit(['--profile', 'app', '--root', 'src', '--locales', 'en,pt'], dir)
    expect(read(dir, 'src/locales/pt.po')).toContain('msgstr "Início"')
    expect(read(dir, 'src/lib/i18n.ts')).toContain(
      "'pt': () => import('basalt-ui/messages/pt-br').then((pack) => pack.ptBR)",
    )
    expect(log).not.toContain("translate the seeds' messages")
    expect(untranslated(['en', 'pt-BR', 'pt-PT'])).toEqual(['pt-PT'])
  })

  it('produces no diff on a second run, and keeps an edited catalogue', async () => {
    const dir = createVite()
    expect((await runInit(argv, dir)).code).toBe(0)
    put(dir, 'src/locales/de.po', 'msgid ""\nmsgstr ""\n\nmsgid "Home"\nmsgstr "Zuhause"\n')
    const once = snapshot(dir)
    expect((await runInit(argv, dir)).code).toBe(0)
    expect(snapshot(dir)).toEqual(once)
  })
})

describe('init: a clean app', () => {
  const argv = ['--profile', 'app', '--root', 'src']
  const ASSETS = [
    'src/assets/hero.png',
    'src/assets/react.svg',
    'src/assets/vite.svg',
    'public/icons.svg',
    'public/favicon.svg',
  ]
  const stockBytes = (path: string): Buffer => readFileSync(join(STOCK_DIR, VITE_TEMPLATE, path))

  /** A create-vite app with every file init looks at, binary assets included. */
  function viteApp(): string {
    const dir = createVite()
    put(dir, 'tsconfig.json', stockFile(`${VITE_TEMPLATE}/tsconfig.json`))
    for (const path of ASSETS) {
      mkdirSync(dirname(join(dir, path)), { recursive: true })
      writeFileSync(join(dir, path), stockBytes(path))
    }
    return dir
  }

  const OXFMT = resolve(import.meta.dirname, '../../../../../node_modules/.bin/oxfmt')
  const oxfmt = (dir: string, args: string[]): { status: number | null; stdout: string } => {
    const out = spawnSync(OXFMT, args, { cwd: dir, encoding: 'utf8' })
    return { status: out.status, stdout: out.stdout }
  }

  it("removes create-vite's demo assets and favicon link, and the empty directory", async () => {
    const dir = viteApp()
    await runInit(argv, dir)
    for (const path of ASSETS) expect(existsSync(join(dir, path))).toBe(false)
    expect(existsSync(join(dir, 'src/assets'))).toBe(false)
    expect(read(dir, 'index.html')).not.toContain('favicon')
  })

  it('keeps an asset the app changed or still imports, and a favicon it changed', async () => {
    const dir = viteApp()
    writeFileSync(join(dir, 'src/assets/react.svg'), '<svg>mine</svg>')
    put(
      dir,
      'src/components/logo.tsx',
      "import hero from '../assets/hero.png'\nexport const logo = hero\n",
    )
    writeFileSync(join(dir, 'public/favicon.svg'), '<svg>mine</svg>')
    await runInit(argv, dir)
    expect(read(dir, 'index.html')).toContain('href="/favicon.svg"')
    expect(read(dir, 'src/assets/react.svg')).toBe('<svg>mine</svg>')
    expect(existsSync(join(dir, 'src/assets/hero.png'))).toBe(true)
    expect(existsSync(join(dir, 'src/assets/vite.svg'))).toBe(false)
    expect(read(dir, 'public/favicon.svg')).toBe('<svg>mine</svg>')
  })

  it('seeds the pages lane once: config, one spec, the test script, the install line', async () => {
    const dir = viteApp()
    const { log } = await runInit(argv, dir)
    const config = read(dir, 'playwright.config.ts')
    expect(config).toContain('bun run build && bunx vite preview')
    expect(config).not.toContain('{{')
    const spec = read(dir, 'e2e/app.spec.ts')
    expect(spec).toContain('quality.axe(page)')
    expect(spec).toContain('expectShellInvariants(page)')
    expect(JSON.parse(read(dir, 'package.json')).scripts.test).toBe('playwright test')
    expect(read(dir, '.gitignore')).toContain('test-results/')
    expect(log).toMatch(
      /to do: install the pages lane.*bun add --dev --exact @playwright\/test @axe-core\/playwright@\^\d.*bunx playwright install chromium/,
    )
    const once = snapshot(dir)
    await runInit(argv, dir)
    expect(snapshot(dir)).toEqual(once)
  })

  it('leaves a Playwright config the app has, a test script, and an app with no _app layout', async () => {
    const own = viteApp()
    put(own, 'playwright.config.js', 'export default {}\n')
    await runInit(argv, own)
    expect(existsSync(join(own, 'playwright.config.ts'))).toBe(false)
    expect(existsSync(join(own, 'e2e/app.spec.ts'))).toBe(false)

    const scripted = viteApp()
    put(scripted, 'package.json', JSON.stringify({ name: 'fixture', scripts: { test: 'vitest' } }))
    await runInit(argv, scripted)
    expect(JSON.parse(read(scripted, 'package.json')).scripts.test).toBe('vitest')

    const bare = viteApp()
    put(bare, 'src/routes/__root.tsx', 'export const Route = {}\n')
    const { log } = await runInit(argv, bare)
    expect(log).toContain('skipped the test lane')
    expect(existsSync(join(bare, 'playwright.config.ts'))).toBe(false)
  })

  it("writes .oxfmtrc.json from the package's oxfmt config plus the ignores, and a format script", async () => {
    const dir = viteApp()
    await runInit(argv, dir)
    const base = JSON.parse(readFileSync(join(packageRoot(), 'configs/oxfmt.json'), 'utf8'))
    const written = JSON.parse(read(dir, '.oxfmtrc.json')) as { ignorePatterns: string[] }
    expect(written).toEqual({ ...base, ignorePatterns: written.ignorePatterns })
    expect(written.ignorePatterns).toContain('src/tokens.css')
    expect(JSON.parse(read(dir, 'package.json')).scripts.format).toBe('oxfmt .')
  })

  it('formats what it wrote through the repo’s own oxfmt, once peers are installed', async () => {
    const dir = viteApp()
    const { formats } = await runInit(argv, dir)
    expect(formats).toHaveLength(1)
    const files = formats[0]?.slice(formats[0].indexOf('oxfmt') + 1) ?? []
    expect(files).toEqual(
      expect.arrayContaining(['package.json', 'vite.config.ts', 'DESIGN.md', 'tsconfig.json']),
    )
    expect(
      (await runInit(['--profile', 'app', '--root', 'src', '--no-install'], viteApp())).formats,
    ).toEqual([])
    const prettier = repo({ '.prettierignore': 'dist' })
    expect((await runInit(argv, prettier)).formats).toEqual([])
  })

  it('leaves a fresh app that passes oxfmt --check . when the formatter runs', async () => {
    const dir = viteApp()
    const run: InitDeps['run'] = (command, cwd) => {
      const at = command.indexOf('oxfmt')
      return at === -1 || oxfmt(cwd, command.slice(at + 1)).status === 0
    }
    expect((await runInit(argv, dir, { run })).code).toBe(0)
    expect(oxfmt(dir, ['--check', '.']).status).toBe(0)
    const once = snapshot(dir)
    await runInit(argv, dir, { run })
    expect(snapshot(dir)).toEqual(once)
  })
})

describe('init: a second run keeps a retuned accent', () => {
  const retuned = ['--profile', 'app', '--root', 'src', '--accent', '#0f8a7e']

  it('keeps the sheet, the flags and the order of the token rows through init and sync', async () => {
    const dir = repo()
    await runInit(retuned, dir)
    const rows = manifestOf(dir).tokens
    const sheet = read(dir, 'src/tokens.css')

    expect((await runInit(['--profile', 'app'], dir)).code).toBe(0)
    await sync({}, dir)

    expect(manifestOf(dir).tokens).toEqual(rows)
    expect(read(dir, 'src/tokens.css')).toBe(sheet)
  })

  it('takes the flags it does not name from the recorded row, one by one', async () => {
    const dir = repo()
    await runInit(retuned, dir)
    await runInit(['--profile', 'app', '--neutral', 'slate'], dir)
    expect(manifestOf(dir).tokens[0]?.flags).toEqual(['--accent', '#0f8a7e', '--neutral', 'slate'])
  })

  it('keeps a recorded --tokens-out instead of adding a second sheet', async () => {
    const dir = repo()
    await runInit([...retuned, '--tokens-out', 'src/css/theme.css'], dir)
    await runInit(['--profile', 'app'], dir)
    expect(manifestOf(dir).tokens.map((t) => t.out)).not.toContain('src/tokens.css')
    expect(existsSync(join(dir, 'src/tokens.css'))).toBe(false)
  })

  it('seeds a DESIGN.md that doctor passes', async () => {
    const dir = repo()
    await runInit(retuned, dir)
    expect(read(dir, 'DESIGN.md')).not.toContain('#0f8a7e')
    const [result] = await runChecks(buildContext(dir, { baseRef: null }), [11])
    expect(result?.detail ?? '').not.toContain('hex literal')
  })
})
