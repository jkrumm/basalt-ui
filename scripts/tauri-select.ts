#!/usr/bin/env bun
/**
 * Whether a branch has to run the Tauri scaffold check (packages/basalt-ui/scripts/tauri-scaffold-check.sh, `make
 * check-tauri`): it takes minutes and a logged-in Mac, so it runs only when what `init --profile app --tauri` writes,
 * or what the written app is checked with, changed.
 *
 * `bun scripts/tauri-select.ts [--base <ref>]` prints one line, `run: <reason>` or `skip: <reason>`. A diff that
 * cannot be read runs the check.
 */
import { spawnSync } from 'node:child_process'

const PACKAGE = 'packages/basalt-ui/'

/**
 * Test files are not read by the check: the package build leaves them out (tsconfig.build.json, the package's `files`), and
 * init copies no test file into the scaffold.
 */
const TEST_FILE = /\.test\.tsx?$/

/** Site-only templates: `init --profile app --tauri` never writes them. */
const SITE_TEMPLATE = /^agent\/templates\/(site-[^/]+\.astro\.tpl|AGENTS-block\.site\.md\.tpl)$/

const INPUTS: readonly RegExp[] = [
  /^agent\/templates\//,
  /^src\/cli\/init\//,
  /^src\/shell\/menu-template\.ts$/,
  /^src\/shell\/chrome\.tsx$/,
  /^src\/testing\//,
  /^scripts\/tauri-scaffold-check\.sh$/,
]

export interface TauriVerdict {
  run: boolean
  reason: string
}

/** `changed` holds repo-relative paths; null means they could not be read. */
export function selectTauri(changed: readonly string[] | null): TauriVerdict {
  if (!changed) return { run: true, reason: 'the diff against the base could not be read' }
  const hit = changed.find(
    (file) =>
      file.startsWith(PACKAGE) &&
      !TEST_FILE.test(file) &&
      !SITE_TEMPLATE.test(file.slice(PACKAGE.length)) &&
      INPUTS.some((re) => re.test(file.slice(PACKAGE.length))),
  )
  return hit
    ? { run: true, reason: `${hit} changed` }
    : { run: false, reason: 'nothing the scaffold check reads changed' }
}

function git(args: string[]): string | null {
  const r = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 26 })
  return r.status === 0 ? r.stdout : null
}

/** The paths changed since the merge base with `base`, working tree and untracked files included. */
function changedSince(base: string): string[] | null {
  const root = git(['rev-parse', '--show-toplevel'])?.trim()
  const mergeBase = git(['merge-base', base, 'HEAD'])?.trim()
  if (!root || !mergeBase) return null
  // --no-renames: the old path of a move is a change too
  const tracked = git(['-C', root, 'diff', '--name-only', '--no-renames', mergeBase])
  const untracked = git(['-C', root, 'ls-files', '--others', '--exclude-standard'])
  if (tracked === null || untracked === null) return null
  return (tracked + untracked).split('\n').filter(Boolean)
}

if (import.meta.main) {
  const flag = process.argv.indexOf('--base')
  const base = flag > -1 ? (process.argv[flag + 1] ?? 'origin/master') : 'origin/master'
  const { run, reason } = selectTauri(changedSince(base))
  console.log(`${run ? 'run' : 'skip'}: ${reason}`)
}
