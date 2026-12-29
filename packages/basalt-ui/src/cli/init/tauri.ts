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
import { ownsTauri } from './tauri-target'

const TEMPLATES = 'agent/templates/tauri'

/** Template to path below `src-tauri/`. */
const FILES: readonly (readonly [template: string, path: string])[] = [
  ['build.rs.tpl', 'build.rs'],
  ['main.rs.tpl', 'src/main.rs'],
  ['error.rs.tpl', 'src/error.rs'],
  ['keychain.rs.tpl', 'src/keychain.rs'],
  ['quicklook.rs.tpl', 'src/quicklook.rs'],
  ['share.rs.tpl', 'src/share.rs'],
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
  const values: Readonly<Record<string, string>> = {
    __NAME__: slug(appName(app.dir)),
    __DEV__: `${manager} run dev ${port}`,
    __BUILD__: `${manager} run build`,
  }
  // Staged and renamed into place, so a run that stops halfway leaves no src-tauri/ behind and the
  // next one writes it whole. The scripts go first: a second run keeps the ones it finds.
  const dir = resolve(app.dir, 'src-tauri')
  const staging = `${dir}.partial`
  rmSync(staging, { recursive: true, force: true })
  for (const [template, path] of FILES) {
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
