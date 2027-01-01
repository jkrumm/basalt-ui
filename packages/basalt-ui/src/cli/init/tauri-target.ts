/** What `--tauri` installs, and whether `src-tauri/` is `init`'s to write. Apart from tauri.ts, so steps.ts imports no cycle. */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

import { resolveAppDir } from '../project'

/** The exact CLI pin. npm `latest` is Tauri 2, so the version is always named. */
export const TAURI_CLI = { name: '@tauri-apps/cli', version: '3.0.0-alpha.7' } as const

/** The frontend's `invoke`, pinned like the CLI to the release the crates come from. */
export const TAURI_API = { name: '@tauri-apps/api', version: '3.0.0-alpha.4' } as const

/**
 * The release script's `basalt-mac-release` starts at this range, above the app profile's peer range, so a
 * declared 1.x is raised to it. A declaration the peer rule keeps is caught by the script, which names this range.
 */
export const RELEASE_TOOL = { name: 'basalt-config', range: '^2.3.0' } as const

/** The macOS commands `--native` can add, in the order `lib.rs` lists their modules. */
export const NATIVE = ['keychain', 'quicklook', 'share'] as const
export type Native = (typeof NATIVE)[number]

/** What `cargo metadata --no-deps` gave in a workspace root: its stdout, its failure's text, or no cargo on the PATH. */
export type CargoRun =
  | { status: 'ok'; stdout: string }
  | { status: 'failed'; text: string }
  | { status: 'missing' }

/** Runs `cargo metadata` in the directory holding a workspace's Cargo.toml; a test fakes it. */
export type CargoPort = (dir: string) => CargoRun

/** True while the app has no `src-tauri/`. One that exists, whatever it holds, is the app's own. */
export function ownsTauri(ctx: { root: string; args: { tauri?: boolean } }): boolean {
  if (ctx.args.tauri !== true) return false
  const app = resolveAppDir(ctx.root)
  return !('error' in app) && !existsSync(resolve(app.dir, 'src-tauri'))
}
