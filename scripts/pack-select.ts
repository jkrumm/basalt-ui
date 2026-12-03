#!/usr/bin/env bun
/**
 * Whether `make check-fast` runs the pack test for this branch (`make check-pack-fast`).
 *
 * The pack test (packages/basalt-ui/scripts/pack-test.sh) builds, packs and scratch-installs the tarball: several minutes in a
 * test slot, on every check of every lead. CI's `gate` job runs it on every pull request head and `make merge-guard` demands
 * that run green, so a lead's own run proves the same head a second time unless the diff can change what the tarball
 * holds or how it installs. This script answers that; it runs the test for:
 *
 *   - a changed build, pack or install input: the package manifest, the lockfile, the tsup and tsconfig files, the
 *     shipped agent layer, blocks, configs, migrations and bin, the CLI and the linter the scratch installs run, and the scripts
 *     pack-test.sh calls;
 *   - a shipped file added, deleted or renamed outside `src/`, or a `src/` file deleted or renamed (the tarball lists what it
 *     must hold, and a barrel that moves leaves a subpath export without its file);
 *   - an added import in `src/` of a package the manifest does not declare (an install in a scratch app cannot resolve it),
 *     of a package one entry owns (the layering gate pins which entries may load it), or, in the UI-free folders
 *     (`tokens`, `charts`) and the root barrel, any import that leaves the file's own folder.
 *
 * A change to a component, a hook, a stylesheet, a test or a document runs nothing. The price is stated in the CI plan: a tarball
 * that breaks for a reason this script cannot see fails the `gate` job of the pull request, not the lead's check.
 * Fail-open: a base it cannot resolve runs the test. Every decision prints its reason on stderr.
 *
 * Usage: `bun scripts/pack-select.ts [--base <ref>]` prints `yes` or `no` on stdout. The changed set is the merge base with
 * `<ref>` (default `origin/master`) through the working tree, untracked files included.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { posix } from 'node:path'

const PKG = 'packages/basalt-ui/'
const SRC = PKG + 'src/'

/** What a file's change alters in the tarball or in the installs pack-test.sh runs, whatever its content. */
const INPUTS: readonly RegExp[] = [
  /^(package\.json|bun\.lock|bunfig\.toml)$/,
  /^scripts\/check-legacy-names\.ts$/,
  new RegExp(`^${PKG}(package\\.json|tsup\\.config\\.ts|tsconfig[^/]*\\.json)$`),
  new RegExp(`^${PKG}(agent|blocks|configs|bin|migrations)/`),
  new RegExp(
    `^${PKG}scripts/(pack-|copy-assets|rewrite-ui-specifiers|fix-esm-extensions|gen-chart-css|gen-llms|llms-signatures|check-dist-layering|check-tarball-parity|export-surface|consumer-surface|surface-|css-noop-register)`,
  ),
  // the scratch installs run the built CLI and the linter's preset
  new RegExp(`^${SRC}(cli|lint)/`),
  new RegExp(`^${SRC}surfaces\\.ts$`),
]

/** Packages one published entry owns (scripts/check-dist-layering.mjs): no other entry may import them. */
const OWNED: ReadonlySet<string> = new Set([
  'react-day-picker',
  'react-resizable-panels',
  '@atlaskit/pragmatic-drag-and-drop',
  '@headless-tree/core',
  '@tanstack/react-form',
  '@tanstack/react-hotkeys',
])

const TEST_FILE = /\.(test|spec|cases|type-test|type-guard)\.[cm]?[jt]sx?$|\.oxlint\.mjs$/
const SPECIFIER =
  /(?<![\w$.'"])(?:from|import)\b\s*\(?\s*['"]([^'"]+)['"]|@import\s+(?:url\()?['"]([^'"]+)['"]/g
const BUILTINS = new Set(builtinModules)

export type Status = 'A' | 'M' | 'D' | 'R'

const VERB: Record<Status, string> = { A: 'added', M: 'changed', D: 'deleted', R: 'renamed' }

export interface Change {
  status: Status
  /** repo-relative path (the new one of a rename) */
  path: string
  /** the lines the branch added to the file; every line of a new file, none of a deleted one */
  added: readonly string[]
}

export interface PackInput {
  changes: readonly Change[]
  /** the package names package.json declares as dependencies or peers */
  declared: ReadonlySet<string>
}

export interface PackSelection {
  run: boolean
  reasons: string[]
}

/** `@scope/name` or `name` of a bare specifier. */
function packageName(spec: string): string {
  const parts = spec.split('/')
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? spec)
}

/** The specifiers an added line names. */
function specifiers(line: string): string[] {
  return [...line.matchAll(SPECIFIER)].map((m) => m[1] ?? m[2] ?? '').filter(Boolean)
}

/** The shipped files outside `src/` that no INPUTS entry names: a file added or deleted there changes what the tarball holds. */
const SHIPPED_ROOT = new RegExp(
  `^${PKG}(docs/|llms\\.txt$|AGENTS\\.md$|README\\.md$|CHANGELOG\\.md$|MIGRATING\\.md$)`,
)

/** Why an added import in a `src/` file reaches the tarball's installs, or null. */
function importReason(path: string, spec: string, declared: ReadonlySet<string>): string | null {
  const inner = path.slice(SRC.length)
  if (spec.startsWith('.')) {
    const folder = inner.includes('/') ? (inner.split('/')[0] ?? '') : ''
    const target = posix.normalize(posix.join(posix.dirname(inner), spec))
    if (folder === 'tokens' || folder === 'charts') {
      return target === folder || target.startsWith(folder + '/')
        ? null
        : `${path} imports ${spec} out of its own folder`
    }
    // the root barrel must not re-export the UI-free entries
    return folder === '' && /^(tokens|charts)(\/|$)/.test(target)
      ? `${path} imports ${spec}, a UI-free entry`
      : null
  }
  if (spec.startsWith('node:') || BUILTINS.has(spec)) return null
  const name = packageName(spec)
  if (name === 'basalt-ui') return null
  if (OWNED.has(name)) return `${path} imports ${name}, which one entry owns`
  if (!declared.has(name)) return `${path} imports ${name}, which package.json does not declare`
  return null
}

export function selectPack({ changes, declared }: PackInput): PackSelection {
  const reasons: string[] = []
  for (const { status, path, added } of changes) {
    if (TEST_FILE.test(path)) continue
    if (INPUTS.some((re) => re.test(path))) {
      reasons.push(`${path} is a build, pack or install input`)
      continue
    }
    if (!path.startsWith(PKG)) continue
    if (!path.startsWith(SRC)) {
      if (status !== 'M' && SHIPPED_ROOT.test(path)) reasons.push(`${path} was ${VERB[status]}`)
      continue
    }
    if (status === 'D' || status === 'R') {
      reasons.push(`${path} was ${VERB[status]}`)
      continue
    }
    if (!/\.(?:[cm]?[jt]sx?|css)$/.test(path)) continue
    const found = added
      .flatMap((line) => specifiers(line))
      .map((spec) => importReason(path, spec, declared))
      .find((reason) => reason !== null)
    if (found) reasons.push(found)
  }
  return { run: reasons.length > 0, reasons }
}

// ── CLI ───────────────────────────────────────────────────────────────────────────────────────────

function git(args: string[]): string | null {
  const r = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  return r.status === 0 ? r.stdout : null
}

const STATUS = /^([AMDR])\d*\t(?:[^\t]+\t)?([^\t]+)$/

/** The branch's changes since the merge base with `base`, working tree and untracked files included; null when git cannot say. */
export function changesSince(base: string): Change[] | null {
  const mergeBase = git(['merge-base', base, 'HEAD'])?.trim()
  if (!mergeBase) return null
  const names = git(['diff', '--name-status', '-M', mergeBase])
  const patch = git(['diff', '-U0', '--no-color', '-M', mergeBase])
  const untracked = git(['ls-files', '--others', '--exclude-standard'])
  if (names === null || patch === null || untracked === null) return null
  const added = new Map<string, string[]>()
  let file = ''
  for (const line of patch.split('\n')) {
    const head = /^\+\+\+ b\/(.+)$/.exec(line)
    if (head) {
      file = head[1] ?? ''
      added.set(file, [])
    } else if (line.startsWith('+') && !line.startsWith('+++')) added.get(file)?.push(line.slice(1))
  }
  const changes: Change[] = []
  for (const line of names.split('\n')) {
    const m = STATUS.exec(line)
    if (m)
      changes.push({ status: m[1] as Status, path: m[2] ?? '', added: added.get(m[2] ?? '') ?? [] })
  }
  for (const path of untracked.split('\n')) {
    if (!path) continue
    let text = ''
    try {
      text = readFileSync(path, 'utf8')
    } catch {
      // a directory or an unreadable file: counted as added, with no lines to read
    }
    changes.push({ status: 'A', path, added: text.split('\n') })
  }
  return changes
}

function declaredPackages(): Set<string> {
  const manifest = JSON.parse(readFileSync(PKG + 'package.json', 'utf8')) as {
    dependencies?: Record<string, string>
    peerDependencies?: Record<string, string>
  }
  return new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}),
  ])
}

if (import.meta.main) {
  const flag = process.argv.indexOf('--base')
  const base = flag > -1 ? (process.argv[flag + 1] ?? 'origin/master') : 'origin/master'
  const root = git(['rev-parse', '--show-toplevel'])?.trim()
  if (root) process.chdir(root)
  const changes = root ? changesSince(base) : null
  if (!changes) {
    console.error('pack-select: no merge base with ' + base + ': the pack test runs')
    console.log('yes')
  } else {
    const { run, reasons } = selectPack({ changes, declared: declaredPackages() })
    console.error(
      run
        ? reasons.map((reason) => 'pack-select: ' + reason).join('\n')
        : 'pack-select: nothing the tarball holds or installs changed: the pack test is left to CI (job gate)',
    )
    console.log(run ? 'yes' : 'no')
  }
}
