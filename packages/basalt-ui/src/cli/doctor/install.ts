/**
 * Checks 1-3: the install itself. The manifest and what it declares against what the code imports,
 * the installed version against the declared one, and the peers the profile needs.
 */
import { existsSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'

import { readBudget } from '../budget'
import { findBasaltInstall } from '../project'
import { ASTRO_PARTS } from '../../astro/parts'
import { defaultBaseRef, rootFindings } from '../../lint/weakened'
import type { Manifest, Profile } from '../manifest'
import { installAllCommand } from '../package-manager'
import { BUILD_PEERS, peerAddLine, RUNTIME_PEERS, satisfiesRange } from '../peers'
import { BUN_REPLACES, bunLints, bunVersion } from '../../lint/bin'
import { peerHome, unplacedPeers } from '../resolver'
import { importedPackageNames } from '../source-text'
import { tauriPinWarnings } from './tauri-pins'
import {
  compareVersions,
  fail,
  filesUnder,
  majorOf,
  need,
  owningRoot,
  pass,
  PROFILE_RANK,
  readJson,
  readText,
  rootFloor,
  rootsOf,
  verdictOf,
} from './types'
import type { Check, Ctx } from './types'

/** The oldest `version` a manifest may record: below it the shape is not the v3 one. */
export const VERSION_FLOOR = '2.29.0'

/**
 * The lowest profile each subpath needs (primitives-distribution L4): `ui/*` parts, `shell` app;
 * `static`, `astro` and `search` site, and `charts`, `cards`, `table`, `page` and `diff` site too, since a site draws
 * them in islands. A `tokens` root imports none of them.
 */
export const SUBPATH_PROFILE: readonly (readonly [RegExp, Profile])[] = [
  [/^basalt-ui\/shell(?:\/|$)/, 'app'],
  [/^basalt-ui\/(?:static|astro|search)(?:\/|$)/, 'site'],
  [/^basalt-ui\/(?:charts|cards|table|page|diff)(?:\/|$)/, 'site'],
  [/^basalt-ui\/ui(?:\/|$)/, 'parts'],
]

/**
 * A `site` draws a `ui` or `forms` part in an island: each one `ASTRO_PARTS` measures (`basaltAstro()` checks
 * against it too), and `ui/table`, which it measures as `static-table` of the `table` family.
 */
const SITE_PRIMITIVES = new Set(
  ASTRO_PARTS.filter((p) => p.family === 'ui' || p.family === 'forms').map((p) => p.id),
).add('table')

/** The lowest profile `spec` needs in a root declared `profile`. */
export function profileFor(spec: string, profile: Profile): Profile | null {
  const ui = /^basalt-ui\/ui\/([a-z0-9-]+)$/.exec(spec)
  if (profile === 'site' && ui !== null && SITE_PRIMITIVES.has(ui[1] ?? '')) return 'site'
  return SUBPATH_PROFILE.find(([pattern]) => pattern.test(spec))?.[1] ?? null
}

const IMPORT_SPECIFIER =
  /(?:from\s*|import\s*\(?\s*|@import\s+(?:url\(\s*)?)['"](basalt-ui\/[^'"]+)['"]/g

const check1 = (name: string): Check => ({
  id: 1,
  name,
  run: (ctx) => {
    if (ctx.manifest === null) return fail(ctx.manifestError ?? '.basalt/manifest.json is missing')
    const manifest = ctx.manifest
    const findings: string[] = []

    if (manifest.version === '' || !/^\d+\.\d+\.\d+/.test(manifest.version)) {
      findings.push('`version` is not a semver: run `basalt-ui sync`')
    } else if (compareVersions(manifest.version, VERSION_FLOOR) < 0) {
      findings.push(`version ${manifest.version} is below the gate floor ${VERSION_FLOOR}`)
    }

    const budget = readBudget(ctx.root)
    const declared = rootsOf(manifest).map(([r]) => r)
    for (const [root, profile] of rootsOf(manifest)) {
      const floor = 'budget' in budget ? rootFloor(budget.budget, root, profile, declared) : null
      if (floor !== null && PROFILE_RANK[profile] < PROFILE_RANK[floor]) {
        findings.push(`${root} declares ${profile}, below the profileFloor ${floor}`)
      }
      let needed: Profile = 'tokens'
      let named = ''
      for (const file of filesUnder(ctx.root, root, /\.(?:[cm]?[jt]sx?|css|astro)$/)) {
        if (owningRoot(declared, file) !== root) continue
        const text = readText(ctx.root, file) ?? ''
        for (const [, spec = ''] of text.matchAll(IMPORT_SPECIFIER)) {
          const minimum = profileFor(spec, profile)
          if (minimum !== null && PROFILE_RANK[minimum] > PROFILE_RANK[needed]) {
            needed = minimum
            named = `${spec} in ${file}`
          }
        }
      }
      if (PROFILE_RANK[profile] < PROFILE_RANK[needed]) {
        findings.push(`${root} declares ${profile} but imports ${named}, which needs ${needed}`)
      }
    }
    findings.push(
      ...rootFindings({
        dir: ctx.root,
        roots: rootsOf(manifest).map(([r]) => r),
        baseRef: ctx.options.baseRef === undefined ? defaultBaseRef(ctx.root) : ctx.options.baseRef,
      }),
    )
    return verdictOf(findings, `profile ${manifest.profile}, version ${manifest.version}`)
  },
})

const check2 = (name: string): Check => ({
  id: 2,
  name,
  run: (ctx) => {
    const manifest = need(ctx)
    const install = findBasaltInstall(ctx.root)
    if (install.dir === null) {
      return fail(`basalt-ui does not resolve from here: run \`${installAllCommand(ctx.root)}\``)
    }
    if (install.version === null) return fail(`${install.dir}/package.json has no version`)
    return install.version === manifest.version
      ? pass(`installed ${install.version} at ${install.dir}`)
      : fail(
          `installed ${install.version}, manifest records ${manifest.version}: ` +
            `run \`${installAllCommand(ctx.root)}\`, then \`basalt-ui sync\``,
        )
  },
})

/** The app's own React; the rest is `../peers` (what `init` installs), so the two name one set. */
const REACT_PEERS = ['react', 'react-dom'] as const
const DEP_FIELDS = ['dependencies', 'devDependencies', 'peerDependencies'] as const

type Declared = { dir: string; deps: Record<string, string> }

/** The `package.json` at the install root, at the peers' home and at every declared root's package. */
function declaredDeps(root: string, roots: readonly string[], home: string): Declared[] {
  const dirs = new Set<string>([root, home])
  for (const rel of roots) {
    for (let dir = resolve(root, rel); dir.startsWith(root) && dir !== root; dir = dirname(dir)) {
      if (existsSync(resolve(dir, 'package.json'))) {
        dirs.add(dir)
        break
      }
    }
  }
  return [...dirs].map((dir) => {
    const pkg = readJson(dir, 'package.json') ?? {}
    const deps: Record<string, string> = {}
    for (const field of DEP_FIELDS) {
      const block = pkg[field]
      if (typeof block !== 'object' || block === null) continue
      for (const [name, range] of Object.entries(block)) {
        if (typeof range === 'string') deps[name] = range
      }
    }
    return { dir, deps }
  })
}

/** The installed version of `name`, resolving upward from `dir` the way node does. */
function installedVersion(dir: string, name: string): string | null {
  for (let at = dir; ; at = dirname(at)) {
    const version = readJson(resolve(at, 'node_modules', name), 'package.json')?.['version']
    if (typeof version === 'string') return version
    if (dirname(at) === at) return null
  }
}

/** `@ai-sdk/react` 4 pairs with `ai` 7 (docs/v3/DIRECTION.md); the react major is the `ai` major minus 3. */
const AI_REACT_OFFSET = 3

/** ai-major-parity: one `ai` major across packages (unless a reason is written), react paired to it. */
function aiParity(packages: readonly Declared[]): string[] {
  const findings: string[] = []
  const majors = new Map<number, string>()
  for (const { dir, deps } of packages) {
    const ai = [majorOf(deps['ai']), majorOf(installedVersion(dir, 'ai') ?? undefined)]
    const react = [
      majorOf(deps['@ai-sdk/react']),
      majorOf(installedVersion(dir, '@ai-sdk/react') ?? undefined),
    ]
    for (const major of ai) if (major !== null) majors.set(major, dir)
    for (const [i, major] of react.entries()) {
      const paired = ai[i] ?? ai[0] ?? ai[1]
      if (
        major !== null &&
        paired !== null &&
        paired !== undefined &&
        major !== paired - AI_REACT_OFFSET
      ) {
        findings.push(
          `ai-major-parity: @ai-sdk/react ${major} does not pair with ai ${paired} in ${dir} ` +
            `(expected @ai-sdk/react ${paired - AI_REACT_OFFSET})`,
        )
        break
      }
    }
  }
  // The root package.json is first: the reason is recorded there and nowhere else.
  const root = packages[0]
  const written = (
    root === undefined ? undefined : readJson(root.dir, 'package.json')?.['basalt']
  ) as { aiMajorSkewReason?: unknown } | undefined
  const reason = written?.aiMajorSkewReason
  if (majors.size > 1 && !(typeof reason === 'string' && reason.trim() !== '')) {
    findings.push(
      `ai-major-parity: \`ai\` is on majors ${[...majors.keys()].toSorted().join(' and ')} across packages; ` +
        'align them or record `basalt.aiMajorSkewReason` in the root package.json',
    )
  }
  return findings
}

/** Shipped dependencies that are no engine: a second copy of one costs bytes and breaks nothing. */
const STATELESS_HELPERS = new Set([
  'class-variance-authority',
  'clsx',
  'eventsource-parser',
  'yaml',
])

const ENGINE_SOURCES = /\.(?:[cm]?[jt]sx?|astro|mdx|css)$/

/** Every package the install's own source names in an import, a `require` or a CSS `@import`. */
function importedPackages(root: string): Set<string> {
  const found = new Set<string>()
  for (const file of filesUnder(root, '.', ENGINE_SOURCES)) {
    for (const name of importedPackageNames(readText(root, file) ?? '')) found.add(name)
  }
  return found
}

/**
 * The engines the app also declares. basalt-ui ships them as `dependencies`, so a line nothing
 * imports can go: advice, never a failure. One the app imports (a chart mark, an ejected primitive)
 * stays, held to basalt-ui's range, since a version outside it installs a second copy.
 */
function engineLines(
  ctx: Ctx,
  packages: readonly Declared[],
  add: (engine: string, range: string, dir: string) => string,
): { findings: string[]; removable: string[] } {
  const engines = (readJson(ctx.pkgRoot, 'package.json')?.['dependencies'] ?? {}) as Record<
    string,
    string
  >
  const declared = Object.entries(engines).filter(
    ([name]) => !STATELESS_HELPERS.has(name) && packages.some((p) => name in p.deps),
  )
  const findings: string[] = []
  const removable: string[] = []
  if (declared.length === 0) return { findings, removable }
  const imported = importedPackages(ctx.root)
  for (const [name, range] of declared) {
    if (!imported.has(name)) {
      removable.push(name)
      continue
    }
    const owner = packages.find((p) => name in p.deps)
    const installed = owner === undefined ? null : installedVersion(owner.dir, name)
    if (owner !== undefined && installed !== null && !satisfiesRange(installed, range)) {
      findings.push(
        `${name} ${installed} is installed but basalt-ui ships ${range}, so there are two copies: run ${add(name, range, owner.dir)}`,
      )
    }
  }
  return { findings, removable }
}

const neededBy = (
  profiles: readonly Exclude<Profile, 'tokens'>[],
  peer: string,
  fallback: Profile,
): Profile =>
  profiles.find((p) => RUNTIME_PEERS[p].includes(peer) || BUILD_PEERS[p].includes(peer)) ?? fallback

/** A site's gate runs `astro check`, which needs the compiler API TypeScript 7 lacks. */
function siteTypescript(ctx: Ctx, manifest: Manifest): string[] {
  const sites = rootsOf(manifest).filter(([, profile]) => profile === 'site')
  return sites.flatMap(([root]) => {
    const version = installedVersion(resolve(ctx.root, root), 'typescript')
    return version !== null && (majorOf(version) ?? 0) > 6
      ? [
          `typescript ${version} resolves for the site root ${root}, and \`astro check\` needs 5 or 6: ` +
            `declare typescript 6 in that site's package.json`,
        ]
      : []
  })
}

const check3 = (name: string): Check => ({
  id: 3,
  name,
  run: (ctx) => {
    const manifest = need(ctx)
    const roots = rootsOf(manifest).map(([r]) => r)
    const home = peerHome(ctx.root, roots)
    const packages = declaredDeps(ctx.root, roots, home)
    const findings: string[] = []
    // A mixed install needs the peers of every profile it declares.
    const profiles = [
      ...new Set([manifest.profile, ...rootsOf(manifest).map(([, p]) => p)]),
    ].filter((p) => p !== 'tokens')
    // The line names the package it runs in: a declared peer's own, a missing one's `init` home.
    const add = (peer: string, range: string | undefined, declaredIn?: string): string => {
      const dir = declaredIn ?? home
      const line = peerAddLine(
        dir,
        [[peer, range]],
        profiles.some((p) => BUILD_PEERS[p].includes(peer)),
      )
      const unplaced = declaredIn === undefined ? unplacedPeers(ctx.root, home) : null
      if (unplaced !== null) return `in the app package: ${line.replace(' -w ', ' ')} (${unplaced})`
      const at = relative(ctx.root, dir)
      return at === '' ? line : `in ${at}: ${line}`
    }

    if (profiles.length > 0) {
      const ranges = readJson(ctx.pkgRoot, 'package.json')?.['peerDependencies'] as
        | Record<string, string>
        | undefined
      const required = [
        ...new Set([
          ...REACT_PEERS,
          ...profiles.flatMap((p) => [...RUNTIME_PEERS[p], ...BUILD_PEERS[p]]),
        ]),
      ]
      // The profile's peers must be declared; any other peer the app declares (an optional one
      // such as the table library) is held to its range the same way.
      const version = ctx.options.bunVersion === undefined ? bunVersion() : ctx.options.bunVersion
      // A leftover oxlint under `bun lint` runs nothing basalt-ui reads, so its pin is not held.
      const replaced = bunLints(version) ? BUN_REPLACES : []
      const declaredExtras = Object.keys(ranges ?? {}).filter(
        (peer) =>
          !required.includes(peer) &&
          !replaced.includes(peer) &&
          packages.some((p) => peer in p.deps),
      )
      for (const peer of [...required, ...declaredExtras]) {
        const declared = packages.find((p) => peer in p.deps)
        const range = ranges?.[peer]
        if (declared === undefined) {
          findings.push(
            `${peer} is not declared (needed by profile ${neededBy(profiles, peer, manifest.profile)}): run ${add(peer, range)}`,
          )
          continue
        }
        const installed = installedVersion(declared.dir, peer)
        if (installed === null) {
          // An optional peer the app declares is held to its range only once it is installed.
          if (required.includes(peer)) {
            findings.push(
              `${peer} is declared but not installed: run ${installAllCommand(ctx.root)}`,
            )
          }
        } else if (range !== undefined && !satisfiesRange(installed, range)) {
          findings.push(
            `${peer} ${installed} is installed but basalt-ui declares ${range}: run ${add(peer, range, declared.dir)}`,
          )
        }
      }
    }

    // `.oxlintrc.basalt.json` sits at the install root and extends `basalt-config` by its package path,
    // which `bun lint` follows as written: the root declares it itself, whatever the app declares.
    const declaresBase = (dir: string): boolean =>
      packages.some((p) => p.dir === dir && 'basalt-config' in p.deps)
    if (profiles.length > 0 && home !== ctx.root && !declaresBase(ctx.root)) {
      const ranges = readJson(ctx.pkgRoot, 'package.json')?.['peerDependencies'] as
        | Record<string, string>
        | undefined
      findings.push(
        `basalt-config is not declared in the root package.json, which holds the lint preset that extends it: run ${add('basalt-config', ranges?.['basalt-config'], ctx.root)}`,
      )
    }
    const engines = engineLines(ctx, packages, add)
    findings.push(...siteTypescript(ctx, manifest), ...engines.findings, ...aiParity(packages))
    const warnings = tauriPinWarnings(ctx.root, ctx.pkgRoot, packages)
    const outcome = {
      ...verdictOf(findings, `peers for profile ${manifest.profile} resolve; ai majors agree`),
      ...(warnings.length === 0 ? {} : { warnings }),
    }
    return engines.removable.length === 0
      ? outcome
      : {
          ...outcome,
          detail: `${outcome.detail}. Advice: basalt-ui ships ${engines.removable.join(', ')} and nothing here imports ${engines.removable.length === 1 ? 'it' : 'them'}, so the package.json ${engines.removable.length === 1 ? 'line' : 'lines'} can go`,
        }
  },
})

export const installChecks: Check[] = [
  check1('manifest'),
  check2('install-parity'),
  check3('peers'),
]
