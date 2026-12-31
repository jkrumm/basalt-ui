/** `init --tauri`: what it writes, that a second run changes nothing, and where it is refused. */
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
import { dirname, join, resolve } from 'node:path'

import { init } from './index'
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

/** A Rust source without `main.rs`'s test module, whose probe command no app ships. */
function shipped(dir: string, file: string): string {
  const source = read(dir, `src-tauri/src/${file}`)
  return file === 'main.rs' ? (source.split('#[cfg(test)]')[0] ?? '') : source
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

async function runInit(
  argv: string[],
  dir: string,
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
    })
    return { code, log, commands }
  } finally {
    console.log = saved.log
    console.error = saved.error
  }
}

const ARGS = ['--profile', 'app', '--root', 'src', '--tauri']
const NATIVE = [...ARGS, '--native', 'share,keychain,quicklook']

describe('init --tauri', () => {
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
      'src/error.rs',
      'tauri.release.conf.json',
      'tauri.conf.json',
      'tauri.cef.conf.json',
      'entitlements.plist',
      'capabilities/default.json',
      'icons/icon.png',
      '.gitignore',
      'AGENTS.md',
      'memory-visits.sh',
    ]) {
      expect(existsSync(join(dir, 'src-tauri', path))).toBe(true)
    }
    const config = JSON.parse(read(dir, 'src-tauri/tauri.conf.json'))
    expect(config.productName).toBe('desk-app')
    expect(config.identifier).toBe('com.example.desk-app')
    expect(config.build.beforeDevCommand).toBe('bun run dev --port 5173 --strictPort')
    expect(config.app.windows[0]).toMatchObject({
      width: 1280,
      height: 800,
      minWidth: 720,
      minHeight: 560,
    })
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
    const rules = read(dir, 'src-tauri/AGENTS.md')
    expect(rules).toContain('Element.animate')
    expect(rules).toContain('onUpdate')
    const spec = read(dir, 'e2e/tauri.spec.ts')
    for (const check of ['focusReturns', 'reachableAt', 'visitsDoNotGrow', 'Element.animate']) {
      expect(spec).toContain(check)
    }
    expect(read(dir, 'src-tauri/memory-visits.sh')).toContain('APP_TOUR=30')
    expect(read(dir, 'src-tauri/src/main.rs')).toContain('APP_TOUR')
    // A walk that stayed on one route reads as no growth, so the script fails on it.
    expect(read(dir, 'src-tauri/src/main.rs')).toContain('changed no route')
    expect(read(dir, 'src-tauri/memory-visits.sh')).toContain('changed no route')

    const own = app({ 'e2e/tauri.spec.ts': '// mine\n' })
    await runInit(ARGS, own)
    expect(read(own, 'e2e/tauri.spec.ts')).toBe('// mine\n')
  })

  it('writes no command, no `unsafe` and no macOS crate by default', async () => {
    const dir = app()
    await runInit(ARGS, dir)
    expect(readdirSync(join(dir, 'src-tauri/src')).toSorted()).toEqual(['error.rs', 'main.rs'])
    for (const file of ['error.rs', 'main.rs']) {
      expect(read(dir, `src-tauri/src/${file}`)).not.toMatch(/\bunsafe\b|__[A-Z_]+__/)
    }
    expect(shipped(dir, 'main.rs')).not.toContain('invoke_handler')
    expect(read(dir, 'src-tauri/Cargo.toml')).not.toMatch(/target_os|__[A-Z_]+__/)
    const readme = read(dir, 'src-tauri/README.md')
    expect(readme).not.toMatch(/keychain_get|quicklook_thumbnail|__[A-Z_]+__/)
  })

  it('writes only the commands `--native` names', async () => {
    const dir = app()
    await runInit([...ARGS, '--native', 'keychain'], dir)
    expect(readdirSync(join(dir, 'src-tauri/src')).toSorted()).toEqual([
      'error.rs',
      'keychain.rs',
      'main.rs',
    ])
    const main = read(dir, 'src-tauri/src/main.rs')
    expect(main).toContain('mod keychain;')
    expect(main).toContain('keychain::keychain_get,')
    expect(main).not.toMatch(/quicklook|share::/)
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
      ...source.matchAll(/#\[tauri::command\]\s*(?:pub )?async fn (\w+)[^{]*?->\s*([^{]+?)\s*\{/g),
    ])
    // Every command is async and matched: none slips past the check as a sync one.
    expect(commands.length).toBe(sources.join('').split('#[tauri::command]').length - 1)
    expect(commands.map(([, name]) => name)).toEqual(
      expect.arrayContaining(['share', 'keychain_get', 'quicklook_thumbnail']),
    )
    for (const [, , returns] of commands) expect(returns).toMatch(/^Result<.+, Error>$/)
    const main = read(dir, 'src-tauri/src/main.rs')
    expect(main.indexOf('.plugin(tauri_plugin_single_instance')).toBe(main.indexOf('.plugin('))
    const release = JSON.parse(read(dir, 'src-tauri/tauri.release.conf.json'))
    expect(release.plugins.updater.endpoints[0]).toContain('<your-domain>')
    expect(JSON.parse(read(dir, 'src-tauri/tauri.conf.json')).plugins).toBeUndefined()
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
