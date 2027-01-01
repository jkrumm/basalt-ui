/**
 * `init --profile app --tauri`: a Tauri 3 desktop shell in `src-tauri/` beside the app's Vite config, joined as a member of a Cargo workspace above it,
 * wry by default and CEF behind the `cef` feature. Written once: an existing `src-tauri/` is the app's own, and nothing in it is touched.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'

import { packageManager } from '../package-manager'
import { findRepoRoot, resolveAppDir } from '../project'
import { VITE_CONFIGS } from '../router-wiring'
import { readIfExists } from '../source-text'
import { addScript, appName, say, writeText } from './steps'
import type { Ctx } from './steps'
import { NATIVE, ownsTauri } from './tauri-target'
import type { Native } from './tauri-target'

const TEMPLATES = 'agent/templates/tauri'

/** Template to path below `src-tauri/`. */
const FILES: readonly (readonly [template: string, path: string])[] = [
  ['build.rs.tpl', 'build.rs'],
  ['permissions-default.toml.tpl', 'permissions/default.toml'],
  ['main.rs.tpl', 'src/main.rs'],
  ['lib.rs.tpl', 'src/lib.rs'],
  ['error.rs.tpl', 'src/error.rs'],
  ['log.rs.tpl', 'src/log.rs'],
  ['window.rs.tpl', 'src/window.rs'],
  ['tauri.release.conf.json.tpl', 'tauri.release.conf.json'],
  ['tauri.cef.conf.json.tpl', 'tauri.cef.conf.json'],
  ['tauri.dev.conf.json.tpl', 'tauri.dev.conf.json'],
  ['dev.sh.tpl', 'dev.sh'],
  ['entitlements.plist.tpl', 'entitlements.plist'],
  ['release-entitlements.plist.tpl', 'release-entitlements.plist'],
  ['mac-release.sh.tpl', 'mac-release.sh'],
  ['mac-release.json.tpl', 'mac-release.json'],
  ['capability.json.tpl', 'capabilities/default.json'],
  ['gitignore.tpl', '.gitignore'],
  ['README.md.tpl', 'README.md'],
  ['icon.png', 'icons/icon.png'],
  ['memory-visits.sh', 'memory-visits.sh'],
  ['scroll-frames.sh', 'scroll-frames.sh'],
  ['tauri.conf.json.tpl', 'tauri.conf.json'],
  ['Cargo.toml.tpl', 'Cargo.toml'],
]

/** The files of basalt-config's Rust standard, for a crate that is its own workspace; a workspace above the app holds its own. */
const ROOT_FILES: readonly (readonly [template: string, path: string])[] = [
  ['clippy.toml.tpl', 'clippy.toml'],
  ['deny.toml.tpl', 'deny.toml'],
  ['rust-toolchain.toml.tpl', 'rust-toolchain.toml'],
  ['cargo-config.toml.tpl', '.cargo/config.toml'],
]

/** The basalt-config release the templates' Rust files are copied from. */
export const RUST_STANDARD = 'basalt-config@2.6.1'

type Row = readonly [command: string, args: string, resolves: string]

/** What one `--native` name adds beside its `src/<name>.rs`: handlers, macOS crates, a README row. */
const MODULES: Readonly<
  Record<Native, { commands: string[]; crates: string[]; row: Row; takesPaths: boolean }>
> = {
  keychain: {
    commands: ['keychain_set', 'keychain_get', 'keychain_delete'],
    crates: ['security-framework = "=3.7.0"'],
    row: [
      '`keychain_set`, `keychain_get`, `keychain_delete`',
      '`account`, `secret` for set',
      'the secret or `null` for get',
    ],
    takesPaths: false,
  },
  quicklook: {
    commands: ['quicklook_thumbnail'],
    crates: [
      'block2 = "=0.6.2"',
      'objc2 = "=0.6.5"',
      'objc2-app-kit = "=0.3.2"',
      'objc2-foundation = "=0.3.2"',
      'objc2-quick-look-thumbnailing = "=0.3.2"',
    ],
    row: ['`quicklook_thumbnail`', '`path`, `size`, `scale?`', 'PNG bytes'],
    takesPaths: true,
  },
  share: {
    commands: ['share'],
    crates: ['objc2 = "=0.6.5"', 'objc2-app-kit = "=0.3.2"', 'objc2-foundation = "=0.3.2"'],
    row: ['`share`', '`paths`', 'nothing, once the share sheet opens'],
    takesPaths: true,
  },
}

const MACOS = '#[cfg(target_os = "macos")]'

/** A Markdown table as the formatter lays it out, each column as wide as its longest cell. */
function tableLines(head: Row, rows: readonly Row[]): string[] {
  const widths = head.map((title, at) =>
    Math.max(title.length, ...rows.map((row) => row[at]?.length ?? 0)),
  )
  const line = (cells: readonly string[]): string =>
    `| ${cells.map((cell, at) => cell.padEnd(widths[at] ?? 0)).join(' | ')} |`
  return [line(head), line(widths.map((width) => '-'.repeat(width))), ...rows.map(line)]
}

/** The template values that depend on the chosen commands. A key that ends its line takes the line along. */
function nativeValues(chosen: readonly Native[]): Record<string, string> {
  const modules = chosen.map((name) => MODULES[name])
  const collect = chosen.flatMap((name) =>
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
    "For the app's own UI to call through `commands` in `src/lib/bindings.ts`, inside `call` from `src/lib/native.ts`;",
    'every one rejects with `{ code, message }`, also when it panics (`src/error.rs`). macOS only, except single',
    'instance (a second launch focuses the first) and the log.',
    '',
    ...tableLines(
      ['Command', 'Arguments', 'Resolves'],
      modules.map((module) => module.row),
    ),
  ]
  const none = [
    'The new desktop shell starts with no native command of its own. To add one, write it with `#[tauri::command]`,',
    'return the error type from `src/error.rs`, and list it in `commands()` in `src/lib.rs`. Single instance',
    '(a second launch focuses the first), the window and the log work without any command.',
  ]
  return {
    __COMMAND_NAMES__: names,
    __ALLOW__: allow,
    // A group of its own, after a blank line: rustfmt sorts the module lines within a group.
    '__MODS__\n': chosen
      .map((name, at) => `${at === 0 ? '\n' : ''}${MACOS}\nmod ${name};\n`)
      .join(''),
    __COLLECT__: collect.length === 0 ? '' : `\n${collect.join('')}        `,
    '__MACOS_DEPS__\n':
      crates.length === 0
        ? ''
        : `[target.'cfg(target_os = "macos")'.dependencies]\n${crates.join('\n')}\n\n`,
    '__COMMANDS__\n': `${(chosen.length === 0 ? none : table).join('\n')}\n${warning}`,
  }
}

/** How a file tauri-specta wrote starts: such a file is safe to write again. */
const GENERATED = '// This file has been generated by Tauri Specta.'

/**
 * `src/lib/bindings.ts` for the chosen commands, as the crate's own test would write it
 * (`scripts/gen-tauri-bindings.sh`), and `src/lib/native.ts`, the app's own.
 */
function placeBindings(
  ctx: Ctx,
  app: { rel: string; dir: string },
  chosen: readonly Native[],
): void {
  const template = (path: string): string =>
    readFileSync(resolve(ctx.pkgRoot, TEMPLATES, `${path}.tpl`), 'utf8')
  const bindings = 'src/lib/bindings.ts'
  const kept = readIfExists(resolve(app.dir, bindings))
  const text = template(`bindings/${chosen.join('-') || 'none'}.ts`)
  if (kept === null || (kept.startsWith(GENERATED) && kept !== text)) {
    writeText(ctx.root, join(app.rel, bindings), text)
    say(`wrote ${join(app.rel, bindings)}`)
  } else if (kept !== text) {
    ctx.todo.push(
      `${join(app.rel, bindings)} is not the shell's: move it away, then run \`UPDATE_BINDINGS=1 cargo test\` in src-tauri/`,
    )
  }
  const native = resolve(app.dir, 'src/lib/native.ts')
  if (existsSync(native)) return
  writeText(ctx.root, join(app.rel, 'src/lib/native.ts'), template('native.ts'))
  say(`wrote ${join(app.rel, 'src/lib/native.ts')}`)
}

/** The desktop checks of the Playwright lane, beside the app's own specs. */
const SPEC = 'e2e/tauri.spec.ts'

/** The screen-state lab beside `e2e/`, each written only if absent: its states, its runner and its ignore rule. */
const LAB: readonly (readonly [template: string, path: string])[] = [
  ['lab-states.ts.tpl', 'states/home.ts'],
  ['lab-run.ts.tpl', 'run.ts'],
  ['lab-gitignore.tpl', '.gitignore'],
]

const CEF = '--features cef --config src-tauri/tauri.cef.conf.json -- --no-default-features'

const SCRIPTS: Readonly<Record<string, string>> = {
  'tauri:dev': 'bash src-tauri/dev.sh',
  'tauri:build': 'tauri build',
  'tauri:dev:cef': `bash src-tauri/dev.sh ${CEF}`,
  'tauri:build:cef': `tauri build ${CEF}`,
  'release:mac': 'bash src-tauri/mac-release.sh',
}

/** `src/commands.ts`, the native menu built from it and `desktop.ts`, which `main.tsx` imports. */
function placeMenu(ctx: Ctx, app: { rel: string; dir: string }): void {
  const source = (name: string): string =>
    readFileSync(resolve(ctx.pkgRoot, TEMPLATES, `${name}.tpl`), 'utf8')
  const seed = (name: string, text: string): void => {
    const target = resolve(app.dir, 'src', name)
    if (existsSync(target)) return
    mkdirSync(resolve(target, '..'), { recursive: true })
    writeFileSync(target, text)
    say(`wrote ${join(app.rel, 'src', name)}`)
  }
  const commands = resolve(app.dir, 'src/commands.ts')
  const kept = existsSync(commands)
  if (kept && !/export const COMMANDS\b/.test(readFileSync(commands, 'utf8'))) {
    return void ctx.todo.push(
      `for the native menu, export COMMANDS (defineCommands) from ${join(app.rel, 'src/commands.ts')}, then run init again with no src-tauri/`,
    )
  }
  seed('commands.ts', source('commands.ts'))
  seed('native-menu.ts', source('native-menu.ts'))
  // The app's own commands are not guessed at: its menu starts with the system menus alone.
  seed(
    'desktop.ts',
    source('desktop.ts').replace('__MENUS__', kept ? '{}' : "{ View: ['app.reload'] }"),
  )

  const main = resolve(app.dir, 'src/main.tsx')
  const text = existsSync(main) ? readFileSync(main, 'utf8') : ''
  // Named apart from `import`: `fix-esm-extensions` reads a quoted relative import in dist as ours.
  const specifier = './desktop'
  const line = `import '${specifier}'`
  if (text.includes(line)) return
  const css = /^import ['"]\.\/index\.css['"];?$/m.exec(text)
  if (css === null) {
    return void ctx.todo.push(
      `add \`${line}\` to ${join(app.rel, 'src/main.tsx')}: it installs the native menu`,
    )
  }
  const at = css.index + css[0].length
  writeFileSync(main, `${text.slice(0, at)}\n${line}${text.slice(at)}`)
}

const ROUTE = 'src/routes/_app.tsx'
// Named apart from `import`, as in `placeMenu`.
const NATIVE_MODULE = '../lib/native'
const SHELL_TAG = /<AppShell\b(?=[^\n]*\bnav=\{NAV\})/

/** Under Tauri on macOS the window has an overlay title bar, which the shell's header draws. */
function placeChrome(ctx: Ctx, app: { rel: string; dir: string }): void {
  const path = resolve(app.dir, ROUTE)
  const text = readIfExists(path) ?? ''
  if (/\bchrome=/.test(text)) return
  const native = readIfExists(resolve(app.dir, 'src/lib/native.ts')) ?? ''
  const route = /^export const Route\b/m.exec(text)
  const shell = /\bexport const isNative\b/.test(native)
  if (!shell || !SHELL_TAG.test(text) || route === null) {
    return void ctx.todo.push(
      `give AppShell chrome='native-overlay' in Tauri on macOS, else 'web' (${join(app.rel, ROUTE)}): the window's title bar is the header`,
    )
  }
  const chrome = `/** In Tauri on macOS the header is the window's title bar. */
const CHROME =
  isNative() && navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints === 0
    ? 'native-overlay'
    : 'web'

`
  // After the package imports, where the formatter keeps a relative one.
  const next = [
    text.slice(0, route.index).trimEnd(),
    `\nimport { isNative } from '${NATIVE_MODULE}'\n\n`,
    chrome,
    text.slice(route.index),
  ].join('')
  writeFileSync(path, next.replace(SHELL_TAG, '<AppShell chrome={CHROME}'))
  say(`${join(app.rel, ROUTE)}: the header is the title bar in Tauri on macOS`)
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

/** A table of a TOML text: `[name]` up to the next table header, with its offsets in the text. */
type Table = { start: number; end: number; body: string }

function table(text: string, name: string): Table | null {
  const head = new RegExp('^\\[' + name.replaceAll('.', '\\.') + '\\][ \\t]*$', 'm').exec(text)
  if (head === null) return null
  const start = head.index + head[0].length
  const next = /^[ \t]*\[/m.exec(text.slice(start))
  const end = next === null ? text.length : start + next.index
  return { start, end, body: text.slice(start, end) }
}

/** Whether a Cargo `members` entry, a path or a glob (`*` within a segment, `**` across them), names `path`. */
function covers(entry: string, path: string): boolean {
  const pattern = entry
    .replace(/^\.\//, '')
    .replace(/\/+$/, '')
    .replace(/[.+^$(){}|[\]\\?]/g, '\\$&')
    .replaceAll('**', '\u0000')
    .replaceAll('*', '[^/]*')
    .replaceAll('\u0000', '.*')
  return new RegExp('^' + pattern + '$').test(path)
}

type Membership = { status: 'covered' } | { status: 'add'; manifest: string } | { status: 'todo' }

const MEMBER_LIST = /^\s*(?:(?:"[^"]*"|'[^']*')\s*,\s*)*(?:"[^"]*"|'[^']*')?\s*$/
const MEMBERS = /^members\s*=\s*\[([^\]]*)\]/m

/** Where the crate's path stands in the workspace's `members`: covered, added to the text, or a line for the to-do list. */
function membership(manifest: string, path: string): Membership {
  const span = table(manifest, 'workspace')
  const found = span === null ? null : MEMBERS.exec(span.body)
  if (span === null || found === null || !MEMBER_LIST.test(found[1] ?? ''))
    return { status: 'todo' }
  const entries = [...(found[1] ?? '').matchAll(/"([^"]*)"|'([^']*)'/g)].map(
    (m) => m[1] ?? m[2] ?? '',
  )
  if (entries.some((entry) => covers(entry, path))) return { status: 'covered' }
  const quoted = [...entries, path].map((entry) => '"' + entry + '"')
  const block = found[0].includes('\n')
    ? 'members = [\n' + quoted.map((entry) => '    ' + entry + ',\n').join('') + ']'
    : 'members = [' + quoted.join(', ') + ']'
  const at = span.start + found.index
  return {
    status: 'add',
    manifest: manifest.slice(0, at) + block + manifest.slice(at + found[0].length),
  }
}

type Workspace = { dir: string; manifest: string }

/**
 * The nearest Cargo workspace from the app's directory up to the repo root, the app's own directory
 * included. Without git there is none to find, unless the caller names where to stop.
 */
export function workspaceAbove(appDir: string, stop?: string): Workspace | null {
  const repo = findRepoRoot(appDir)
  const top = existsSync(join(repo, '.git')) ? repo : stop
  if (top === undefined) return null
  for (let at = appDir; ; at = dirname(at)) {
    const manifest = readIfExists(join(at, 'Cargo.toml'))
    if (manifest !== null && table(manifest, 'workspace') !== null) return { dir: at, manifest }
    if (at === top) return null
  }
}

type Join = {
  workspace: Workspace
  /** The crate's directory from the workspace root, POSIX-separated. */
  path: string
  /** The workspace declares `[workspace.lints]`, so the crate inherits it. */
  lints: boolean
  membership: Membership
}

/** True when a `[workspace.lints…]` section sets unsafe_code to forbid, which no `#[expect]` can lift: as a table, in an inline `rust` table or as a dotted key. */
function forbidsUnsafe(manifest: string): boolean {
  let inLints = false
  for (const raw of manifest.split('\n')) {
    const line = (raw.split('#')[0] ?? '').trim()
    const header = /^\[([^\]]*)\]$/.exec(line)
    if (header) {
      inLints = /^workspace\.lints(\.|$)/.test(header[1] ?? '')
      continue
    }
    if (inLints && /unsafe_code/.test(line) && /\bforbid\b/.test(line)) return true
  }
  return false
}

/** The join the crate takes in a Cargo workspace above it, null when there is none, or the problem that stops the run before a write. */
function planJoin(appDir: string, chosen: readonly Native[]): Join | { problem: string } | null {
  const workspace = workspaceAbove(appDir)
  if (workspace === null) return null
  const unsafe = chosen.filter((name) => name === 'share' || name === 'quicklook')
  if (forbidsUnsafe(workspace.manifest) && unsafe.length > 0) {
    return {
      problem:
        'the Cargo workspace at ' +
        workspace.dir +
        ' forbids unsafe_code in its [workspace.lints], and --native ' +
        unsafe.join(' and ') +
        ' is written with unsafe blocks: drop it from --native, or lift unsafe_code in that workspace',
    }
  }
  const path = relative(workspace.dir, join(appDir, 'src-tauri')).split(sep).join('/')
  return {
    workspace,
    path,
    lints: /^\[workspace\.lints(?:\.[^\]]*)?\]/m.test(workspace.manifest),
    membership: membership(workspace.manifest, path),
  }
}

const INHERIT = '[lints]\nworkspace = true\n\n'

/**
 * The crate's own table block for the template: standalone its own `[workspace]` with the shared lints and the
 * dev profile, as a member the inherited lints. `lints` is the text of the standard's lint tables.
 */
function workspaceBlock(plan: Join | null, lints: string): string {
  if (plan === null) {
    return [
      '# Its own workspace, so a Cargo workspace above the app never adopts it.\n[workspace]\n',
      '# The native modules need unsafe blocks.\n[workspace.metadata.basalt]\nunsafe-crates = ["__NAME__"]\n',
      lints,
      INHERIT + '[profile.dev]\ndebug = "line-tables-only"\n\n',
    ].join('\n')
  }
  if (!plan.lints) return ''
  return '# The Cargo workspace above the app owns the lock, the target and the lints.\n' + INHERIT
}

/** The `cargo metadata` manifest paths, or null when the output is not that JSON. */
function listedManifests(stdout: string): string[] | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(stdout)
  } catch {
    return null
  }
  if (typeof parsed !== 'object' || parsed === null || !('packages' in parsed)) return null
  if (!Array.isArray(parsed.packages)) return null
  return parsed.packages.flatMap((pkg: unknown) =>
    typeof pkg === 'object' &&
    pkg !== null &&
    'manifest_path' in pkg &&
    typeof pkg.manifest_path === 'string'
      ? [pkg.manifest_path]
      : [],
  )
}

/** After the crate is written: its members line, then cargo's own list of the workspace members. */
function joinWorkspace(ctx: Ctx, appDir: string, plan: Join): void {
  const crateManifest = join(appDir, 'src-tauri', 'Cargo.toml')
  if (!existsSync(crateManifest)) {
    ctx.problems.push(
      relative(ctx.root, crateManifest) +
        ' is missing, so the crate cannot join the Cargo workspace at ' +
        plan.workspace.dir,
    )
    return
  }
  if (table(readFileSync(crateManifest, 'utf8'), 'workspace') !== null) {
    ctx.todo.push(
      relative(ctx.root, crateManifest) +
        ' declares its own [workspace]: remove that table to join the Cargo workspace at ' +
        plan.workspace.dir,
    )
    return
  }
  const manifest = resolve(plan.workspace.dir, 'Cargo.toml')
  const shown = relative(ctx.root, manifest)
  const { membership: members } = plan
  if (members.status === 'add') {
    writeText(ctx.root, shown, members.manifest)
    say(shown + ': added ' + plan.path + ' to members')
  }
  if (members.status === 'todo') ctx.todo.push('add "' + plan.path + '" to members in ' + shown)
  if (ctx.run === undefined) {
    ctx.todo.push(
      'run cargo metadata --no-deps in ' +
        plan.workspace.dir +
        ' to check the crate is a member (--no-install)',
    )
    return
  }
  const run = ctx.cargo(plan.workspace.dir)
  if (run.status === 'missing') {
    ctx.todo.push(
      'cargo is not on the PATH: install Rust, then run cargo metadata --no-deps in ' +
        plan.workspace.dir +
        ' to check the crate is a member',
    )
    return
  }
  if (run.status === 'failed') {
    ctx.problems.push('cargo metadata failed in ' + plan.workspace.dir + ': ' + run.text)
    return
  }
  const listed = listedManifests(run.stdout)
  if (listed === null) {
    ctx.problems.push('cargo metadata in ' + plan.workspace.dir + ' printed no JSON to read')
    return
  }
  const crate = realpathSync(crateManifest)
  if (listed.some((path) => existsSync(path) && realpathSync(path) === crate)) return
  // A members line that could not be edited is already a to-do: the crate stays unlisted until it is added.
  if (members.status !== 'todo') {
    ctx.problems.push(
      plan.path +
        ' is not a member of the Cargo workspace at ' +
        plan.workspace.dir +
        ': cargo metadata does not list it',
    )
  }
}

/** The refusal before any write: a Cargo workspace above the app that forbids unsafe_code, for --native share or quicklook. Null when the run goes on. */
export function tauriRefusal(ctx: Ctx): string | null {
  if (!ownsTauri(ctx)) return null
  const app = resolveAppDir(ctx.root)
  if ('error' in app) return null
  const plan = planJoin(
    app.dir,
    NATIVE.filter((name) => ctx.args.native?.includes(name)),
  )
  return plan !== null && 'problem' in plan ? plan.problem : null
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
  const manager = packageManager(ctx.root)
  // Bun runs lab/run.ts as it is; any other app gets tsx from npx, which every package manager's project has.
  const run = manager === 'bun' ? 'bun' : 'npx --yes tsx'
  // npm passes a script its flags only after `--`.
  const dev = `${manager} run dev${manager === 'npm' ? ' --' : ''}`
  const chosen = NATIVE.filter((native) => ctx.args.native?.includes(native))
  const plan = planJoin(app.dir, chosen)
  if (!ownsTauri(ctx)) {
    say(`${rel}: already there, kept as it is`)
    if (plan !== null && 'problem' in plan) return void ctx.todo.push(plan.problem)
    if (plan !== null) joinWorkspace(ctx, app.dir, plan)
    return
  }
  if (plan !== null && 'problem' in plan) return void ctx.problems.push(plan.problem)
  const name = slug(appName(app.dir))
  const values: Readonly<Record<string, string>> = {
    ...nativeValues(chosen),
    '__WORKSPACE__\n': workspaceBlock(
      plan,
      readFileSync(resolve(ctx.pkgRoot, TEMPLATES, 'lints.toml.tpl'), 'utf8'),
    ),
    __NAME__: name,
    __LIB__: `${name.replaceAll('-', '_')}_lib`,
    __DEV__: `${dev} --port 5173 --strictPort`,
    __RUN_DEV__: dev,
    __BUILD__: `${manager} run build`,
    __RUN__: run,
    __RELEASE__: `${manager} run release:mac`,
    // From src-tauri/: a member's binaries land in the workspace's target/.
    __APP__: `${plan === null ? '' : `${relative(resolve(app.dir, 'src-tauri'), plan.workspace.dir).split(sep).join('/')}/`}target/release/bundle/macos/${name}.app`,
  }
  // Each template with its values filled in: the src-tauri/ files and the lab's, one substitution.
  const fill = (template: string): string =>
    Object.entries(values).reduce(
      (out, [key, value]) => out.replaceAll(key, value),
      readFileSync(resolve(ctx.pkgRoot, TEMPLATES, template), 'utf8'),
    )
  // Staged and renamed into place, so a run that stops halfway leaves no src-tauri/ behind and the
  // next one writes it whole. The scripts go first: a second run keeps the ones it finds.
  const dir = resolve(app.dir, 'src-tauri')
  const staging = `${dir}.partial`
  rmSync(staging, { recursive: true, force: true })
  const files = [
    ...FILES,
    ...(plan === null ? ROOT_FILES : []),
    ...chosen.map((name) => [`${name}.rs.tpl`, `src/${name}.rs`] as const),
  ]
  for (const [template, path] of files) {
    const target = resolve(staging, path)
    mkdirSync(resolve(target, '..'), { recursive: true })
    if (template.endsWith('.tpl')) writeFileSync(target, fill(template))
    else copyFileSync(resolve(ctx.pkgRoot, TEMPLATES, template), target)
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
  // The lab, each file only if absent, so an edit the app keeps is kept. Its Makefile is the app's when it has
  // one: then init names the two targets to add to it.
  for (const [template, path] of LAB) {
    const target = resolve(app.dir, 'lab', path)
    if (existsSync(target)) continue
    mkdirSync(resolve(target, '..'), { recursive: true })
    writeFileSync(target, fill(template))
  }
  const make = resolve(app.dir, 'Makefile')
  if (existsSync(make)) {
    ctx.todo.push(
      `add the targets \`state\` (${run} lab/run.ts state $(S)) and \`ui-states\` (${run} lab/run.ts all) to ${join(app.rel, 'Makefile')}`,
    )
  } else writeFileSync(make, fill('lab.mk.tpl'))
  placeMenu(ctx, app)
  placeBindings(ctx, app, chosen)
  placeChrome(ctx, app)
  renameSync(staging, dir)
  say(`${rel}: the Tauri 3 desktop shell (wry; CEF with the :cef scripts)`)
  if (plan !== null) {
    ctx.todo.push(
      `run \`bunx --package ${RUST_STANDARD} basalt-rust write\` at the root (${plan.workspace.dir}): the shared lints, clippy.toml, deny.toml, rust-toolchain.toml and .cargo/config.toml. Add "${name}" to [workspace.metadata.basalt] unsafe-crates, allow-git = ["https://github.com/tauri-apps/plugins-workspace"] to deny.toml and [profile.dev] debug = "line-tables-only"`,
    )
    joinWorkspace(ctx, app.dir, plan)
  }
}
