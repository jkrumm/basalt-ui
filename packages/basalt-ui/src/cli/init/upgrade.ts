/**
 * `init` over a 2.x install: retire what 2.x placed and nobody edited, so the steps after it write the
 * 3.x files into an empty place. It removes a file only on an exact match (`../legacy-2x`) and rewrites
 * nothing the app owns, but for the one 2.x hook entry in `.claude/settings.json`. Whatever stays is
 * `doctor` check 13's to name, with its step in the playbook. Safe to run twice, and safe with
 * `.basalt/` deleted by hand.
 */
import { existsSync, readdirSync, rmdirSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

import { AGENT_FILE_2X, isSeededOxlintrc, isShipped2x } from '../legacy-2x'
import type { LegacyLedger } from '../legacy-2x'
import { LEGACY_2X_FILES } from '../legacy-2x-files'
import { dropGuardHook, SETTINGS_PATH } from '../lint/settings'
import { readIfExists } from '../source-text'
import { say, writeText } from './steps'
import type { Ctx } from './steps'

/** Removes `rel`, then each directory under `.claude/skills/` it leaves empty. */
function remove(root: string, rel: string): void {
  rmSync(resolve(root, rel))
  for (let dir = dirname(rel); dir.startsWith('.claude/skills/'); dir = dirname(dir)) {
    const abs = resolve(root, dir)
    if (!existsSync(abs) || readdirSync(abs).length > 0) return
    rmdirSync(abs)
  }
}

/**
 * `ledger` is the 2.x manifest's, null when there is none. `managed` is the 3.x manifest's ledger:
 * a path 3.x already wrote is never 2.x's, even where the bytes did not change between the two.
 */
export function retireLegacy(
  ctx: Ctx,
  ledger: LegacyLedger | null,
  managed: Readonly<Record<string, string>>,
): void {
  const candidates = new Set([
    ...Object.keys(LEGACY_2X_FILES),
    ...Object.keys(ledger ?? {}).filter((path) => AGENT_FILE_2X.test(path)),
    // The seed: only the ledger knows its bytes, and `init` seeds the 3.x one where it is gone.
    'DESIGN.md',
  ])
  const retired: string[] = []
  const kept: string[] = []
  for (const path of [...candidates].toSorted()) {
    if (managed[path] !== undefined) continue
    const text = readIfExists(resolve(ctx.root, path))
    if (text === null) continue
    if (isShipped2x(path, text, ledger)) retired.push(path)
    else if (ledger?.[path] !== undefined) kept.push(path)
  }
  const lintrc = readIfExists(resolve(ctx.root, '.oxlintrc.json'))
  if (lintrc !== null && isSeededOxlintrc(lintrc)) retired.push('.oxlintrc.json')

  for (const path of retired) {
    remove(ctx.root, path)
    say(`retired ${path}: as 2.x placed it`)
  }
  for (const path of kept) say(`kept ${path}: edited since 2.x placed it`)

  const settings = readIfExists(resolve(ctx.root, SETTINGS_PATH))
  const dropped = settings === null ? null : dropGuardHook(settings)
  if (dropped !== null && writeText(ctx.root, SETTINGS_PATH, dropped)) {
    say(`${SETTINGS_PATH}: dropped the 2.x guard-hook entry`)
  }
}
