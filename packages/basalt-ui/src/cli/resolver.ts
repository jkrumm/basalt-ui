/**
 * Which basalt installs a repo holds and which of them a command may treat as its own. The 2.x-era
 * root install stays root-owned (`basalt.app`, or a declared root of its manifest); a second install
 * is legal only when its package declares `"basalt": { "sibling": true }` (temporary, for the
 * sibling-app cutover; docs/v3/concepts/migration-release.md 6.1). Any other second install is
 * refused. A leaf over `./project`'s workspace walk, shared by `sync`, `init` and `doctor`.
 */
import { existsSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'

import { filesUnder, readText } from './doctor/types'
import {
  collectWorkspacePackages,
  findRepoRoot,
  hasViteEntry,
  readBasaltConfig,
  resolveAppDir,
} from './project'
import type { Manifest } from './manifest'
import { hasDependency } from './source-text'

/** True when `dir` declares itself a sibling install below a repo root of its own. */
export const isSiblingApp = (dir: string): boolean =>
  readBasaltConfig(dir).sibling === true && findRepoRoot(dir) !== dir

/**
 * The package the peers belong in: a sibling install is its own package; else the workspace package
 * that holds the first declared root (the nearest `package.json` between it and the install root),
 * else the app `resolveAppDir` names, else the install root. A dependency declared at a workspace
 * root is invisible to an app under an isolated linker, so it never lands there for a workspace app.
 */
export function peerHome(root: string, roots: readonly string[]): string {
  if (isSiblingApp(root)) return root
  const [first = '.'] = roots
  for (let at = resolve(root, first); ; at = dirname(at)) {
    if (at === root || relative(root, at).split(sep)[0] === '..') break
    if (existsSync(join(at, 'package.json'))) return at
  }
  const app = resolveAppDir(root)
  return 'error' in app ? root : app.dir
}

/** Why the app of the workspace at `root` cannot be told, so no peer line may name the root; else null. */
export function unplacedPeers(root: string, home: string): string | null {
  if (home !== root) return null
  const app = resolveAppDir(root)
  return 'error' in app && collectWorkspacePackages(root).hasWorkspacesField ? app.error : null
}

/** True when `rel` (below the install root) is, holds or sits inside a declared root. */
export const coveredByRoots = (manifest: Pick<Manifest, 'roots'>, rel: string): boolean =>
  Object.keys(manifest.roots).some((raw) => {
    const root = raw.replace(/^(?:\.\/)+/, '').replace(/\/+$/, '')
    return root === '.' || rel === root || rel.startsWith(`${root}/`) || root.startsWith(`${rel}/`)
  })

const posixRel = (root: string, dir: string): string => relative(root, dir).replaceAll('\\', '/')

/** What a package may import and still be no more than a reader of the one install's tokens. */
const TOKEN_SPECIFIERS = new Set(
  ['tokens', 'tokens.css', 'fonts.css', 'theme-script'].map((sub) => `basalt-ui/${sub}`),
)
const BASALT_SPECIFIER =
  /(?:from\s*|import\s*\(?\s*|@import\s+(?:url\(\s*)?)['"](basalt-ui(?:\/[^'"]+)?)['"]/g

/** True when no source of the package at `dir` imports basalt-ui beyond its tokens. */
const takesTokensOnly = (dir: string): boolean =>
  filesUnder(dir, '.', /\.(?:[cm]?[jt]sx?|css|astro|mdx)$/).every((file) =>
    [...(readText(dir, file) ?? '').matchAll(BASALT_SPECIFIER)].every(([, spec = '']) =>
      TOKEN_SPECIFIERS.has(spec),
    ),
  )

/**
 * The refusal for an undeclared second install in the workspace under `root`, or null. Candidates
 * are workspace packages that depend on basalt-ui and have a Vite entry; a declared sibling is not
 * one. The root-owned install holds what the manifest's roots cover, `basalt.app` and every package that
 * takes only the tokens. A candidate outside it is the undeclared one.
 */
export function undeclaredInstall(root: string, manifest: Pick<Manifest, 'roots'>): string | null {
  const owned = collectWorkspacePackages(root).packages.filter(
    (pkg) =>
      pkg.dir !== root &&
      hasDependency(pkg.dir, 'basalt-ui') &&
      hasViteEntry(pkg.dir) &&
      readBasaltConfig(pkg.dir).sibling !== true,
  )
  if (owned.length < 2) return null
  const named = readBasaltConfig(root).app
  const isOwner = (dir: string): boolean =>
    coveredByRoots(manifest, posixRel(root, dir)) ||
    (named !== undefined && dir === resolve(root, named)) ||
    takesTokensOnly(dir)
  if (owned.filter((pkg) => isOwner(pkg.dir)).length === owned.length) return null
  const names = owned.map((pkg) => posixRel(root, pkg.dir)).join(', ')
  return (
    `${owned.length} workspace packages depend on basalt-ui and have a Vite entry (${names}) — ` +
    'cannot tell which is the app. Set `basalt.app` (e.g. `"basalt": { "app": "apps/web" }`) in the ' +
    'root package.json. Another app is then either a root of this install (`basalt-ui init --profile <profile> ' +
    '--root <its source>`) or an install of its own (`"basalt": { "sibling": true }` in its package.json).'
  )
}
