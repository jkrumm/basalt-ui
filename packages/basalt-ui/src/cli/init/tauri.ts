/**
 * `init --profile app --tauri`: a Tauri 3 desktop shell in `src-tauri/` beside the app's Vite config,
 * wry by default and CEF behind the `cef` feature. Written once: an existing `src-tauri/` is the
 * app's own, and nothing in it is touched.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'

import { packageManager } from '../package-manager'
import { resolveAppDir } from '../project'
import { VITE_CONFIGS } from '../router-wiring'
import { addScript, appName, say } from './steps'
import type { Ctx } from './steps'
import { NATIVE, ownsTauri } from './tauri-target'
import type { Native } from './tauri-target'

const TEMPLATES = 'agent/templates/tauri'

/** Template to path below `src-tauri/`. */
const FILES: readonly (readonly [template: string, path: string])[] = [
  ['build.rs.tpl', 'build.rs'],
  ['permissions-default.toml.tpl', 'permissions/default.toml'],
  ['main.rs.tpl', 'src/main.rs'],
  ['error.rs.tpl', 'src/error.rs'],
  ['tauri.release.conf.json.tpl', 'tauri.release.conf.json'],
  ['tauri.cef.conf.json.tpl', 'tauri.cef.conf.json'],
  ['entitlements.plist.tpl', 'entitlements.plist'],
  ['capability.json.tpl', 'capabilities/default.json'],
  ['gitignore.tpl', '.gitignore'],
  ['README.md.tpl', 'README.md'],
  ['icon.png', 'icons/icon.png'],
  ['AGENTS.md', 'AGENTS.md'],
  ['memory-visits.sh', 'memory-visits.sh'],
  ['tauri.conf.json.tpl', 'tauri.conf.json'],
  ['Cargo.toml.tpl', 'Cargo.toml'],
]

/** What one `--native` name adds beside its `src/<name>.rs`: handlers, macOS crates, a README row. */
const MODULES: Readonly<
  Record<Native, { commands: string[]; crates: string[]; row: string; takesPaths: boolean }>
> = {
  keychain: {
    commands: ['keychain_set', 'keychain_get', 'keychain_delete'],
    crates: ['security-framework = "3.7"'],
    row: '| `keychain_set`, `keychain_get`, `keychain_delete` | `account`, `secret` for set | the secret or `null` for get |',
    takesPaths: false,
  },
  quicklook: {
    commands: ['quicklook_thumbnail'],
    crates: [
      'block2 = "0.6"',
      'objc2 = "0.6"',
      'objc2-app-kit = "0.3"',
      'objc2-foundation = "0.3"',
      'objc2-quick-look-thumbnailing = "0.3"',
    ],
    row: '| `quicklook_thumbnail` | `path`, `size`, `scale?` | PNG bytes |',
    takesPaths: true,
  },
  share: {
    commands: ['share'],
    crates: ['objc2 = "0.6"', 'objc2-app-kit = "0.3"', 'objc2-foundation = "0.3"'],
    row: '| `share` | `paths` | nothing, once the share sheet opens |',
    takesPaths: true,
  },
}

const MACOS = '#[cfg(target_os = "macos")]'

/** The template values that depend on the chosen commands. A key that ends its line takes the line along. */
function nativeValues(chosen: readonly Native[]): Record<string, string> {
  const modules = chosen.map((name) => MODULES[name])
  const handlers = chosen.flatMap((name) =>
    MODULES[name].commands.map(
      (command) => `            ${MACOS}\n            ${name}::${command},\n`,
    ),
  )
  const commands = modules.flatMap((module) => module.commands)
  const quoted = commands.map((command) => `"${command}"`)
  // As rustfmt lays out an array: on one line up to 60 characters.
  const names =
    quoted.join(', ').length <= 60
      ? quoted.join(', ')
      : `${quoted.map((name) => `\n    ${name},`).join('')}\n`
  const allow = commands.map((command) => `,\n    "allow-${command.replaceAll('_', '-')}"`).join('')
  const crates = [...new Set(modules.flatMap((module) => module.crates))].toSorted()
  const paths = modules.filter((module) => module.takesPaths).flatMap((module) => module.commands)
  const warning =
    paths.length === 0
      ? ''
      : `\n${paths.map((command) => `\`${command}\``).join(' and ')} ${paths.length === 1 ? 'takes' : 'take'} any path the app's user can read, so remove ${paths.length === 1 ? 'it' : 'them'} if the webview shows\ncontent you do not trust.\n`
  const table = [
    "For the app's own UI to call with `invoke`; every one rejects with `{ code, message }`, also when it panics",
    '(`src/error.rs`). macOS only, except single instance (a second launch focuses the first) and the panic log.',
    '',
    '| Command | Arguments | Resolves |',
    '|-|-|-|',
    ...modules.map((module) => module.row),
  ]
  const none = [
    'The new desktop shell starts with no native command of its own. To add one, write it with `#[tauri::command]`,',
    'return the error type from `src/error.rs`, and register it with `invoke_handler` in `src/main.rs`. Single instance',
    '(a second launch focuses the first) and the panic log work without any command.',
  ]
  return {
    __COMMAND_NAMES__: names,
    __ALLOW__: allow,
    '__MODS__\n': chosen.map((name) => `${MACOS}\nmod ${name};\n`).join(''),
    '__HANDLER__\n':
      handlers.length === 0
        ? ''
        : `        .invoke_handler(tauri::generate_handler![\n${handlers.join('')}        ])\n`,
    '__MACOS_DEPS__\n':
      crates.length === 0
        ? ''
        : `[target.'cfg(target_os = "macos")'.dependencies]\n${crates.join('\n')}\n\n`,
    '__COMMANDS__\n': `${(chosen.length === 0 ? none : table).join('\n')}\n${warning}`,
  }
}

/** The desktop checks of the Playwright lane, beside the app's own specs. */
const SPEC = 'e2e/tauri.spec.ts'

const CEF = '--features cef --config src-tauri/tauri.cef.conf.json -- --no-default-features'

const SCRIPTS: Readonly<Record<string, string>> = {
  'tauri:dev': 'tauri dev',
  'tauri:build': 'tauri build',
  'tauri:dev:cef': `tauri dev ${CEF}`,
  'tauri:build:cef': `tauri build ${CEF}`,
}

/** A crate name, product name and bundle identifier part: lowercase, digits and hyphens, a letter first. */
function slug(name: string): string {
  const clean = name
    .replace(/^@[^/]+\//, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return /^[a-z]/.test(clean) ? clean : `app-${clean}`.replace(/-$/, '')
}

export function placeTauri(ctx: Ctx): void {
  if (ctx.args.tauri !== true) return
  const app = resolveAppDir(ctx.root)
  if ('error' in app) return void ctx.problems.push(app.error)
  const rel = join(app.rel, 'src-tauri')
  if (!VITE_CONFIGS.some((file) => existsSync(resolve(app.dir, file)))) {
    return void ctx.problems.push(
      `--tauri writes src-tauri/ beside the app's vite.config, and ${app.rel || '.'} has none`,
    )
  }
  if (!ownsTauri(ctx)) return say(`${rel}: already there, kept as it is`)
  const manager = packageManager(ctx.root)
  const port = `${manager === 'npm' ? '-- ' : ''}--port 5173 --strictPort`
  const chosen = NATIVE.filter((name) => ctx.args.native?.includes(name))
  const values: Readonly<Record<string, string>> = {
    ...nativeValues(chosen),
    __NAME__: slug(appName(app.dir)),
    __DEV__: `${manager} run dev ${port}`,
    __BUILD__: `${manager} run build`,
  }
  // Staged and renamed into place, so a run that stops halfway leaves no src-tauri/ behind and the
  // next one writes it whole. The scripts go first: a second run keeps the ones it finds.
  const dir = resolve(app.dir, 'src-tauri')
  const staging = `${dir}.partial`
  rmSync(staging, { recursive: true, force: true })
  const files = [...FILES, ...chosen.map((name) => [`${name}.rs.tpl`, `src/${name}.rs`] as const)]
  for (const [template, path] of files) {
    const source = resolve(ctx.pkgRoot, TEMPLATES, template)
    const target = resolve(staging, path)
    mkdirSync(resolve(target, '..'), { recursive: true })
    if (template.endsWith('.tpl')) {
      const text = Object.entries(values).reduce(
        (out, [key, value]) => out.replaceAll(key, value),
        readFileSync(source, 'utf8'),
      )
      writeFileSync(target, text)
    } else {
      copyFileSync(source, target)
    }
  }
  for (const [name, command] of Object.entries(SCRIPTS)) {
    addScript(ctx, join(app.rel, 'package.json'), name, command)
  }
  // Before the rename, like the scripts: a run that stops here is redone whole.
  const spec = resolve(app.dir, SPEC)
  if (!existsSync(spec)) {
    mkdirSync(resolve(spec, '..'), { recursive: true })
    copyFileSync(resolve(ctx.pkgRoot, TEMPLATES, 'e2e-tauri.spec.ts.tpl'), spec)
    say(`wrote ${join(app.rel, SPEC)}: the desktop checks, run with the Playwright tests`)
  }
  renameSync(staging, dir)
  say(`${rel}: the Tauri 3 desktop shell (wry; CEF with the :cef scripts)`)
}
