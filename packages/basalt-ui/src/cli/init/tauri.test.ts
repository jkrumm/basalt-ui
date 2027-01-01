/** `init --tauri`: what it writes, that a second run changes nothing, and where it is refused. */
import { afterEach, describe, expect, it } from 'bun:test'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import { init } from './index'
import type { CargoPort } from './tauri-target'
import { TAURI_API, TAURI_CLI } from './tauri-target'

const repos: string[] = []
afterEach(() => {
  for (const dir of repos.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function put(dir: string, path: string, content: string): void {
  mkdirSync(dirname(join(dir, path)), { recursive: true })
  writeFileSync(join(dir, path), content)
}

const read = (dir: string, path: string): string => readFileSync(join(dir, path), 'utf8')

/** A Rust source without `lib.rs`'s test module, whose probe command no app ships. */
function shipped(dir: string, file: string): string {
  const source = read(dir, `src-tauri/src/${file}`)
  return file === 'lib.rs' ? (source.split('#[cfg(test)]')[0] ?? '') : source
}

function app(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(resolve(tmpdir(), 'basalt-tauri-'))
  repos.push(dir)
  mkdirSync(join(dir, '.git'))
  put(dir, 'package.json', JSON.stringify({ name: '@me/Desk App', scripts: { dev: 'vite' } }))
  put(dir, 'bun.lock', '')
  put(dir, 'vite.config.ts', 'export default {}\n')
  for (const [path, content] of Object.entries(files)) put(dir, path, content)
  return dir
}

function snapshot(dir: string): Record<string, string> {
  const files: Record<string, string> = {}
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name).slice(dir.length + 1)
    files[path] = readFileSync(join(dir, path), 'base64')
  }
  return files
}

/** A cargo nobody asked for: a call from a case that expects none fails the step, so the case says so. */
const unexpectedCargo: CargoPort = () => {
  throw new Error('cargo was not expected')
}

async function runInit(
  argv: string[],
  dir: string,
  cargo: CargoPort = unexpectedCargo,
): Promise<{ code: number; log: string; commands: string[][] }> {
  const saved = { log: console.log, error: console.error }
  const commands: string[][] = []
  let log = ''
  const sink = (...args: unknown[]): void => {
    log += `${args.join(' ')}\n`
  }
  console.log = sink
  console.error = sink
  try {
    const code = await init(argv, dir, {
      run: (command) => (commands.push(command), true),
      doctor: async () => 0,
      routeTree: async () => null,
      bunVersion: '1.4.5',
      cargo,
    })
    return { code, log, commands }
  } finally {
    console.log = saved.log
    console.error = saved.error
  }
}

/** The --native sets whose first name is `first`, in the order `init` joins them. */
function subsets(first: string): string[] {
  if (first === '') return ['']
  const later = ['keychain', 'quicklook', 'share'].slice(
    ['keychain', 'quicklook', 'share'].indexOf(first) + 1,
  )
  return later.reduce((sets, name) => [...sets, ...sets.map((set) => `${set},${name}`)], [first])
}

/** The repo's own oxfmt, which the app's format check runs too: the seeded files must pass it. */
const OXFMT = resolve(import.meta.dir, '../../../../../node_modules/.bin/oxfmt')
const ARGS = ['--profile', 'app', '--root', 'src', '--tauri']
const NATIVE = [...ARGS, '--native', 'share,keychain,quicklook']

/** A repo that is a Cargo and Bun workspace at once, the app in apps/desktop. */
function workspace(root: Record<string, string>): string {
  const dir = mkdtempSync(resolve(tmpdir(), 'basalt-tauri-ws-'))
  repos.push(dir)
  mkdirSync(join(dir, '.git'))
  put(dir, 'package.json', JSON.stringify({ name: 'desk', private: true, workspaces: ['apps/*'] }))
  put(dir, 'bun.lock', '')
  put(
    dir,
    'apps/desktop/package.json',
    JSON.stringify({
      name: '@me/desktop',
      dependencies: { 'basalt-ui': '^3.0.0' },
      scripts: { dev: 'vite' },
    }),
  )
  put(dir, 'apps/desktop/vite.config.ts', 'export default {}\n')
  put(dir, 'apps/desktop/index.html', '<!doctype html>\n')
  for (const [path, content] of Object.entries(root)) put(dir, path, content)
  return dir
}

const DESKTOP = ['--profile', 'app', '--root', 'apps/desktop/src', '--tauri']
const CRATE_PATH = 'apps/desktop/src-tauri'

/** A cargo that lists a manifest for each path, joined to the workspace root it is run in. */
const listing =
  (...paths: string[]): CargoPort =>
  (dir) => ({
    status: 'ok',
    stdout: JSON.stringify({ packages: paths.map((path) => ({ manifest_path: join(dir, path) })) }),
  })

describe('init --tauri in a Cargo workspace above the app', () => {
  it('joins the workspace as a member, with no workspace of its own', async () => {
    const dir = workspace({ 'Cargo.toml': '[workspace]\nmembers = ["tools/*"]\nresolver = "3"\n' })
    const { code, log } = await runInit(DESKTOP, dir, listing(CRATE_PATH + '/Cargo.toml'))
    expect(log).not.toContain('✖')
    expect(code).toBe(0)
    expect(read(dir, 'Cargo.toml')).toContain('members = ["tools/*", "apps/desktop/src-tauri"]')
    const crate = read(dir, CRATE_PATH + '/Cargo.toml')
    expect(crate).not.toContain('[workspace]')
    expect(crate).not.toContain('[lints]')
    expect(JSON.parse(read(dir, CRATE_PATH + '/mac-release.json')).app).toBe(
      '../../../target/release/bundle/macos/desktop.app',
    )
  })

  it('reads --root src typed in the app as that app, so its shell files are wired and fenced', async () => {
    const dir = workspace({})
    put(dir, 'apps/desktop/src/main.tsx', '')
    const { code } = await runInit(
      ['--profile', 'app', '--root', 'src', '--tauri'],
      join(dir, 'apps/desktop'),
    )
    expect(code).toBe(0)
    expect(existsSync(join(dir, 'apps/desktop/src/tokens.css'))).toBe(true)
    expect(existsSync(join(dir, 'src'))).toBe(false)
    for (const config of ['.oxfmtrc.json', '.oxlintrc.json']) {
      expect(read(dir, config)).toContain('"apps/desktop/src/lib/bindings.ts"')
    }
  })

  it('gives the crate its own workspace when no Cargo workspace sits above the app', async () => {
    const dir = workspace({})
    expect((await runInit(DESKTOP, dir)).code).toBe(0)
    const crate = read(dir, CRATE_PATH + '/Cargo.toml')
    expect(crate).toContain('[workspace]')
    expect(crate).toContain('[lints]\nworkspace = true')
  })

  it('inherits the lints of a workspace that declares them', async () => {
    const dir = workspace({
      'Cargo.toml':
        '[workspace]\nmembers = ["apps/**"]\n\n[workspace.lints.rust]\nunused_imports = "warn"\n',
    })
    expect((await runInit(DESKTOP, dir, listing(CRATE_PATH + '/Cargo.toml'))).code).toBe(0)
    expect(read(dir, CRATE_PATH + '/Cargo.toml')).toContain('[lints]\nworkspace = true\n')
    expect(read(dir, 'Cargo.toml')).toContain('members = ["apps/**"]')
  })

  it('prints the line to add when members is not a plain list, and leaves the workspace as it is', async () => {
    const manifest = '[workspace]\nmembers = [\n  # the tools\n  "tools/*",\n]\n'
    const dir = workspace({ 'Cargo.toml': manifest })
    const { code, log } = await runInit(DESKTOP, dir, listing())
    expect(code).toBe(0)
    expect(log).toContain('to do: add "' + CRATE_PATH + '" to members in Cargo.toml')
    expect(read(dir, 'Cargo.toml')).toBe(manifest)
  })

  for (const [label, manifest] of [
    ['a table', '[workspace]\nmembers = []\n\n[workspace.lints.rust]\nunsafe_code = "forbid"\n'],
    [
      'an inline table',
      '[workspace]\nmembers = []\n\n[workspace.lints.rust]\nunsafe_code = { level = "forbid", priority = -1 }\n',
    ],
    [
      'an inline rust table',
      '[workspace]\nmembers = []\n\n[workspace.lints]\nrust = { unsafe_code = "forbid" }\n',
    ],
    [
      'a dotted key',
      '[workspace]\nmembers = []\n\n[workspace.lints]\nrust.unsafe_code = "forbid"\n',
    ],
  ] as const) {
    it(`refuses share when the workspace sets unsafe_code to forbid, as ${label}, before the shell is written`, async () => {
      const dir = workspace({ 'Cargo.toml': manifest })
      const before = snapshot(dir)
      const { code, log } = await runInit([...DESKTOP, '--native', 'share'], dir)
      expect(code).toBe(1)
      expect(log).toContain('unsafe_code')
      expect(snapshot(dir)).toEqual(before)
    })
  }

  it('writes share under a deny, and leaves the root files and lint tables to the workspace', async () => {
    const dir = workspace({
      'Cargo.toml': '[workspace]\nmembers = []\n\n[workspace.lints.rust]\nunsafe_code = "deny"\n',
    })
    const { code, log } = await runInit(
      [...DESKTOP, '--native', 'share'],
      dir,
      listing(CRATE_PATH + '/Cargo.toml'),
    )
    expect(code).toBe(0)
    for (const path of ['clippy.toml', 'deny.toml', 'rust-toolchain.toml', '.cargo/config.toml']) {
      expect(existsSync(join(dir, CRATE_PATH, path))).toBe(false)
    }
    const crate = read(dir, CRATE_PATH + '/Cargo.toml')
    expect(crate).not.toMatch(/\[workspace[.\]]|\[profile/)
    expect(log).toContain('basalt-rust write')
    expect(log).toContain('unsafe-crates')
  })

  it('fails when cargo metadata does not list the crate it was joined to', async () => {
    const dir = workspace({ 'Cargo.toml': '[workspace]\nmembers = ["apps/*"]\n' })
    const { code, log } = await runInit(DESKTOP, dir, listing())
    expect(code).toBe(1)
    expect(log).toContain(CRATE_PATH + ' is not a member')
  })

  it('prints a to-do, not a pass, when cargo is not installed', async () => {
    const dir = workspace({ 'Cargo.toml': '[workspace]\nmembers = ["apps/*"]\n' })
    const { code, log } = await runInit(DESKTOP, dir, () => ({ status: 'missing' }))
    expect(code).toBe(0)
    expect(log).toContain('to do: cargo is not on the PATH')
  })

  it('changes nothing on a second run', async () => {
    const dir = workspace({ 'Cargo.toml': '[workspace]\nmembers = []\n' })
    await runInit(DESKTOP, dir, listing(CRATE_PATH + '/Cargo.toml'))
    const before = snapshot(dir)
    expect((await runInit(DESKTOP, dir, listing(CRATE_PATH + '/Cargo.toml'))).code).toBe(0)
    expect(snapshot(dir)).toEqual(before)
  })

  it('prints the to-do again on a second run, while the crate is not a member', async () => {
    const dir = workspace({
      'Cargo.toml': '[workspace]\nmembers = [\n  # the tools\n  "tools/*",\n]\n',
    })
    await runInit(DESKTOP, dir, listing())
    const { code, log } = await runInit(DESKTOP, dir, listing())
    expect(code).toBe(0)
    expect(log).toContain('to do: add "' + CRATE_PATH + '" to members in Cargo.toml')
  })

  it('does not join a kept src-tauri/ that has no Cargo.toml, and leaves the workspace as it is', async () => {
    const manifest = '[workspace]\nmembers = ["tools/*"]\n'
    const dir = workspace({ 'Cargo.toml': manifest, [CRATE_PATH + '/tauri.conf.json']: '{}\n' })
    const { code, log } = await runInit(DESKTOP, dir, listing())
    expect(code).toBe(1)
    expect(log).toContain(CRATE_PATH + '/Cargo.toml is missing')
    expect(read(dir, 'Cargo.toml')).toBe(manifest)
  })

  it('does not join a kept src-tauri/ that declares its own workspace, and leaves the outer one as it is', async () => {
    const manifest = '[workspace]\nmembers = ["tools/*"]\n'
    const dir = workspace({
      'Cargo.toml': manifest,
      [CRATE_PATH + '/Cargo.toml']: '[workspace]\n\n[package]\nname = "desk"\n',
    })
    const { code, log } = await runInit(DESKTOP, dir, listing(CRATE_PATH + '/Cargo.toml'))
    expect(code).toBe(0)
    expect(log).toContain('declares its own [workspace]')
    expect(read(dir, 'Cargo.toml')).toBe(manifest)
  })

  it('keeps a src-tauri/ the run leaves alone when the workspace forbids unsafe_code', async () => {
    const dir = workspace({
      'Cargo.toml': '[workspace]\nmembers = []\n\n[workspace.lints.rust]\nunsafe_code = "forbid"\n',
      [CRATE_PATH + '/Cargo.toml']: '[package]\nname = "desk"\n',
    })
    const { code, log } = await runInit(
      [...DESKTOP, '--native', 'share'],
      dir,
      listing(CRATE_PATH + '/Cargo.toml'),
    )
    expect(code).toBe(0)
    expect(log).not.toContain('Nothing was written')
    expect(read(dir, CRATE_PATH + '/Cargo.toml')).toBe('[package]\nname = "desk"\n')
  })
})

describe('init --tauri', () => {
  it('writes the shared Rust standard, its lint tables and exact versions only', async () => {
    const dir = app()
    expect((await runInit(NATIVE, dir)).code).toBe(0)
    for (const path of ['clippy.toml', 'deny.toml', 'rust-toolchain.toml', '.cargo/config.toml']) {
      expect(existsSync(join(dir, 'src-tauri', path))).toBe(true)
    }
    expect(read(dir, 'src-tauri/deny.toml')).toContain(
      'allow-git = ["https://github.com/tauri-apps/plugins-workspace"]',
    )
    const cargo = read(dir, 'src-tauri/Cargo.toml')
    for (const table of ['rust', 'clippy', 'cargo']) {
      expect(cargo).toContain(`[workspace.lints.${table}]`)
    }
    expect(cargo).toContain('[lints]\nworkspace = true')
    expect(cargo).toContain('unsafe-crates = ["desk-app"]')
    expect(cargo).toContain('[profile.dev]\ndebug = "line-tables-only"')
    // Every dependency, inline or in a table, names one version.
    const versions = [...cargo.matchAll(/(?:^[\w-]+ = |\bversion = )"([^"]*)"/gm)]
      .map((found) => found[1] ?? '')
      // Not `edition = "2024"`.
      .filter((value) => /^[\^~=]?\d+(\.|$)/.test(value) && value !== '2024')
    expect(versions.length).toBeGreaterThan(15)
    expect(versions.filter((value) => !/^(=\d+\.\d+\.\d+|0\.1\.0$)/.test(value))).toEqual([])
  })

  it('writes src-tauri/, the CLI pin and the scripts', async () => {
    const dir = app()
    const { code, commands, log } = await runInit(ARGS, dir)
    expect(log).not.toContain('✖')
    expect(code).toBe(0)
    for (const path of [
      'Cargo.toml',
      'build.rs',
      'permissions/default.toml',
      'src/main.rs',
      'src/lib.rs',
      'src/error.rs',
      'tauri.dev.conf.json',
      'dev.sh',
      'tauri.release.conf.json',
      'tauri.conf.json',
      'tauri.cef.conf.json',
      'entitlements.plist',
      'release-entitlements.plist',
      'mac-release.sh',
      'mac-release.json',
      'capabilities/default.json',
      'icons/icon.png',
      '.gitignore',
      'memory-visits.sh',
      'scroll-frames.sh',
    ]) {
      expect(existsSync(join(dir, 'src-tauri', path))).toBe(true)
    }
    const config = JSON.parse(read(dir, 'src-tauri/tauri.conf.json'))
    expect(config.productName).toBe('desk-app')
    expect(config.identifier).toBe('com.example.desk-app')
    expect(config.build.beforeDevCommand).toBe('bun run dev --port 5173 --strictPort')
    expect(read(dir, 'src-tauri/src/window.rs')).toContain(
      '.inner_size(1280.0, 800.0)\n        .min_inner_size(720.0, 560.0)',
    )
    expect(read(dir, 'src-tauri/Cargo.toml')).toContain('default = ["wry"]')
    // The CLI and the crates come from one release.
    expect(read(dir, 'src-tauri/Cargo.toml')).toContain(`\ntauri = "=${TAURI_CLI.version}"`)
    const { csp } = config.app.security
    expect(csp['default-src']).toBe("'self'")
    expect(csp['script-src']).toBe("'self'")
    expect(csp['connect-src']).toBe("'self' ipc: http://ipc.localhost")
    const scripts = JSON.parse(read(dir, 'package.json')).scripts
    expect(scripts['tauri:build']).toBe('tauri build')
    expect(scripts['tauri:build:cef']).toContain('--features cef')
    expect(scripts['tauri:build:cef']).toEndWith('-- --no-default-features')
    expect(commands.flat()).toContain(`${TAURI_CLI.name}@${TAURI_CLI.version}`)
    expect(commands.flat()).toContain('@tauri-apps/api@3.0.0-alpha.4')
    expect(commands.flat()).toContain('basalt-config@^2.3.0')
    expect(scripts['release:mac']).toBe('bash src-tauri/mac-release.sh')
    expect(JSON.parse(read(dir, 'src-tauri/mac-release.json'))).toEqual({
      app: 'target/release/bundle/macos/desk-app.app',
      entitlements: 'release-entitlements.plist',
      expect: { executables: ['Contents/MacOS/desk-app'] },
      pack: { kind: 'dmg', update: 'tauri' },
    })
  })

  it('seeds the commands, the native menu and the desktop entry that main.tsx imports', async () => {
    const dir = app()
    await runInit(ARGS, dir)
    expect(read(dir, 'src/commands.ts')).toContain("'app.reload'")
    expect(read(dir, 'src/native-menu.ts')).toContain('runMenuCommand(commands, each.id)')
    expect(read(dir, 'src/desktop.ts')).toContain(
      "installNativeMenu(COMMANDS, { View: ['app.reload'] })",
    )
    expect(read(dir, 'src/main.tsx')).toContain("import './index.css'\nimport './desktop'\n")
  })

  it('keeps the app’s own commands and starts its menu with the system menus', async () => {
    const own = 'export const COMMANDS = defineCommands({})\n'
    const dir = app({ 'src/commands.ts': own })
    await runInit(ARGS, dir)
    expect(read(dir, 'src/commands.ts')).toBe(own)
    expect(read(dir, 'src/desktop.ts')).toContain('installNativeMenu(COMMANDS, {})')
  })

  it('prints a todo where main.tsx or COMMANDS is not what it expects', async () => {
    const noCss = app({ 'src/main.tsx': 'console.log(1)\n' })
    expect((await runInit(ARGS, noCss)).log).toContain("add `import './desktop'`")
    expect(read(noCss, 'src/main.tsx')).not.toContain('./desktop')

    const noExport = app({ 'src/commands.ts': 'export const OTHER = 1\n' })
    expect((await runInit(ARGS, noExport)).log).toContain('export COMMANDS')
    expect(existsSync(join(noExport, 'src/desktop.ts'))).toBe(false)
  })

  it('closes every command the capability does not grant', async () => {
    const dir = app()
    await runInit(ARGS, dir)
    expect(read(dir, 'src-tauri/permissions/default.toml')).toContain('permissions = []')
    expect(read(dir, 'src-tauri/build.rs')).toContain('const COMMANDS: &[&str] = &[];')
    const capability = JSON.parse(read(dir, 'src-tauri/capabilities/default.json'))
    expect(capability.permissions).toEqual(['core:default', 'core:window:allow-start-dragging'])
    const release = JSON.parse(read(dir, 'src-tauri/tauri.release.conf.json'))
    expect(release.plugins.updater.requireSignedVersion).toBe(true)
  })

  it('seeds the rules, the desktop spec and the memory script, and keeps a spec the app has', async () => {
    const dir = app()
    await runInit(ARGS, dir)
    const rules = read(dir, '.claude/rules/basalt-tauri.md')
    expect(rules).toContain("  - 'src-tauri/**'\n")
    expect(rules).toContain('Element.animate')
    expect(rules).toContain('onUpdate')
    expect(existsSync(join(dir, 'src-tauri/AGENTS.md'))).toBe(false)
    const spec = read(dir, 'e2e/tauri.spec.ts')
    for (const check of ['focusReturns', 'reachableAt', 'visitsDoNotGrow', 'Element.animate']) {
      expect(spec).toContain(check)
    }
    expect(read(dir, 'src-tauri/memory-visits.sh')).toContain('APP_TOUR=30')
    expect(read(dir, 'src-tauri/src/lib.rs')).toContain('APP_TOUR')
    // A walk that stayed on one route reads as no growth, so the script fails on it.
    expect(read(dir, 'src-tauri/src/lib.rs')).toContain('changed no route')
    expect(read(dir, 'src-tauri/memory-visits.sh')).toContain('changed no route')

    // The frame check's script, its debug hook and the lock skip, which comes before any build.
    const frames = read(dir, 'src-tauri/scroll-frames.sh')
    expect(frames).toContain('skipped: console locked')
    expect(frames.indexOf('skipped: console locked')).toBeLessThan(frames.indexOf('tauri build'))
    expect(frames).toContain('APP_FRAMES="$route"')
    expect(read(dir, 'src-tauri/src/lib.rs')).toContain('APP_FRAMES')

    const own = app({ 'e2e/tauri.spec.ts': '// mine\n' })
    await runInit(ARGS, own)
    expect(read(own, 'e2e/tauri.spec.ts')).toBe('// mine\n')
  })

  it('writes no command, no `unsafe` and no macOS crate by default', async () => {
    const dir = app()
    await runInit(ARGS, dir)
    const files = ['error.rs', 'lib.rs', 'log.rs', 'main.rs', 'window.rs']
    expect(readdirSync(join(dir, 'src-tauri/src')).toSorted()).toEqual(files)
    for (const file of files) {
      expect(read(dir, `src-tauri/src/${file}`)).not.toMatch(/\bunsafe\b|__[A-Z_]+__/)
    }
    expect(shipped(dir, 'lib.rs')).toContain('tauri_specta::collect_commands![])')
    expect(read(dir, 'src-tauri/Cargo.toml')).not.toMatch(/target_os = "macos"|__[A-Z_]+__/)
    const readme = read(dir, 'src-tauri/README.md')
    expect(readme).not.toMatch(/keychain_get|quicklook_thumbnail|__[A-Z_]+__/)
  })

  it.each([
    ['no --native', ARGS],
    ['--native share', [...ARGS, '--native', 'share']],
    ['every --native', NATIVE],
  ])('seeds the lab and the desktop README already formatted, %s', async (_, argv) => {
    const dir = app()
    await runInit(argv, dir)
    const check = Bun.spawnSync([OXFMT, '--check', 'lab/run.ts', 'src-tauri/README.md'], {
      cwd: dir,
      stdout: 'pipe',
      stderr: 'pipe',
    })
    expect(check.stdout.toString() + check.stderr.toString()).toContain('correct format')
    expect(check.exitCode).toBe(0)
  })

  it('writes only the commands `--native` names', async () => {
    const dir = app()
    await runInit([...ARGS, '--native', 'keychain'], dir)
    expect(readdirSync(join(dir, 'src-tauri/src')).toSorted()).toEqual([
      'error.rs',
      'keychain.rs',
      'lib.rs',
      'log.rs',
      'main.rs',
      'window.rs',
    ])
    const lib = read(dir, 'src-tauri/src/lib.rs')
    expect(lib).toContain('mod keychain;')
    expect(lib).toContain('keychain::keychain_get,')
    expect(lib).not.toMatch(/quicklook|share::/)
    const cargo = read(dir, 'src-tauri/Cargo.toml')
    expect(cargo).toContain('security-framework')
    expect(cargo).not.toContain('objc2')
    const array = /= &\[([^\]]*)\]/.exec(read(dir, 'src-tauri/build.rs'))?.[1] ?? ''
    const listed = [...array.matchAll(/"(\w+)"/g)].map(([, name]) => name)
    expect(listed).toEqual(['keychain_set', 'keychain_get', 'keychain_delete'])
    const capability = JSON.parse(read(dir, 'src-tauri/capabilities/default.json'))
    expect(capability.permissions.slice(2)).toEqual([
      'allow-keychain-set',
      'allow-keychain-get',
      'allow-keychain-delete',
    ])
    const readme = read(dir, 'src-tauri/README.md')
    expect(readme).toContain('keychain_get')
    expect(readme).not.toMatch(/quicklook_thumbnail|any path/)
  })

  it('returns the one error type from every command and keeps the updater a placeholder', async () => {
    const dir = app()
    await runInit(NATIVE, dir)
    expect(read(dir, 'src-tauri/Cargo.toml')).toContain('objc2-quick-look-thumbnailing')
    expect(read(dir, 'src-tauri/README.md')).toContain(
      '`quicklook_thumbnail` and `share` take any path',
    )
    const sources = readdirSync(join(dir, 'src-tauri/src')).map((file) => shipped(dir, file))
    const commands = sources.flatMap((source) => [
      ...source.matchAll(
        /#\[tauri::command\]\s*(?:pub(?:\(crate\))? )?async fn (\w+)[^{]*?->\s*([^{]+?)\s*\{/g,
      ),
    ])
    // Every command is async and matched: none slips past the check as a sync one.
    expect(commands.length).toBe(sources.join('').split('#[tauri::command]').length - 1)
    expect(commands.map(([, name]) => name)).toEqual(
      expect.arrayContaining(['share', 'keychain_get', 'quicklook_thumbnail']),
    )
    for (const [, , returns] of commands) expect(returns).toMatch(/^Result<.+, Error>$/)
    const lib = read(dir, 'src-tauri/src/lib.rs')
    expect(lib.indexOf('.plugin(tauri_plugin_single_instance')).toBe(lib.indexOf('.plugin('))
    const release = JSON.parse(read(dir, 'src-tauri/tauri.release.conf.json'))
    expect(release.plugins.updater.endpoints[0]).toContain('<your-domain>')
    expect(JSON.parse(read(dir, 'src-tauri/tauri.conf.json')).plugins).toBeUndefined()
  })

  it('seeds the typed side of the shell: a closed ErrorCode, bindings.ts and native.ts', async () => {
    const dir = app()
    await runInit(ARGS, dir)
    expect(read(dir, 'src-tauri/src/error.rs')).toContain('pub code: ErrorCode,')
    // Without the doc comment specta writes above each variant.
    const bindings = read(dir, 'src/lib/bindings.ts')
      .replace(/\/\*\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
    expect(bindings).toContain(
      'export type ErrorCode = "invalid" | "not_found" | "panic" | "task" | "window" | "keychain" | "quicklook";',
    )
    expect(read(dir, 'src/lib/native.ts')).toContain('export async function call<T>')
    expect(read(dir, 'src-tauri/src/lib.rs')).toContain('tauri_specta::collect_commands![])')
    for (const file of ['.oxlintrc.json', '.oxfmtrc.json']) {
      expect(read(dir, file)).toContain('src/lib/bindings.ts')
    }
  })

  // The crate's own test compares these byte for byte; this holds the commands without Rust.
  it.each(['', 'keychain', 'quicklook', 'share'].flatMap((first) => subsets(first)))(
    'seeds the bindings of --native %j',
    async (native) => {
      const dir = app()
      await runInit(native === '' ? ARGS : [...ARGS, '--native', native], dir)
      const array = /= &\[([^\]]*)\]/.exec(read(dir, 'src-tauri/build.rs'))?.[1] ?? ''
      const listed = [...array.matchAll(/"(\w+)"/g)].map(([, name]) => name)
      const bound = [...read(dir, 'src/lib/bindings.ts').matchAll(/__TAURI_INVOKE<.*?>\("(\w+)"/g)]
      expect(bound.map(([, name]) => name)).toEqual(listed)
    },
  )

  it('writes its own bindings again, and keeps a bindings.ts that is not the shell’s', async () => {
    const stale =
      '// This file has been generated by Tauri Specta. Do not edit this file manually.\n'
    const again = app({ 'src/lib/bindings.ts': stale })
    await runInit(ARGS, again)
    expect(read(again, 'src/lib/bindings.ts')).toContain('export type ErrorCode')
    const own = app({ 'src/lib/bindings.ts': '// mine\n' })
    const { log } = await runInit(ARGS, own)
    expect(read(own, 'src/lib/bindings.ts')).toBe('// mine\n')
    expect(log).toContain('UPDATE_BINDINGS=1 cargo test')
  })

  it('builds the window in code, hidden on the canvas color of both schemes', async () => {
    const dir = app()
    await runInit(ARGS, dir)
    expect(JSON.parse(read(dir, 'src-tauri/tauri.conf.json')).app.windows).toEqual([])
    const window = read(dir, 'src-tauri/src/window.rs')
    expect(window).toContain('WebviewWindowBuilder::new(app, "main"')
    expect(window).toContain('.title("desk-app")')
    expect(window).toContain('.visible(false)')
    expect(window).toContain('.on_navigation(')
    // The page's canvas in tokens.css, light first: the dark value repeats per scheme selector.
    const tokens = readFileSync(resolve(import.meta.dir, '../../css/tokens.css'), 'utf8')
    const canvas = [
      ...new Set([...tokens.matchAll(/--basalt-canvas: #(\w{6});/g)].map(([, hex = '']) => hex)),
    ]
    const rust = [
      ...window.matchAll(/CANVAS_\w+: Color = Color\(0x(\w\w), 0x(\w\w), 0x(\w\w), 0xff\)/g),
    ]
    expect(canvas).toHaveLength(2)
    expect(rust.map(([, r, g, b]) => `${r}${g}${b}`)).toEqual(canvas)
    expect(read(dir, 'src-tauri/src/lib.rs')).toContain('window::open(app)?;')
  })

  it('logs to a file, panics included, and pins the window-state plugin to a git rev', async () => {
    const dir = app()
    await runInit(ARGS, dir)
    expect(read(dir, 'src-tauri/src/log.rs')).toContain('tauri_plugin_log::Builder::new()')
    expect(read(dir, 'src-tauri/src/lib.rs')).toContain('.plugin(log::plugin())')
    expect(read(dir, 'src-tauri/src/error.rs')).toContain('log::error!("panic: {info}")')
    const cargo = read(dir, 'src-tauri/Cargo.toml')
    expect(cargo).toContain('tauri-plugin-log = "=3.0.0-alpha.3"')
    expect(cargo).toContain(
      'tauri-plugin-window-state = { version = "=3.0.0-alpha.3", git = "https://github.com/tauri-apps/plugins-workspace", rev = "1069850effdbab17e13202c9762e93a6110ba52b" }',
    )
  })

  it('makes the header the title bar in Tauri on macOS, on the seeded layout', async () => {
    const dir = app()
    await runInit(ARGS, dir)
    const layout = read(dir, 'src/routes/_app.tsx')
    expect(layout).toContain("import { isNative } from '../lib/native'")
    expect(layout).toContain('isNative() && navigator')
    expect(layout).toContain("? 'native-overlay'")
    expect(layout).toContain('<AppShell chrome={CHROME} nav={NAV}')
  })

  it('names the chrome prop to add when the app keeps a layout without the shell line', async () => {
    const dir = app({ 'src/routes/_app.tsx': '// mine\n' })
    const { log } = await runInit(ARGS, dir)
    expect(read(dir, 'src/routes/_app.tsx')).toBe('// mine\n')
    expect(log).toContain("to do: give AppShell chrome='native-overlay'")
  })

  it('writes the screen-state lab beside e2e/, with its two make targets', async () => {
    const dir = app()
    const { code, log } = await runInit(ARGS, dir)
    expect(code).toBe(0)
    expect(log).not.toContain('✖')
    for (const path of ['lab/states/home.ts', 'lab/run.ts', 'lab/.gitignore', 'Makefile']) {
      expect(existsSync(join(dir, path))).toBe(true)
    }
    const states = read(dir, 'lab/states/home.ts')
    for (const line of [
      "home: { route: '/', api: {} }",
      "missing: { route: '/no-such-page', api: {} }",
      "'example-api': {",
    ]) {
      expect(states).toContain(line)
    }
    expect(read(dir, 'lab/run.ts')).toContain("const BUILD = 'bun run build'")
    expect(read(dir, 'lab/.gitignore')).toBe('out/\n')
    const make = read(dir, 'Makefile')
    expect(make).toMatch(/^state: /m)
    expect(make).toMatch(/^ui-states: /m)
    expect(make).toContain('\tbun lab/run.ts state $(S)')
    expect(make).toContain('\tbun lab/run.ts all')
    expect(read(dir, 'src-tauri/README.md')).toContain('make ui-states')
  })

  it('runs the lab through tsx in an app with no Bun', async () => {
    const dir = app()
    rmSync(join(dir, 'bun.lock'))
    put(dir, 'package-lock.json', '{}\n')
    await runInit(ARGS, dir)
    const make = read(dir, 'Makefile')
    expect(make).toContain('\tnpx --yes tsx lab/run.ts state $(S)')
    expect(make).toContain('\tnpx --yes tsx lab/run.ts all')
    expect(read(dir, 'lab/run.ts')).toContain("const BUILD = 'npm run build'")
  })

  it('keeps the lab file and the Makefile the app has, and names the targets to add', async () => {
    const dir = app({ 'lab/run.ts': '// mine\n', Makefile: 'check:\n\ttrue\n' })
    const { log } = await runInit(ARGS, dir)
    expect(read(dir, 'lab/run.ts')).toBe('// mine\n')
    expect(read(dir, 'Makefile')).toBe('check:\n\ttrue\n')
    expect(existsSync(join(dir, 'lab/states/home.ts'))).toBe(true)
    expect(log).toContain('to do: add the targets `state`')
  })

  it('writes a library entry a mobile build can link, its desktop plugins apart', async () => {
    const dir = app()
    await runInit(ARGS, dir)
    const lib = read(dir, 'src-tauri/src/lib.rs')
    expect(lib).toContain('#[cfg_attr(mobile, tauri::mobile_entry_point)]\npub fn run()')
    expect(read(dir, 'src-tauri/src/main.rs')).toContain('desk_app_lib::run();')
    const cargo = read(dir, 'src-tauri/Cargo.toml')
    expect(cargo).toContain('name = "desk_app_lib"\ncrate-type = ["staticlib", "cdylib", "rlib"]')
    const desktop = cargo.split(
      `[target.'cfg(not(any(target_os = "android", target_os = "ios")))'.dependencies]`,
    )
    expect(desktop).toHaveLength(2)
    for (const plugin of ['tauri-plugin-single-instance', 'tauri-plugin-updater']) {
      expect(desktop[0]).not.toContain(plugin)
      expect(desktop[1]).toContain(plugin)
    }
  })

  it('gives a dev run its own identity and, on APP_DEV_PORT, its own port', async () => {
    const dir = app()
    await runInit(ARGS, dir)
    const release = JSON.parse(read(dir, 'src-tauri/tauri.conf.json'))
    const dev = JSON.parse(read(dir, 'src-tauri/tauri.dev.conf.json'))
    expect(dev.identifier).toBe('com.example.desk-app.dev')
    expect(dev.identifier).not.toBe(release.identifier)
    expect(dev.productName).toBe('desk-app Dev')
    const scripts = JSON.parse(read(dir, 'package.json')).scripts
    expect(scripts['tauri:dev']).toBe('bash src-tauri/dev.sh')
    expect(scripts['tauri:dev:cef']).toStartWith('bash src-tauri/dev.sh --features cef ')
    expect(read(dir, 'src-tauri/dev.sh')).not.toMatch(/__[A-Z_]+__/)
    expect(read(dir, 'src-tauri/memory-visits.sh')).toContain(
      '--config src-tauri/tauri.dev.conf.json',
    )

    // A stand-in CLI that prints what it got, one argument a line.
    put(dir, 'node_modules/.bin/tauri', '#!/bin/sh\nprintf "%s\\n" "$@"\n')
    chmodSync(join(dir, 'node_modules/.bin/tauri'), 0o755)
    const run = (env: Record<string, string>): string[] => {
      const result = Bun.spawnSync(['bash', join(dir, 'src-tauri/dev.sh'), '--verbose'], {
        env: { HOME: dir, PATH: '/usr/bin:/bin', ...env },
      })
      expect(result.exitCode).toBe(0)
      return result.stdout.toString().trimEnd().split('\n')
    }
    const usual = run({})
    expect(usual.slice(0, 4)).toEqual([
      'dev',
      '--config',
      'src-tauri/tauri.dev.conf.json',
      '--config',
    ])
    expect(usual.at(-1)).toBe('--verbose')
    expect(JSON.parse(usual[4] ?? '')).toEqual({
      build: {
        devUrl: 'http://localhost:5173',
        beforeDevCommand: 'bun run dev --port 5173 --strictPort',
      },
    })
    expect(JSON.parse(run({ APP_DEV_PORT: '5199' })[4] ?? '')).toEqual({
      identifier: 'com.example.desk-app.dev.5199',
      build: {
        devUrl: 'http://localhost:5199',
        beforeDevCommand: 'bun run dev --port 5199 --strictPort',
      },
    })
  })

  it('raises a basalt-config too old to hold the release tool, which a plain init keeps', async () => {
    const installs = async (argv: string[], declared: string): Promise<string[]> => {
      const pkg = { name: 'desk', devDependencies: { 'basalt-config': declared } }
      const dir = app({ 'package.json': JSON.stringify(pkg) })
      return (await runInit(argv, dir)).commands
        .flat()
        .filter((arg) => arg.startsWith('basalt-config@'))
    }
    expect(
      await installs(
        ARGS.filter((arg) => arg !== '--tauri'),
        '^1.4.0',
      ),
    ).toEqual([])
    expect(await installs(ARGS, '^1.4.0')).toHaveLength(1)
    expect(await installs(ARGS, '^2.5.0')).toEqual([])
  })

  it('releases build, sign, notarize, verify, pack, and after a stop builds nothing again', async () => {
    const dir = app()
    await runInit(ARGS, dir)
    const bundle = join(dir, 'src-tauri/target/release/bundle/macos/desk-app.app')
    // Stand-ins that note their call; `notarize` stores the submission as the tool does, then stops once.
    const stubs: Record<string, string> = {
      tauri: `echo build >>"$LOG"; mkdir -p '${bundle}/Contents'`,
      'basalt-apple-slot': 'echo slot >>"$LOG"; exec "$@"',
      'basalt-mac-release': `echo "$1" >>"$LOG"
[[ "$1" != notarize ]] && exit 0
echo '{"id":"1","codeHash":"abc"}' >'${bundle}.notary.json'
[[ -e "$STOP" ]] && { rm "$STOP"; exit 1; }
exit 0`,
      codesign: 'echo CDHash=abc',
      plutil: 'echo 0.1.0',
    }
    for (const [name, body] of Object.entries(stubs)) {
      put(dir, `stubs/${name}`, `#!/usr/bin/env bash\n${body}\n`)
      chmodSync(join(dir, 'stubs', name), 0o755)
    }
    // The script's one real tool, wherever this machine keeps it.
    symlinkSync(Bun.which('jq') ?? 'jq', join(dir, 'stubs/jq'))
    const release = (): { code: number | null; calls: string[]; err: string } => {
      rmSync(join(dir, 'calls'), { force: true })
      const result = Bun.spawnSync(['bash', join(dir, 'src-tauri/mac-release.sh')], {
        env: {
          PATH: `${join(dir, 'stubs')}:/usr/bin:/bin`,
          LOG: join(dir, 'calls'),
          STOP: join(dir, 'stop'),
        },
      })
      const calls = existsSync(join(dir, 'calls')) ? read(dir, 'calls').trimEnd().split('\n') : []
      return { code: result.exitCode, calls, err: result.stderr.toString() }
    }
    const refused = release()
    expect(refused.code).toBe(1)
    expect(refused.err).toContain('placeholders')
    expect(refused.calls).toEqual([])

    put(dir, 'src-tauri/tauri.release.conf.json', '{}\n')
    // Without the tool it says what to add, before it builds.
    renameSync(join(dir, 'stubs/basalt-mac-release'), join(dir, 'tool'))
    const untooled = release()
    expect(untooled.err).toContain('basalt-config ^2.3.0')
    expect(untooled.calls).toEqual([])
    renameSync(join(dir, 'tool'), join(dir, 'stubs/basalt-mac-release'))
    put(dir, 'stop', '')
    const stopped = release()
    expect(stopped.code).toBe(1)
    expect(stopped.calls).toEqual(['build', 'slot', 'sign', 'notarize'])
    const resumed = release()
    expect(resumed.code).toBe(0)
    expect(resumed.calls).toEqual(['slot', 'notarize', 'verify', 'pack'])
    // A finished release leaves no submission behind, so the next one builds.
    expect(release().calls).toEqual(['build', 'slot', 'sign', 'notarize', 'verify', 'pack'])
  })

  it('changes nothing on a second run', async () => {
    const dir = app()
    await runInit(ARGS, dir)
    const before = snapshot(dir)
    expect((await runInit(ARGS, dir)).code).toBe(0)
    expect(snapshot(dir)).toEqual(before)
  })

  it.each(['Cargo.toml', 'tauri.conf.json', 'Tauri.toml', 'build.rs'])(
    'leaves a src-tauri/ that holds %s alone',
    async (name) => {
      const dir = app({ [`src-tauri/${name}`]: '// mine\n' })
      const { commands } = await runInit(ARGS, dir)
      expect(readdirSync(join(dir, 'src-tauri'))).toEqual([name])
      expect(read(dir, 'package.json')).not.toContain('tauri:build')
      expect(commands.flat().join(' ')).not.toContain(TAURI_CLI.name)
      expect(commands.flat().join(' ')).not.toContain(TAURI_API.name)
    },
  )

  it('writes src-tauri/ whole after a run that stopped halfway', async () => {
    const dir = app({ 'src-tauri.partial/tauri.conf.json': '{' })
    await runInit(ARGS, dir)
    expect(JSON.parse(read(dir, 'src-tauri/tauri.conf.json')).productName).toBe('desk-app')
    expect(existsSync(join(dir, 'src-tauri.partial'))).toBe(false)
  })

  it.each(['^2.9.0', '^2'])('replaces a declared %s CLI with the pin', async (declared) => {
    const dir = app()
    put(
      dir,
      'package.json',
      JSON.stringify({ name: 'desk', devDependencies: { [TAURI_CLI.name]: declared } }),
    )
    const { commands } = await runInit(ARGS, dir)
    expect(commands.flat()).toContain(`${TAURI_CLI.name}@${TAURI_CLI.version}`)
  })

  it('is refused outside app, with --start and on a bad --native, before anything is written', async () => {
    for (const argv of [
      ['--profile', 'app', '--tauri', '--native', 'share,clipboard'],
      ['--profile', 'app', '--tauri', '--native', ''],
      ['--profile', 'app', '--native', 'share'],
      ['--profile', 'parts', '--tauri'],
      ['--profile', 'site', '--tauri'],
      ['--profile', 'app', '--start', '--tauri'],
    ]) {
      const dir = app()
      const before = snapshot(dir)
      const { code, log } = await runInit(argv, dir)
      expect(code).toBe(1)
      expect(log).toMatch(/--tauri|--native/)
      expect(snapshot(dir)).toEqual(before)
    }
  })
})
