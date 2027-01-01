/**
 * The steps `init` runs, in order (docs/v3/concepts/skills-agent-layer.md section 4.1). Each takes
 * the one `Ctx`, does its part and returns; a step that cannot finish says so through `ctx.problems`
 * and the run goes on, so one failed install does not leave the files unplaced. A step is safe to
 * run twice: it writes only what differs. `sync` places the hook shim and its settings entries.
 */
import { SOURCES_PATH } from '../../vite/sources'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'

import { BUDGET_PATH, readBudget, seedBudget, writeBudget } from '../budget'
import { cleanRoot, filesUnder, floorAround, PROFILE_RANK, rootFloor } from '../doctor/types'
import { detectHarnesses, placedDirs, placementFor } from '../harness'
import type { Harness } from '../harness'
import { DESIGN_FILE, readManifest, tokenArgv, writeManifest } from '../manifest'
import type { Manifest, Profile } from '../manifest'
import {
  OXLINT_PRESET_FILE,
  presetFilesFor,
  readShippedPreset,
  STYLELINT_PRESET_FILE,
} from '../presets'
import { lintSettingsUnits } from '../lint-settings'
import { addCommand, packageManager, shellLine } from '../package-manager'
import { bunLints } from '../../lint/bin'
import { OXFMT_OTHER_CONFIGS } from '../merge/formatter'
import { aboveRange, BUILD_PEERS, peerAddLine, RUNTIME_PEERS, satisfiesRange } from '../peers'
import { invokerFiles, LINT_INVOCATION } from '../doctor/wiring'
import { parseJsonc, readIfExists } from '../source-text'
import { collectWorkspacePackages, findRepoRoot, readBasaltConfig, resolveAppDir } from '../project'
import { ROUTER_PLUGIN_OPTIONS } from '../route-tree'
import { VITE_CONFIGS } from '../router-wiring'
import { ownsTauri, RELEASE_TOOL, TAURI_API, TAURI_CLI } from './tauri-target'
import type { CargoPort, Native } from './tauri-target'
import { isSiblingApp, peerHome, unplacedPeers } from '../resolver'
import { sync } from '../sync'
import { claimPrefix } from '../sync/sibling'
import { tokensCss } from '../tokens-css'
import { DEFAULT_VIEWPORTS, LAST_SHOT } from '../shot/types'
import {
  ASTRO_CONFIGS,
  hasBasaltAstro,
  hasSiteUrl,
  renderAstroConfig,
  SITE_INDEX,
  SITE_INDEX_TEMPLATE,
  SITE_LAYOUT,
  SITE_LAYOUT_TEMPLATE,
} from './site'
import { isStock, normalise, removeStockAsset } from './stock'
import {
  COMPILED_GLOB,
  LOCALE_DEV,
  LOCALE_GATE,
  LOCALE_RUNTIME,
  keptCatalogs,
  translatedInstall,
} from './locales'

export type Runner = (argv: string[], dir: string) => boolean

export type Args = {
  profile: Profile
  /** Declared roots, relative to the install root; `.` is the root itself. */
  roots: string[]
  tokensOut: string
  tokensJsonOut: string | undefined
  extra: string | undefined
  /** The identity flags (`--accent`, `--neutral`, `--vibrancy`, `--selector`) as `tokens:css` argv. */
  identity: string[]
  noInstall: boolean
  /** `--start`: the app is a TanStack Start host (`init --profile app --start`). */
  start: boolean
  /** `--tauri`: a desktop shell in `src-tauri/` beside the app (app only). */
  tauri?: boolean
  /** `--native`: the macOS commands the shell starts with; absent is none. */
  native?: Native[]
  /** `--harness`: the agent harnesses to place for; absent keeps the manifest's, else detects. */
  harnesses?: Harness[]
  /** `--locales`: the languages the app ships; absent keeps the manifest's. */
  locales?: string[]
  /** `--agents`: the file the block lives in; absent keeps the manifest's, else `AGENTS.md`. */
  agents?: string
  /** `--design`: where the design record lives; absent keeps the manifest's, else `DESIGN.md`. */
  design?: string
  /** `--catalogs`: where the app's catalogues live; absent keeps the manifest's. */
  catalogs?: string[]
}

export type Ctx = {
  /** The install root: the git or workspace root. */
  root: string
  args: Args
  /** Runs `cargo metadata` in a Cargo workspace `--tauri` joins. */
  cargo: CargoPort
  pkgRoot: string
  /** Absent under `--no-install`: the command is printed, not run. */
  run: Runner | undefined
  problems: string[]
  /** Lines the user has to apply by hand, printed together at the end. */
  todo: string[]
  /** The roots the manifest recorded before this run: `seedBudgetFile` tells an added root by them. */
  previousRoots: Record<string, Profile>
  /** Bun 1.5 or newer: `bun lint` and `bun fmt` run, so neither oxlint nor oxfmt is installed. */
  bunLint: boolean
  /** Set by `placeRouterSeeds`: the app is file-routed, so the Vite config gets the router plugin. */
  routerPlugin?: boolean
  /** Set by `placeRouterSeeds`: the catalogue wiring (`./locales`) was placed, so the Vite config, the gate and the ignores follow it. */
  localeScaffold?: boolean
}

export const say = (line: string): void => console.log(line)

const readText = (root: string, rel: string): string | null => readIfExists(resolve(root, rel))

/** An `app` that ships more than one language: this run's `--locales`, else the manifest's. */
export function translatedApp(ctx: Ctx): boolean {
  if (ctx.args.profile !== 'app') return false
  const read = readManifest(ctx.root)
  return translatedInstall(
    ctx.args.locales,
    read === null || 'error' in read ? null : read.manifest,
  )
}

/** The app's own catalogues (`./locales` `keptCatalogs`), from the manifest `declareManifest` wrote. */
export function appCatalogs(ctx: Ctx): readonly string[] | undefined {
  const read = readManifest(ctx.root)
  const app = resolveAppDir(ctx.root)
  return keptCatalogs(
    read === null || 'error' in read ? undefined : read.manifest.catalogs,
    'error' in app ? '' : app.rel,
  )
}

/** A translated app whose catalogue `init` writes: its packages, wiring and ignores follow. */
export const scaffoldsCatalog = (ctx: Ctx): boolean =>
  translatedApp(ctx) && appCatalogs(ctx) === undefined

/** The paths this run wrote, from the install root: the closing formatter pass reads them. */
const written = new Set<string>()

export const forgetWritten = (): void => written.clear()

export const writtenPaths = (): string[] => [...written]

export function writeText(root: string, rel: string, content: string): boolean {
  const abs = resolve(root, rel)
  if (readIfExists(abs) === content) return false
  mkdirSync(dirname(abs), { recursive: true })
  writeFileSync(abs, content)
  written.add(rel)
  return true
}

/**
 * The nearest ancestor holding `.git` (the repo root), else `dir`. A package declaring
 * `basalt.sibling` below the repo root is its own install root: its manifest stays in it.
 */
export function installRoot(dir: string): string {
  if (isSiblingApp(dir)) return dir
  for (let at = dir; ; at = dirname(at)) {
    if (existsSync(join(at, '.git'))) return at
    if (dirname(at) === at) return dir
  }
}

/**
 * Why `init` run from `cwd` must stop before writing, or null. A package below the repo root that
 * is no workspace package of it and declares no `basalt.sibling` has no install of its own, and
 * the install root is the repo root: a first run would write the host repo.
 */
export function belowRootRefusal(cwd: string, root: string): string | null {
  let pkg = resolve(cwd)
  while (pkg !== resolve(root) && !existsSync(join(pkg, 'package.json'))) pkg = dirname(pkg)
  if (pkg === resolve(root) || pkg.length < resolve(root).length) return null
  if (isSiblingApp(pkg)) {
    return `${pkg} declares \`basalt.sibling\`, so its install lives there: run init from ${pkg}. Nothing was written.`
  }
  const member = collectWorkspacePackages(root).packages.some(({ dir }) => resolve(dir) === pkg)
  const rootApp = readBasaltConfig(root).app
  if (member || (rootApp !== undefined && resolve(root, rootApp) === pkg)) return null
  return (
    `${pkg} is a package below the repo root ${root} that is not one of its workspace packages, so init would install at the repo root. ` +
    'To give this package its own install, add `"basalt": { "sibling": true }` to its package.json and run init again; to install at the repo root, run init there. Nothing was written.'
  )
}

/** True when `text` is plain JSON: a file that parses only as JSONC would lose its comments on a rewrite. */
function isStrictJson(text: string): boolean {
  try {
    JSON.parse(text)
    return true
  } catch {
    return false
  }
}

// ── manifest and token outputs ──────────────────────────────────────────────────────────────────

/** The `--extra` sheet `tokens:css` writes beside the identity sheet. */
export const extraCssOut = (args: Args): string =>
  join(dirname(args.tokensOut), 'basalt.tokens.css')

/** The series file a profile with React code gets by default; `tokens` and `site` take one only by `--extra`. */
export function defaultExtra(profile: Profile, roots: readonly string[]): string | undefined {
  if (profile === 'tokens' || profile === 'site') return undefined
  const [first = '.'] = roots
  return join(first === '.' ? 'src' : first, 'basalt.tokens.ts')
}

/** The series file: a starter when it is not there yet, never over an existing one. */
export function seedSeries(ctx: Ctx): void {
  const { extra } = ctx.args
  if (extra === undefined || existsSync(resolve(ctx.root, extra))) return
  const template = readIfExists(resolve(ctx.pkgRoot, 'agent/templates/basalt.tokens.ts.tpl'))
  if (template === null)
    return void ctx.problems.push(`${ctx.pkgRoot} ships no basalt.tokens.ts.tpl`)
  writeText(ctx.root, extra, template)
  say(`wrote ${extra}: the one series file`)
}

/** The `tokens[]` rows this run declares; `--extra` is its own row (`tokens:css --extra` takes no identity flag). */
function tokenRows(args: Args): Manifest['tokens'] {
  const rows: Manifest['tokens'] = [{ out: args.tokensOut, format: 'css', flags: args.identity }]
  if (args.tokensJsonOut !== undefined) {
    const flags = withoutFlag(args.identity, '--selector')
    rows.push({ out: args.tokensJsonOut, format: 'json', flags: [...flags, '--format', 'json'] })
  }
  if (args.extra !== undefined) {
    rows.push({ out: extraCssOut(args), format: 'css', flags: ['--extra', args.extra] })
  }
  return rows
}

function withoutFlag(flags: string[], name: string): string[] {
  const at = flags.indexOf(name)
  return at === -1 ? flags : [...flags.slice(0, at), ...flags.slice(at + 2)]
}

/** Generates every declared output; the first failure stops the run before the manifest is written. */
export function generateTokens(ctx: Ctx): boolean {
  for (const row of tokenRows(ctx.args)) {
    if (tokensCss([...tokenArgv(row), '--out', row.out], ctx.root) !== 0) return false
  }
  return true
}

const higher = (a: Profile, b: Profile): Profile => (PROFILE_RANK[b] > PROFILE_RANK[a] ? b : a)
const lower = (a: Profile, b: Profile): Profile => (PROFILE_RANK[b] < PROFILE_RANK[a] ? b : a)

/**
 * Writes the manifest: the declared profile, roots and token rows over whatever is already there.
 * A 2.x manifest (`legacy`) holds none of the three, so it is replaced.
 */
export function declareManifest(ctx: Ctx, legacy = false): { error: string } | null {
  const read = readManifest(ctx.root)
  if (read !== null && 'error' in read && !legacy) return { error: read.error }
  const { profile, roots, extra } = ctx.args
  const base: Manifest =
    (read === null || 'error' in read ? undefined : read.manifest) ??
    ({
      profile,
      version: '',
      roots: {},
      ejected: {},
      managed: {},
      deepRender: [],
      authoredContent: [],
      viewports: [...DEFAULT_VIEWPORTS],
      tokens: [],
      rest: {},
    } satisfies Manifest)
  const rows = tokenRows(ctx.args)
  // A declared row takes its recorded one's place (and its other keys), so a second run keeps the list.
  const declared = new Map(rows.map((r) => [r.out, r]))
  const recorded = new Set(base.tokens.map((t) => t.out))
  const merged = { ...base.roots, ...Object.fromEntries(roots.map((r) => [r, profile])) }
  const manifest: Manifest = {
    ...base,
    // The default profile is the highest declared one: a second root below it never replaces it.
    profile: Object.values(merged).reduce(higher, profile),
    roots: merged,
    tokens: [
      ...base.tokens.map((t) => {
        const next = declared.get(t.out)
        return next === undefined ? t : { ...t, ...next }
      }),
      ...rows.filter((r) => !recorded.has(r.out)),
    ],
    harnesses:
      ctx.args.harnesses ?? base.harnesses ?? detectHarnesses(ctx.root, findRepoRoot(ctx.root)),
    ...localeKeys(ctx.args.locales, base.partialLocales),
    ...(ctx.args.agents === undefined ? {} : { agents: ctx.args.agents }),
    ...(ctx.args.design === undefined ? {} : { design: ctx.args.design }),
    ...(ctx.args.catalogs === undefined ? {} : { catalogs: ctx.args.catalogs }),
    ...(extra === undefined ? {} : { extra }),
    ...(isSiblingApp(ctx.root) ? { sibling: base.sibling ?? claimPrefix(ctx.root) } : {}),
  }
  writeManifest(ctx.root, manifest)
  return null
}

/** `--locales` into the manifest: a partial language it drops, or makes the source, goes too, else no verb reads the file. */
function localeKeys(
  locales: string[] | undefined,
  partial: readonly string[] = [],
): Pick<Manifest, 'locales' | 'partialLocales'> {
  if (locales === undefined) return {}
  return { locales, partialLocales: partial.filter((l) => locales.indexOf(l) > 0) }
}

// ── peers ───────────────────────────────────────────────────────────────────────────────────────

type PackageJson = {
  name?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
}

export const readPackage = (dir: string): PackageJson | null => {
  const text = readIfExists(resolve(dir, 'package.json'))
  try {
    return text === null ? null : (JSON.parse(text) as PackageJson)
  } catch {
    return null
  }
}

/** The repo's own oxfmt config when it is not `.oxfmtrc.json` (a code or commented file `init` cannot rewrite). */
export function otherOxfmtConfig(root: string): { dir: string; name: string } | null {
  // A sibling app is formatted by the repo root's config when it has none of its own.
  for (const dir of isSiblingApp(root) ? [root, findRepoRoot(root)] : [root]) {
    const name = OXFMT_OTHER_CONFIGS.find((file) => readText(dir, file) !== null)
    if (name !== undefined) return { dir, name }
  }
  return null
}

/** True when the repo formats with Prettier and has no oxfmt config: then `oxfmt` is not its formatter. */
export function formatsWithPrettier(root: string): boolean {
  return (
    readText(root, '.oxfmtrc.json') === null &&
    otherOxfmtConfig(root) === null &&
    (readText(root, '.prettierignore') !== null ||
      readPackage(root)?.devDependencies?.['prettier'] !== undefined)
  )
}

/**
 * Runtime packages the scaffold imports that no basalt peer names, with the range `init` installs them at:
 * the icon provider `main.tpl` and `__root.start.tpl` mount. A version the app already declares is kept.
 */
const SCAFFOLD_DEPS: Readonly<Partial<Record<Profile, Readonly<Record<string, string>>>>> = {
  app: { 'lucide-react': '^1.74.0' },
  // `siteMdxComponents` renders the output of the MDX integration, which no basalt peer names.
  // `init` wires `sitemap()`, which doctor check 12 asks of a site.
  site: { '@astrojs/mdx': '^8.1.6', '@astrojs/sitemap': '^3.7.8' },
}

/** The dev tools a profile's gate runs that no basalt peer names, kept at any version already declared. */
const SCAFFOLD_DEV: Readonly<Partial<Record<Profile, Readonly<Record<string, string>>>>> = {
  // `astro check`, which the site's `check` script runs.
  site: { '@astrojs/check': '^0.9.12' },
}

/**
 * The TypeScript a new `app` gets: the package's own native pin. Only the `app` profile writes a whole
 * app, and never the `site` one, whose `astro check` needs the compiler API TypeScript 7 lacks.
 */
function scaffoldTypescript(own: PackageJson | null): string {
  const pin = /^npm:typescript@(\d+\.\d+\.\d+)$/.exec(
    own?.devDependencies?.['@typescript/native'] ?? '',
  )?.[1]
  if (pin === undefined) throw new Error('basalt-ui/package.json pins @typescript/native nowhere')
  return pin
}

/**
 * The TypeScript a `site` gets: `astro check` needs the compiler API, which TypeScript 7 lacks, so the
 * package's own 6.0 pin (an alias of `@typescript/typescript6`, published as `typescript` too).
 */
function siteTypescript(own: PackageJson | null): string {
  const pin = /^npm:@typescript\/typescript6@(\d+\.\d+\.\d+)$/.exec(
    own?.devDependencies?.['typescript'] ?? '',
  )?.[1]
  if (pin === undefined) throw new Error('basalt-ui/package.json pins typescript 6 nowhere')
  return pin
}

/** What `init` installs: runtime peers into `dependencies`, the lint and build tools into `devDependencies`. */
export type PeerPlan = {
  runtime: Record<string, string>
  dev: Record<string, string>
  /**
   * What an already-declared version must meet for `init` to leave it alone: the peer range, else
   * `^<pin>` for a tool the package only pins in dev. A declared version outside it is installed
   * at the pin; one inside it is never reinstalled down.
   */
  ranges: Record<string, string>
}

/**
 * The installs for a profile, read from the package that ships them: its peer entry (an exact pin
 * or a range), else its dev pin. `oxfmt` joins only when it is the repo's formatter (`init` writes
 * `.oxfmtrc.json` for it). With `bunLint` neither oxlint nor oxfmt is installed: `bun lint` and
 * `bun fmt` run.
 */
export function peerPlan(
  pkgRoot: string,
  profile: Profile,
  oxfmt: boolean,
  translated = false,
  bunLint = bunLints(),
): PeerPlan {
  const own = readPackage(pkgRoot)
  const ranges: Record<string, string> = {}
  const spec = (name: string, presetPin?: string): string => {
    // The peer range wins over the package's own dev pin, so an app already on a newer version in
    // range is never reinstalled down to it; a tool the package only pins in dev uses that pin,
    // and a newer version of the same major is as good as the pin.
    const peer = own?.peerDependencies?.[name]
    const found = presetPin ?? peer ?? own?.devDependencies?.[name]
    if (found === undefined) throw new Error(`${pkgRoot}/package.json pins ${name} nowhere`)
    const devOnly = presetPin === undefined && peer === undefined && /^\d+\.\d+\.\d+$/.test(found)
    ranges[name] = devOnly ? `^${found}` : found
    return found
  }
  const dev: Record<string, string> = {
    stylelint: spec('stylelint'),
    'postcss-html': spec('postcss-html'),
  }
  if (profile !== 'tokens') {
    const pins = readShippedPreset(pkgRoot, profile).settings?.basalt?.pins
    if (!bunLint) dev['oxlint'] = spec('oxlint', pins?.['oxlint'])
    dev['@shadcn/lint'] = spec('@shadcn/lint')
  }
  if (oxfmt && !bunLint) dev['oxfmt'] = spec('oxfmt')
  for (const name of BUILD_PEERS[profile]) dev[name] = spec(name)
  if (profile === 'app') dev['typescript'] = scaffoldTypescript(own)
  if (profile === 'site') dev['typescript'] = siteTypescript(own)
  const scaffoldDev = SCAFFOLD_DEV[profile] ?? {}
  Object.assign(dev, scaffoldDev)
  Object.assign(ranges, scaffoldDev)
  const scaffold = SCAFFOLD_DEPS[profile] ?? {}
  Object.assign(ranges, scaffold)
  if (translated) {
    Object.assign(dev, LOCALE_DEV)
    Object.assign(ranges, LOCALE_DEV, LOCALE_RUNTIME)
  }
  const runtime = {
    ...Object.fromEntries(RUNTIME_PEERS[profile].map((n) => [n, spec(n)])),
    ...scaffold,
    ...(translated ? LOCALE_RUNTIME : {}),
  }
  return { runtime, dev, ranges }
}

/** `add` (`--dev` for tools) with exact resolution, for the package manager the lockfile names (npm without one). */
export const installCommand = (root: string, specs: string[], dev = true): string[] =>
  addCommand(root, specs, dev)

/**
 * True when the repo saves exact versions by default: `bunfig.toml` `exact = true` or `.npmrc` `save-exact=true`, in the package,
 * the install root or any directory between the install root and the repo root (a sibling app below a root that sets it).
 * The package manager itself reads only the directory it runs in, so the install writes ranges there and `pinResolved` fixes them.
 */
export function savesExact(home: string, root: string): boolean {
  const dirs = [home, root]
  const repo = findRepoRoot(root)
  // No `.git` above: the repo root is the install root itself, and no parent directory is read.
  let at = root
  while (at !== repo && at !== dirname(at)) {
    at = dirname(at)
    dirs.push(at)
  }
  return dirs.some(
    (dir) =>
      /^\s*exact\s*=\s*true\b/m.test(readText(dir, 'bunfig.toml') ?? '') ||
      /^\s*save-exact\s*=\s*true\b/m.test(readText(dir, '.npmrc') ?? ''),
  )
}

/**
 * Where the repo saves exact versions, a peer installed at a range (`^4.3.5`) is rewritten to the
 * version the install resolved, read from `node_modules`, so the package keeps its own pins.
 */
function pinResolved(home: string, root: string, names: readonly string[]): void {
  const path = resolve(home, 'package.json')
  let text = readIfExists(path)
  if (text === null) return
  for (const name of names) {
    // The package's own node_modules first, then each directory up to the install root (a hoisted layout).
    let installed: string | null = null
    for (let at = home; installed === null; at = dirname(at)) {
      installed = readIfExists(resolve(at, 'node_modules', name, 'package.json'))
      if (at === root || at === dirname(at)) break
    }
    const version =
      installed === null ? undefined : (JSON.parse(installed) as { version?: string }).version
    if (version === undefined) continue
    const escaped = name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
    const entry = new RegExp(`("${escaped}"\\s*:\\s*")[~^][^"]*(")`, 'g')
    // Only the dependency blocks: an `overrides` or peer entry of the same name keeps its own range.
    text = text.replace(/"(?:dev)?[dD]ependencies"\s*:\s*\{[^}]*\}/g, (block) =>
      block.replace(entry, `$1${version}$2`),
    )
  }
  if (text !== readIfExists(path)) writeFileSync(path, text)
}

/** The lint tools a workspace root must declare, beside basalt-ui, when the app below it lints. */
const ROOT_LINT_TOOLS = ['oxlint', '@shadcn/lint', 'oxfmt', 'basalt-config'] as const

/**
 * A workspace app's lint config sits at the workspace root, and the linter resolves its `jsPlugins` and
 * `extends` from there, so the root must declare basalt-ui, `basalt-config` and the lint tools too. `init` never writes a workspace root's
 * package.json, so it names the add line for the root.
 */
function rootLintTodo(ctx: Ctx, home: string, plan: PeerPlan, own: PackageJson | null): void {
  if (home === ctx.root || plan.dev['@shadcn/lint'] === undefined) return
  const root = readPackage(ctx.root)
  const declared = { ...root?.dependencies, ...root?.devDependencies }
  const appBasalt =
    own?.dependencies?.['basalt-ui'] ??
    own?.devDependencies?.['basalt-ui'] ??
    own?.peerDependencies?.['basalt-ui']
  const tools = ROOT_LINT_TOOLS.filter((name) => plan.dev[name] !== undefined).map(
    (name): [string, string | undefined] => [name, plan.dev[name]],
  )
  const wanted: [string, string | undefined][] = [['basalt-ui', appBasalt], ...tools]
  const missing = wanted.filter(([name]) => declared[name] === undefined)
  if (missing.length === 0) return
  ctx.todo.push(
    `the workspace root loads the lint config, so it needs these devDependencies too: ${peerAddLine(ctx.root, missing, true)}`,
  )
}

export function installPeers(ctx: Ctx): void {
  const translated = scaffoldsCatalog(ctx)
  const plan = peerPlan(
    ctx.pkgRoot,
    ctx.args.profile,
    !formatsWithPrettier(ctx.root),
    translated,
    ctx.bunLint,
  )
  const home = peerHome(ctx.root, ctx.args.roots)
  const own = readPackage(home)
  const base = home
  // A sibling and a package outside any workspace share the repo root's TypeScript; a workspace app is
  // judged on its own package.json, since a dependency declared at the workspace root is invisible to it.
  const shared =
    isSiblingApp(ctx.root) ||
    !collectWorkspacePackages(ctx.root).packages.some((pkg) => pkg.dir === home)
  const root = shared
    ? readPackage(isSiblingApp(ctx.root) ? findRepoRoot(ctx.root) : ctx.root)
    : null
  const rootTs = { ...root?.dependencies, ...root?.devDependencies }['typescript']
  const have: Record<string, string> = {
    ...(rootTs === undefined ? {} : { typescript: rootTs }),
    ...own?.dependencies,
    ...own?.devDependencies,
  }
  // Installed only where no declared version (or range floor) meets the range; a scaffold dependency
  // and TypeScript are the app's own and kept at any declared version (a site's only at 5 or above), and so
  // is a ranged peer whose declaration names no version (a tag). A version above the range is never
  // lowered: it is kept and `doctor` names it.
  const met = (name: string, spec: string): boolean => {
    const declared = have[name]
    if (declared === undefined) return false
    // `astro check` needs the compiler API of TypeScript 5 or 6, so a site replaces an older one. A
    // range or an alias is read by its first number; a tag names none and is replaced.
    if (name === 'typescript' && ctx.args.profile === 'site') {
      const major = Number(/\d+/.exec(declared)?.[0] ?? 0)
      if (major < 5) return false
      if (major > 6) {
        say(
          `peers: typescript ${declared} kept: a site's \`astro check\` needs 5 or 6, and init never lowers a major`,
        )
      }
    }
    // Pinned exactly: it has to match the crate pins of the `src-tauri/` written with it.
    if (name === TAURI_CLI.name || name === TAURI_API.name) return declared === spec
    // The catalogue packages are the app's own once declared, like the scaffold's: a newer one is kept.
    if (
      name === 'typescript' ||
      name in (SCAFFOLD_DEPS[ctx.args.profile] ?? {}) ||
      name in (SCAFFOLD_DEV[ctx.args.profile] ?? {}) ||
      (translated && (name in LOCALE_RUNTIME || name in LOCALE_DEV))
    ) {
      return true
    }
    const range = plan.ranges[name] ?? spec
    // Read before the exact-version test: a partial range or a prerelease names a major too.
    if (aboveRange(declared.replace(/^(?:\^|~|>=?)\s*/, ''), range)) {
      say(
        `peers: ${name} ${declared} is above what basalt-ui supports (${range}); kept, init never lowers a major`,
      )
      return true
    }
    const version = /^[~^]?(\d+\.\d+\.\d+)$/.exec(declared)?.[1]
    if (version === undefined) return !/^\d+\.\d+\.\d+$/.test(spec)
    return satisfiesRange(version, range)
  }
  const missing = (group: Record<string, string>): string[] =>
    Object.entries(group)
      .filter(([name, spec]) => !met(name, spec))
      .map(([name, spec]) => `${name}@${spec}`)
  // The desktop CLI, `invoke` and the release tool, only where `src-tauri/` is `init`'s to write.
  if (ownsTauri(ctx)) {
    plan.dev[TAURI_CLI.name] = TAURI_CLI.version
    plan.runtime[TAURI_API.name] = TAURI_API.version
    plan.dev[RELEASE_TOOL.name] = RELEASE_TOOL.range
    plan.ranges[RELEASE_TOOL.name] = RELEASE_TOOL.range
  }
  const runtime = missing(plan.runtime)
  const dev = missing(plan.dev)
  rootLintTodo(ctx, home, plan, own)
  for (const spec of [...runtime, ...dev]) {
    const name = spec.slice(0, spec.lastIndexOf('@'))
    const declared = have[name]
    if (declared !== undefined) {
      say(
        `peers: ${name} ${declared} is outside what basalt-ui supports (${plan.ranges[name] ?? spec}); installing ${spec.slice(name.length + 1)}`,
      )
    }
  }
  const commands = [
    ...(runtime.length > 0 ? [installCommand(base, runtime, false)] : []),
    ...(dev.length > 0 ? [installCommand(base, dev)] : []),
  ]
  if (commands.length === 0) return say('peers: already at their pins.')
  // Where the command runs, named in every line that prints it: the root's own package.json is not the app's.
  const at = relative(ctx.root, home)
  const where = at === '' ? '' : `in ${at}: `
  // A workspace whose app cannot be told never gets the peers at its root; the commands are printed to run in the app.
  const unplaced = unplacedPeers(ctx.root, home)
  for (const command of commands) {
    if (own === null || ctx.run === undefined || unplaced !== null) {
      const why =
        own === null
          ? `no package.json at ${ctx.root}`
          : unplaced !== null
            ? `run it in the app package; ${unplaced}`
            : '--no-install'
      const shown = unplaced === null ? command : command.filter((arg) => arg !== '-w')
      ctx.todo.push(`install the peers (${why}): ${where}${shellLine(shown)}`)
      continue
    }
    say(`peers: ${where}${shellLine(command)}`)
    if (!ctx.run(command, home)) {
      ctx.problems.push(`the peer install failed: ${where}${shellLine(command)}`)
      continue
    }
    if (savesExact(home, ctx.root)) {
      const ranged = command
        .filter((arg) => /^@?[^@]+@[~^]/.test(arg))
        .map((arg) => arg.slice(0, arg.lastIndexOf('@')))
      // A sibling's peers may hoist to the repo root's node_modules.
      pinResolved(home, isSiblingApp(ctx.root) ? findRepoRoot(ctx.root) : ctx.root, ranged)
    }
  }
}

// ── placement ───────────────────────────────────────────────────────────────────────────────────

/** Managed agent files, both presets and the AGENTS block, through `sync` (never a second renderer). */
export function placeManaged(ctx: Ctx): void {
  const code = sync(
    {
      pkgRoot: ctx.pkgRoot,
      presetFiles: presetFilesFor(ctx.pkgRoot, ctx.root),
      note: false,
      // `wireFormatterAndLint` writes them after the `extends` line, and a commented file is a to-do.
      lintSettings: false,
    },
    ctx.root,
  )
  if (code !== 0) ctx.problems.push('sync could not place the managed files')
}

/**
 * `.basalt/budget.json`: seeded once, and the ceiling only moves through a raise row (`eject --raise`),
 * never through `init`. A root this run adds records its own profile floor, and `profileFloor` follows
 * down to the lowest; a root already declared (or once recorded) keeps its floor, so declaring it
 * lower stays a doctor finding.
 */
export function seedBudgetFile(ctx: Ctx): void {
  const exists = existsSync(resolve(ctx.root, BUDGET_PATH))
  const read = exists ? readBudget(ctx.root) : null
  // An unreadable budget is doctor's to name, never overwritten.
  if (read !== null && 'error' in read) return
  const { profile } = ctx.args
  const before = Object.entries(ctx.previousRoots).map(([root, own]): [string, Profile] => [
    cleanRoot(root),
    own,
  ])
  const declared = before.map(([root]) => root)
  const budget =
    read?.budget ?? seedBudget(before.reduce((floor, [, own]) => lower(floor, own), profile))
  const floors: Record<string, Profile> = {
    // An already declared root with no entry is floored as doctor floors it.
    ...Object.fromEntries(
      before.map(([root, own]) => [root, higher(own, rootFloor(budget, root, own, declared))]),
    ),
    ...budget.rootFloors,
  }
  const added = ctx.args.roots.map(cleanRoot).filter((root) => floors[root] === undefined)
  if (exists && added.length === 0) return
  for (const root of added) floors[root] = higher(profile, floorAround(root, floors) ?? profile)
  const profileFloor = added.reduce<Profile>(
    (floor, root) => lower(floor, floors[root] ?? profile),
    budget.profileFloor,
  )
  writeBudget(ctx.root, { ...budget, profileFloor, rootFloors: floors })
  say(
    exists
      ? `${BUDGET_PATH}: profile floor ${added.map((root) => `${root} ${floors[root]}`).join(', ')}`
      : `wrote ${BUDGET_PATH} (the eject ceiling)`,
  )
}

/**
 * What a sibling install does not place below the repo root, said once each: the repo's own
 * lefthook and CI file stay the root install's, and `check-v3` in its Makefile holds the line.
 */
export const SIBLING_SKIPS = [
  ['lefthook.yml', 'the root install owns the hook runner'],
  ['.github/workflows/check.yml', 'the repo workflow only calls `make check`'],
] as const

export function skipPlacements(): void {
  for (const [file, why] of SIBLING_SKIPS) {
    say(`skipped ${file}: below the repo root (${why}).`)
  }
}

// ── formatter ignore ────────────────────────────────────────────────────────────────────────────

/**
 * What a formatter must not touch: `.basalt/`, each top directory the manifest's placement writes
 * into, the presets. Read at call time, since `presets` is on an import cycle back here.
 */
const formatterIgnore = (root: string): readonly string[] => {
  const read = readManifest(root)
  const placement = placementFor(read === null || 'error' in read ? {} : read.manifest)
  const tops = [...placedDirs(placement), ...placement.hooks.map((h) => h.path)].map(
    (path) => `${path.split('/')[0]}/**`,
  )
  // A plugin file whose directory no other placement fences is named, so nothing else there goes unformatted.
  const plugins = placement.adapters
    .map((a) => a.path)
    .filter((path) => !tops.includes(`${path.split('/')[0]}/**`))
  // The token sheets are generated byte for byte: a formatter pass breaks `tokens:css --check`.
  const sheets = read === null || 'error' in read ? [] : read.manifest.tokens.map((t) => t.out)
  return [
    '.basalt/**',
    ...new Set(tops),
    ...plugins,
    ...sheets,
    OXLINT_PRESET_FILE,
    STYLELINT_PRESET_FILE,
  ]
}

/**
 * The router plugin's generated tree under each declared root of an `app`: TanStack writes it with
 * a file-level `/* eslint-disable *\/` and asks to have it excluded from the linter and formatter.
 */
export function generatedTreeIgnores(
  args: Pick<Args, 'profile' | 'roots' | 'tauri'>,
  translated = false,
): string[] {
  if (args.profile !== 'app') return []
  const dirs = args.roots.map((root) => (root === '.' ? 'src' : root))
  // `lingui compile` writes a `.js` beside each `.po`: generated like the tree, so it is named here once.
  return [
    ...dirs.map((dir) => `${dir}/routeTree.gen.ts`),
    // `src-tauri`'s test compares tauri-specta's file byte for byte.
    ...(args.tauri === true ? dirs.map((dir) => `${dir}/lib/bindings.ts`) : []),
    ...(translated ? dirs.map((dir) => `${dir}/${COMPILED_GLOB}`) : []),
  ]
}

/**
 * The settings a new `.oxfmtrc.json` starts from: a sibling app copies the repo root's, since oxfmt
 * reads the nearest file; any other app gets the package's own (`configs/oxfmt.json`), so the
 * formatter and the code `init` writes agree.
 */
function rootFormatterSettings(ctx: Ctx): Record<string, unknown> | null {
  const root = isSiblingApp(ctx.root) ? readText(findRepoRoot(ctx.root), '.oxfmtrc.json') : null
  const text = root ?? readText(ctx.pkgRoot, 'configs/oxfmt.json')
  const config = text === null ? {} : parseJsonc(text)
  if (config === null) return null
  return Object.fromEntries(Object.entries(config).filter(([key]) => key !== 'ignorePatterns'))
}

function ignoreFile(ctx: Ctx): void {
  const ignored = [
    ...formatterIgnore(ctx.root),
    ...generatedTreeIgnores(ctx.args, scaffoldsCatalog(ctx)),
  ]
  const missing = (text: string): string[] =>
    ignored.filter((p) => !text.split('\n').some((line) => line.trim() === p))
  const prettier = readText(ctx.root, '.prettierignore')
  const oxfmt = readText(ctx.root, '.oxfmtrc.json')

  if (formatsWithPrettier(ctx.root)) {
    const text = prettier ?? ''
    const add = missing(text)
    if (add.length === 0) return
    const lead = text === '' || text.endsWith('\n') ? text : `${text}\n`
    writeText(ctx.root, '.prettierignore', `${lead}${add.join('\n')}\n`)
    return say(`.prettierignore: ignores ${add.join(', ')}`)
  }

  const other = oxfmt === null ? otherOxfmtConfig(ctx.root) : null
  if (other !== null) {
    // A second config file makes oxfmt refuse both: the repo's own gets the lines by hand.
    const text = readText(other.dir, other.name) ?? ''
    const add = ignored.filter((p) => !text.includes(p))
    if (add.length === 0) return
    return void ctx.todo.push(
      `add to ignorePatterns in ${relative(ctx.root, join(other.dir, other.name))} (init writes no second oxfmt config): ${add.join(', ')}`,
    )
  }

  if (oxfmt === null) {
    const settings = rootFormatterSettings(ctx)
    if (settings === null)
      return void ctx.todo.push(
        `copy the root .oxfmtrc.json settings here, and add to ignorePatterns: ${ignored.join(', ')}`,
      )
    writeText(
      ctx.root,
      '.oxfmtrc.json',
      `${JSON.stringify({ ...settings, ignorePatterns: ignored }, null, 2)}\n`,
    )
    return say('wrote .oxfmtrc.json (ignorePatterns for the managed paths)')
  }
  const config = parseJsonc(oxfmt)
  const listed = Array.isArray(config?.['ignorePatterns'])
    ? (config['ignorePatterns'] as string[])
    : []
  const add = ignored.filter((p) => !listed.includes(p))
  if (add.length === 0) return
  // A commented file cannot be rewritten without losing the comments: print the lines instead.
  if (config === null || !isStrictJson(oxfmt)) {
    return void ctx.todo.push(`add to ignorePatterns in .oxfmtrc.json: ${add.join(', ')}`)
  }
  writeText(
    ctx.root,
    '.oxfmtrc.json',
    `${JSON.stringify({ ...config, ignorePatterns: [...listed, ...add] }, null, 2)}\n`,
  )
  say(`.oxfmtrc.json: ignorePatterns gains ${add.join(', ')}`)
}

const isStockRouteRule = (v: unknown): boolean =>
  Array.isArray(v) && v.length <= 2 && Object.keys(v[1] ?? {}).join() === 'allowConstantExport'

/** The consumer's `.oxlintrc.json` extends the preset, and drops create-vite's stock route rule that overrides it. */
function oxlintExtends(ctx: Ctx): void {
  const line = `./${OXLINT_PRESET_FILE}`
  const text = readText(ctx.root, '.oxlintrc.json')
  if (text === null) {
    const ignorePatterns = generatedTreeIgnores(ctx.args, scaffoldsCatalog(ctx))
    const fresh = { extends: [line], ...(ignorePatterns.length > 0 ? { ignorePatterns } : {}) }
    writeText(ctx.root, '.oxlintrc.json', `${JSON.stringify(fresh, null, 2)}\n`)
    return say('wrote .oxlintrc.json (extends the basalt preset)')
  }
  const config = parseJsonc(text)
  const extended = Array.isArray(config?.['extends']) ? (config['extends'] as string[]) : []
  const hasExtends = extended.some((p) => basename(p) === OXLINT_PRESET_FILE)
  const { 'react/only-export-components': rule, ...kept } = (config?.['rules'] ?? {}) as Record<
    string,
    unknown
  >
  const strict = config !== null && isStrictJson(text)
  const stock = strict && isStockRouteRule(rule)
  if (rule !== undefined && !stock)
    ctx.todo.push('delete react/only-export-components from .oxlintrc.json')
  const listed = Array.isArray(config?.['ignorePatterns'])
    ? (config['ignorePatterns'] as string[])
    : []
  const trees = generatedTreeIgnores(ctx.args, scaffoldsCatalog(ctx)).filter(
    (p) => !listed.includes(p),
  )
  if (hasExtends && !stock && trees.length === 0) return
  if (!strict) {
    if (!hasExtends) ctx.todo.push(`add "${line}" to "extends" in .oxlintrc.json`)
    if (trees.length > 0)
      ctx.todo.push(`add to ignorePatterns in .oxlintrc.json: ${trees.join(', ')}`)
    return
  }
  const next = {
    ...config,
    extends: hasExtends ? extended : [line, ...extended],
    ...(trees.length > 0 ? { ignorePatterns: [...listed, ...trees] } : {}),
  }
  const out = JSON.stringify(stock ? { ...next, rules: kept } : next, null, 2)
  writeText(ctx.root, '.oxlintrc.json', `${out}\n`)
  const said = [
    hasExtends ? '' : `extends ${line}`,
    stock ? 'drops the stock route rule' : '',
    trees.length > 0 ? `ignores ${trees.join(', ')}` : '',
  ].filter(Boolean)
  say(`.oxlintrc.json: ${said.join(' and ')}`)
}

/** The preset's rule settings go into the app's own config: `extends` does not carry them. */
function oxlintSettings(ctx: Ctx): void {
  const read = readManifest(ctx.root)
  if (read === null || 'error' in read) return
  const { units, problems } = lintSettingsUnits(ctx.root, read.manifest)
  ctx.todo.push(...problems)
  for (const unit of units) {
    writeText(ctx.root, unit.path, unit.content)
    say(`${unit.path}: the preset's rule settings (oxlint drops them through extends)`)
  }
}

/**
 * create-vite's `.oxlintrc.json` in a workspace app sits between the declared root and the install
 * root, so it is the config oxlint reads there and the preset is off. An untouched one is deleted;
 * the app's own stays and doctor names it.
 */
function dropStockLintConfigs(ctx: Ctx): void {
  for (const root of ctx.args.roots) {
    for (let at = dirname(root); at !== '.'; at = dirname(at)) {
      const path = `${at}/.oxlintrc.json`
      const text = readText(ctx.root, path)
      if (text === null || !isStock('.oxlintrc.json', text)) continue
      rmSync(resolve(ctx.root, path))
      say(`removed ${path}: create-vite's lint config, it shadows the root one`)
    }
  }
}

export function wireFormatterAndLint(ctx: Ctx): void {
  ignoreFile(ctx)
  if (ctx.args.profile === 'tokens') return
  oxlintExtends(ctx)
  dropStockLintConfigs(ctx)
  oxlintSettings(ctx)
}

/**
 * Something must run `basalt-ui lint` (doctor check 5). With nothing running it, a `package.json`
 * with no `lint` script gets one, create-vite's own `oxlint` becomes it (`basalt-ui lint` runs oxlint
 * over the declared roots, so the two would lint `src` twice) and `eslint .` gains it after it;
 * any other script is the app's own and left for doctor to name. A `tokens` run keeps `oxlint` and
 * appends: `basalt-ui lint` runs no oxlint on a `tokens` root.
 */
export function wireLintScript(ctx: Ctx): void {
  const read = readManifest(ctx.root)
  const manifest = read === null || 'error' in read ? null : read.manifest
  if (invokerFiles(manifest).some((f) => LINT_INVOCATION.test(readText(ctx.root, f) ?? ''))) return
  const text = readText(ctx.root, 'package.json')
  const pkg = readPackage(ctx.root) as (PackageJson & { scripts?: Record<string, string> }) | null
  if (text === null || pkg === null) {
    return void ctx.todo.push('run `basalt-ui lint` from a package script, lefthook or make check')
  }
  const lint = pkg.scripts?.['lint']
  // A Makefile or a `check` script is the repo's gate already: a second `lint` script would be a rival.
  if (lint === undefined && ownsGate(ctx.root, pkg)) {
    return void ctx.todo.push('run `basalt-ui lint` from the Makefile or the check script')
  }
  if (lint !== undefined && lint !== 'oxlint' && lint !== 'eslint .') return
  const scripts = {
    ...pkg.scripts,
    lint:
      lint === undefined || (lint === 'oxlint' && ctx.args.profile !== 'tokens')
        ? 'basalt-ui lint'
        : `${lint} && basalt-ui lint`,
  }
  const indent = /^(\s+)"/m.exec(text)?.[1] ?? '  '
  writeText(ctx.root, 'package.json', `${JSON.stringify({ ...pkg, scripts }, null, indent)}\n`)
  say(`package.json: the lint script runs basalt-ui lint`)
}

/**
 * A `format` script (`bun fmt`, or `oxfmt .` before Bun 1.5) when that is the repo's formatter and
 * nothing is called that yet: `.oxfmtrc.json` is written for it, and no script would run it.
 */
export function wireFormatScript(ctx: Ctx): void {
  if (ctx.args.profile === 'tokens' || formatsWithPrettier(ctx.root)) return
  // A Makefile or a `check` script already runs the repo's formatter.
  if (ownsGate(ctx.root, readPackage(ctx.root))) return
  const command = ctx.bunLint ? 'bun fmt --no-script' : 'oxfmt .'
  if (addScript(ctx, 'package.json', 'format', command)) {
    say(`package.json: the format script runs ${ctx.bunLint ? 'bun fmt' : 'oxfmt'}`)
  }
}

/** True when a Makefile (a sibling's is the repo root's) or a `check` script is the gate, so `init` adds no `lint` or `format` script beside it. */
function ownsGate(
  root: string,
  pkg: (PackageJson & { scripts?: Record<string, string> }) | null,
): boolean {
  const makefiles = isSiblingApp(root) ? [root, findRepoRoot(root)] : [root]
  return (
    makefiles.some((dir) => readText(dir, 'Makefile') !== null) ||
    pkg?.scripts?.['check'] !== undefined
  )
}

/** Adds `scripts.<name>` to the `package.json` at `rel` when none by that name exists; true when it wrote. */
export function addScript(ctx: Ctx, rel: string, name: string, command: string): boolean {
  const text = readText(ctx.root, rel)
  const pkg = readPackage(dirname(resolve(ctx.root, rel))) as
    | (PackageJson & { scripts?: Record<string, string> })
    | null
  if (text === null || pkg === null || pkg.scripts?.[name] !== undefined) return false
  const indent = /^(\s+)"/m.exec(text)?.[1] ?? '  '
  const scripts = { ...pkg.scripts, [name]: command }
  return writeText(ctx.root, rel, `${JSON.stringify({ ...pkg, scripts }, null, indent)}\n`)
}

/**
 * A file-routed app's `build` script: create-vite's exact `tsc -b && vite build` type-checks before
 * the router plugin has written the route tree, so it becomes `vite build && tsc -b`. Any other
 * script is the app's own; doctor check 12 names one that type-checks first.
 */
export function wireBuildScript(ctx: Ctx): void {
  if (ctx.args.profile !== 'app' || ctx.routerPlugin !== true) return
  const app = resolveAppDir(ctx.root)
  if ('error' in app) return
  const rel = join(app.rel, 'package.json')
  const text = readText(ctx.root, rel)
  const pkg = readPackage(app.dir) as (PackageJson & { scripts?: Record<string, string> }) | null
  const swapped = 'vite build && tsc -b'
  if (text === null || pkg === null || pkg.scripts?.['build'] !== 'tsc -b && vite build') return
  const indent = /^(\s+)"/m.exec(text)?.[1] ?? '  '
  const scripts = { ...pkg.scripts, build: swapped }
  writeText(ctx.root, rel, `${JSON.stringify({ ...pkg, scripts }, null, indent)}\n`)
  say(`${rel}: build runs \`${swapped}\` (the route tree is written before tsc reads it)`)
}

/**
 * The app's gate is `check` (the shipped rules run it, doctor check 5 reads it), composed from one
 * `package.json`, root before app: one that builds, else one with `lint`. `lint` (or `basalt-ui lint`),
 * then `astro check` on a site (its gate type-checks), then `build` if any. With neither script the gate lives elsewhere, so init asks and writes no half gate.
 * An app's own `check` stays.
 */
export function wireCheckScript(ctx: Ctx): void {
  if (ctx.args.profile === 'tokens') return
  const app = resolveAppDir(ctx.root)
  const rels = new Set(['package.json'])
  if (!('error' in app)) rels.add(join(app.rel, 'package.json'))
  const packages = [...rels].flatMap((rel) => {
    const text = readText(ctx.root, rel)
    const pkg = readPackage(resolve(ctx.root, dirname(rel))) as
      | (PackageJson & { scripts?: Record<string, string> })
      | null
    return text === null || pkg === null ? [] : [{ rel, text, pkg }]
  })
  const own = packages.find(({ pkg }) => pkg.scripts?.['check'] !== undefined)
  if (own !== undefined) {
    if (ctx.localeScaffold === true && !String(own.pkg.scripts?.['check']).includes(LOCALE_GATE)) {
      ctx.todo.push(`start the check script with \`${LOCALE_GATE}\` (doctor check 14 reads it)`)
    }
    return
  }
  // The catalogue config sits in the app dir, so the extract and compile run from the app's own package.
  const nested = ctx.localeScaffold === true && !('error' in app) && app.rel !== ''
  const homes = nested ? packages.filter(({ rel }) => rel !== 'package.json') : packages
  const has = (name: string) => homes.find(({ pkg }) => pkg.scripts?.[name] !== undefined)
  const target = has('build') ?? has('lint') ?? homes[0]
  if (target === undefined) return
  const { rel, text, pkg } = target
  if (pkg.scripts?.['lint'] === undefined && pkg.scripts?.['build'] === undefined) {
    return void ctx.todo.push('add a `check` script to package.json (basalt-app setup: Gate)')
  }
  const run = `${packageManager(ctx.root)} run`
  const lint = pkg.scripts?.['lint'] === undefined ? 'basalt-ui lint' : `${run} lint`
  const typecheck = ctx.args.profile === 'site' ? ['astro check'] : []
  const build = pkg.scripts?.['build'] === undefined ? [] : [`${run} build`]
  const gate = ctx.localeScaffold === true ? [LOCALE_GATE] : []
  const scripts = { ...pkg.scripts, check: [...gate, lint, ...typecheck, ...build].join(' && ') }
  const indent = /^(\s+)"/m.exec(text)?.[1] ?? '  '
  writeText(ctx.root, rel, `${JSON.stringify({ ...pkg, scripts }, null, indent)}\n`)
  say(`${rel}: the check script is the app's gate (\`${scripts.check}\`)`)
}

// ── DESIGN.md ───────────────────────────────────────────────────────────────────────────────────

/**
 * The seed, only when no declared root (nor the install root) has a DESIGN.md; never at `tokens`.
 * With a `design` path (`--design`, or the manifest's) the record lives there and nowhere else is looked at.
 */
export function seedDesign(ctx: Ctx): void {
  if (ctx.args.profile === 'tokens') return
  const read = readManifest(ctx.root)
  const design =
    ctx.args.design ?? (read === null || 'error' in read ? undefined : read.manifest.design)
  const homes = ['.', ...ctx.args.roots, ...ctx.args.roots.map((r) => dirname(r))]
  const seen =
    design === undefined
      ? homes.some((dir) => existsSync(resolve(ctx.root, dir, DESIGN_FILE)))
      : existsSync(resolve(ctx.root, design))
  if (seen) return
  const template = readIfExists(resolve(ctx.pkgRoot, 'agent/templates/DESIGN.md.tpl'))
  if (template === null) return void ctx.problems.push(`${ctx.pkgRoot} ships no DESIGN.md.tpl`)
  const [first = '.'] = ctx.args.roots
  const series = ctx.args.extra ?? join(first === '.' ? 'src' : first, 'basalt.tokens.ts')
  const vars: Record<string, string> = {
    APP_NAME: appName(ctx.root),
    SERIES_MODULE_PATH: series,
  }
  const text = template.replace(/\{\{(\w+)\}\}/g, (all, key: string) => vars[key] ?? all)
  writeText(ctx.root, design ?? DESIGN_FILE, text)
  say(`wrote ${design ?? DESIGN_FILE}`)
}

/** The phone contract: `viewport-fit=cover` for the safe-area insets, and no zoom lock. */
const VIEWPORT_TAG =
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />'
const STOCK_VIEWPORT = '<meta name="viewport" content="width=device-width, initial-scale=1.0" />'

/** The favicon link of create-vite's `index.html`, and the file it names (`STOCK_ASSETS`). */
const STOCK_FAVICON_LINK = '    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />\n'
const FAVICON_FILE = 'public/favicon.svg'

/**
 * Swaps the viewport meta of create-vite's untouched index.html and drops its Vite favicon link, with
 * the favicon file when that is create-vite's too; any other page is the app's own, named by doctor.
 */
export function placeViewportMeta(ctx: Ctx): void {
  if (ctx.args.profile !== 'app') return
  const app = resolveAppDir(ctx.root)
  if ('error' in app) return
  const rel = app.rel === '' ? 'index.html' : `${app.rel}/index.html`
  const html = readText(ctx.root, rel)
  if (html === null || html.includes('viewport-fit=cover')) return
  if (!isStock('index.html', html)) {
    return say(
      `kept ${rel}: not the stock create-vite page; doctor names the viewport meta it needs`,
    )
  }
  // The link follows the file: an icon the app replaced stays linked.
  const favicon = join(app.rel, FAVICON_FILE)
  const removed =
    html.includes(STOCK_FAVICON_LINK) && removeStockAsset(ctx.root, app.rel, FAVICON_FILE)
  const drop =
    removed || (html.includes(STOCK_FAVICON_LINK) && !existsSync(resolve(ctx.root, favicon)))
  const swapped = html.replace(STOCK_VIEWPORT, () => VIEWPORT_TAG)
  writeText(ctx.root, rel, drop ? swapped.replace(STOCK_FAVICON_LINK, '') : swapped)
  if (removed) say(`removed ${favicon}: create-vite's favicon, nothing links it now`)
  if (drop) say(`${rel}: dropped create-vite's Vite favicon link`)
}

export function appName(root: string): string {
  const name = readPackage(root)?.name
  return name !== undefined && name !== '' ? name : basename(root)
}

// ── Vite and CSS ────────────────────────────────────────────────────────────────────────────────

export const CSS_ENTRIES = ['index.css', 'styles.css', 'main.css', 'app.css', 'globals.css']
const BASALT_IMPORT = "import { basalt } from 'basalt-ui/vite'"
const ROUTER_IMPORT = "import { tanstackRouter } from '@tanstack/router-plugin/vite'"
const ROUTER_PLUGIN = `tanstackRouter({ target: '${ROUTER_PLUGIN_OPTIONS.target}', autoCodeSplitting: ${ROUTER_PLUGIN_OPTIONS.autoCodeSplitting} })`
const START_IMPORT = "import { tanstackStart } from '@tanstack/react-start/plugin/vite'"
const START_PLUGIN = 'tanstackStart({ router: { autoCodeSplitting: true } })'

/** The plugin that goes first in the list: the router plugin of a file-routed SPA, or Start's. */
type FirstPlugin = { import: string; call: string }
const ROUTER_FIRST: FirstPlugin = { import: ROUTER_IMPORT, call: ROUTER_PLUGIN }
const START_FIRST: FirstPlugin = { import: START_IMPORT, call: START_PLUGIN }

/** The directories an app's build config or stylesheet entry sits in, nearest the declared roots. */
function appDirs(ctx: Ctx): string[] {
  const dirs = ctx.args.roots.flatMap((r) => [r, dirname(r)])
  return [...new Set([...dirs, '.'])]
}

/** `printWidth` of `configs/oxfmt.json`. */
const PRINT_WIDTH = 100

const TAILWIND_IMPORT = "import tailwindcss from '@tailwindcss/vite'"
const LINGUI_IMPORT = "import { lingui } from '@lingui/vite-plugin'"
/** Compiles the message macros and loads the `.po` catalogues (`lingui.config.ts`); before `react()`. */
const LINGUI_PLUGIN = 'lingui({ macroTransform: true })'

/**
 * The Vite config `init` writes: the plugins in the order `docs/vite.md` gives, the router plugin
 * (or `tanstackStart()`) first because it must see the routes before the React transform does.
 * Its imports sit in module-name order, as a formatter leaves them.
 */
function renderViteConfig(first: FirstPlugin | null, translated = false, wrap = true): string {
  const imports = [
    ...(translated ? [LINGUI_IMPORT] : []),
    TAILWIND_IMPORT,
    ...(first === null ? [] : [first.import]),
    "import react from '@vitejs/plugin-react'",
    BASALT_IMPORT,
    "import { defineConfig } from 'vite'",
  ]
  const plugins = [
    ...(first === null ? [] : [first.call]),
    ...(translated ? [LINGUI_PLUGIN] : []),
    'react()',
    'tailwindcss()',
    'basalt()',
  ]
  const line = `  plugins: [${plugins.join(', ')}],`
  // A list past the print width is laid out as the formatter lays it, so the file is clean as written.
  const list =
    wrap && line.length > PRINT_WIDTH
      ? `  plugins: [\n${plugins.map((p) => `    ${p},`).join('\n')}\n  ],`
      : line
  return `${imports.join('\n')}

// https://vite.dev/config/
export default defineConfig({
${list}
})
`
}

/** True when `text` is, but for blanks, a config `renderViteConfig` writes in any of its variants. */
const isRenderedVite = (text: string): boolean =>
  [null, ROUTER_FIRST, START_FIRST].some((first) =>
    [false, true].some((translated) =>
      [true, false].some(
        (wrap) =>
          normalise(renderViteConfig(first, translated, wrap), 'vite.config') ===
          normalise(text, 'vite.config'),
      ),
    ),
  )

/**
 * The one stylesheet entry (`docs/vite.md`, `/basalt-app`): `tailwind.css` brings in `tailwindcss`,
 * the shipped tokens and fonts; the app's own `tokens:css` output follows it so a retune wins; the
 * generated sources come last.
 */
export function stylesheetEntry(
  tokens: string | null,
  sources: string,
  extra: string | null = null,
): string {
  return [
    "@import 'basalt-ui/tailwind.css';",
    ...(tokens === null ? [] : [`@import '${tokens}';`]),
    ...(extra === null ? [] : [`@import '${extra}';`]),
    `@import '${sources}';`,
  ].join('\n')
}

const extraOutAbs = (ctx: Ctx): string | null =>
  ctx.args.extra === undefined ? null : resolve(ctx.root, extraCssOut(ctx.args))

/** What `basalt-ui shot --out shots-<n>` writes: a fresh directory per round, never tracked. */
export const SHOTS_IGNORE = 'shots-*/'

/**
 * `<viteDir>/.gitignore` lists `.basalt/sources.css` (regenerated on every run) and the `shot`
 * rounds (`SHOTS_IGNORE`, `LAST_SHOT`). An app below the install root gets the `shot` lines at the
 * root too: `shot` writes them where it runs, and doctor reads the root's.
 */
export function ignoreGenerated(ctx: Ctx, viteDir: string, extra: readonly string[] = []): void {
  ignoreLines(ctx, viteDir, [SOURCES_PATH, SHOTS_IGNORE, LAST_SHOT, ...extra])
  if (viteDir !== '.') ignoreLines(ctx, '.', [SHOTS_IGNORE, LAST_SHOT])
}

/** `<dir>/.gitignore` gains each of `entries` it lacks; the file is created when it is missing. */
function ignoreLines(ctx: Ctx, viteDir: string, entries: readonly string[]): void {
  const file = viteDir === '.' ? '.gitignore' : `${viteDir}/.gitignore`
  const text = readText(ctx.root, file) ?? ''
  const lines = text.split('\n').map((line) => line.trim())
  const add = entries.filter(
    (entry) => !lines.some((line) => line === entry || line === `/${entry}`),
  )
  if (add.length === 0) return
  const lead = text === '' || text.endsWith('\n') ? text : `${text}\n`
  if (writeText(ctx.root, file, `${lead}${add.join('\n')}\n`))
    say(`${file}: ignores ${add.join(', ')}`)
}

/** A Start app has no create-vite stylesheet: when none exists, `src/index.css` is written as the one entry. */
function seedStartCss(ctx: Ctx, vite: string): void {
  const app = resolveAppDir(ctx.root)
  const rel = 'error' in app ? 'src/index.css' : join(app.rel, 'src/index.css')
  const abs = resolve(ctx.root, rel)
  const tokensAbs = resolve(ctx.root, ctx.args.tokensOut)
  const from = (target: string): string => {
    const path = relative(dirname(abs), target).replaceAll('\\', '/')
    return path.startsWith('.') ? path : `./${path}`
  }
  const tokens = existsSync(tokensAbs) ? from(tokensAbs) : null
  const sources = from(resolve(ctx.root, dirname(vite), SOURCES_PATH))
  const extraAbs = extraOutAbs(ctx)
  const extra = extraAbs !== null && existsSync(extraAbs) ? from(extraAbs) : null
  if (writeText(ctx.root, rel, `${stylesheetEntry(tokens, sources, extra)}\n`)) {
    say(`wrote ${rel}: the one stylesheet entry (tailwind.css, tokens, sources)`)
  }
}

/**
 * A `site` is an Astro project: `basaltAstro()` after `react()` in a stock `astro.config.*` (written
 * whole), the layout when the site has none, and `.basalt/sources.css` ignored. The integration's
 * sheet imports the token outputs the manifest records, so no stylesheet is written or edited by hand.
 * Any other config is the app's own: kept, and doctor names the integration it needs.
 */
function wireSite(ctx: Ctx): void {
  const dirs = appDirs(ctx)
  const config = dirs
    .flatMap((d) => ASTRO_CONFIGS.map((f) => join(d, f)))
    .find((f) => existsSync(resolve(ctx.root, f)))
  if (config !== undefined) {
    const text = readText(ctx.root, config) ?? ''
    if (isStock('astro.config', text)) {
      if (writeText(ctx.root, config, renderAstroConfig())) {
        say(`${config}: added basaltAstro() after react(), and sitemap()`)
      }
    } else if (!hasBasaltAstro(text)) {
      say(
        `kept ${config}: not the stock create-astro config; doctor names the integration it needs`,
      )
    }
  }
  const site = config === undefined ? '.' : dirname(config)
  ignoreGenerated(ctx, site)
  if (config !== undefined && !hasSiteUrl(readText(ctx.root, config) ?? '')) {
    ctx.todo.push(
      `set \`site\` in ${config} to the deployed URL and pass \`crawl: {}\` to basaltAstro(), both at once (\`crawl\` without \`site\` fails the build): without them there is no canonical URL, sitemap or robots.txt`,
    )
  }
  const layout = join(site, SITE_LAYOUT)
  if (existsSync(resolve(ctx.root, layout))) return
  const layouts = join(site, dirname(SITE_LAYOUT))
  if (filesUnder(ctx.root, layouts, /\.astro$/).length > 0) {
    say(
      `kept ${layouts}: the site has its own layouts, so no Layout.astro; put BasaltFonts and SiteHead in their <head>`,
    )
    return
  }
  const template = readIfExists(resolve(ctx.pkgRoot, SITE_LAYOUT_TEMPLATE))
  if (template === null)
    return void ctx.problems.push(`${ctx.pkgRoot} ships no ${SITE_LAYOUT_TEMPLATE}`)
  if (!writeText(ctx.root, layout, template)) return
  say(`wrote ${layout}: the page layout (fonts, lang, SiteHead)`)
  seedSiteIndex(ctx, site)
}

/**
 * create-astro's untouched `index.astro` has its own `<html>`, so nothing would use the layout just
 * written: it becomes the starter page on the layout, which passes the stock favicon links on. Any
 * other page is the site's own and stays.
 */
function seedSiteIndex(ctx: Ctx, site: string): void {
  const page = join(site, SITE_INDEX)
  const text = readText(ctx.root, page)
  if (text === null || !isStock('index.astro', text)) return
  const template = readIfExists(resolve(ctx.pkgRoot, SITE_INDEX_TEMPLATE))
  if (template === null)
    return void ctx.problems.push(`${ctx.pkgRoot} ships no ${SITE_INDEX_TEMPLATE}`)
  if (writeText(ctx.root, page, template)) say(`${page}: the starter page, on the layout`)
}

/**
 * The stylesheet entry as `init` writes it for the sheet at `css`: `tailwind.css`, the token output,
 * the series sheet when it exists, then the generated sources. The first of the two is the entry
 * before the series sheet exists, the second the one to write.
 */
function entriesFor(ctx: Ctx, css: string, vite: string): [string, string] {
  const dir = dirname(resolve(ctx.root, css))
  const rel = (abs: string): string => {
    const path = relative(dir, abs).replaceAll('\\', '/')
    return path.startsWith('.') ? path : `./${path}`
  }
  const tokensAbs = resolve(ctx.root, ctx.args.tokensOut)
  const tokens = existsSync(tokensAbs) ? rel(tokensAbs) : null
  const sources = rel(resolve(ctx.root, dirname(vite), SOURCES_PATH))
  const extraAbs = extraOutAbs(ctx)
  const extra = extraAbs !== null && existsSync(extraAbs) ? rel(extraAbs) : null
  return [stylesheetEntry(tokens, sources), stylesheetEntry(tokens, sources, extra)]
}

/**
 * Above `tokens`: the Vite config and the stylesheet entry, each written whole and only when it is
 * create-vite's untouched file or one `init` wrote itself. Any other file is the app's own: kept as
 * it is, and doctor check 12 names what it needs. A `site` is wired by `wireSite`.
 */
export function wireApp(ctx: Ctx): void {
  if (ctx.args.profile === 'tokens') {
    return void ctx.todo.push(`import ${ctx.args.tokensOut} in your stylesheet entry`)
  }
  if (ctx.args.profile === 'site') return wireSite(ctx)
  const dirs = appDirs(ctx)
  const first = ctx.args.start ? START_FIRST : ctx.routerPlugin === true ? ROUTER_FIRST : null
  const vite = dirs
    .flatMap((d) => VITE_CONFIGS.map((f) => join(d, f)))
    .find((f) => existsSync(resolve(ctx.root, f)))
  if (vite !== undefined) {
    ignoreGenerated(ctx, dirname(vite), scaffoldsCatalog(ctx) ? [`src/${COMPILED_GLOB}`] : [])
    const text = readText(ctx.root, vite) ?? ''
    if (isStock('vite.config', text) || isRenderedVite(text)) {
      // A config that already loads the catalogue plugin keeps it: the app's own catalogue may need it.
      const lingui = ctx.localeScaffold === true || text.includes('@lingui/vite-plugin')
      if (writeText(ctx.root, vite, renderViteConfig(first, lingui)))
        say(`${vite}: added the Vite plugins`)
    } else {
      say(`kept ${vite}: not the stock create-vite config; doctor names the plugins it needs`)
    }
  }
  const css = dirs
    .flatMap((d) => ['src', '.'].flatMap((s) => CSS_ENTRIES.map((f) => join(d, s, f))))
    .find((f) => existsSync(resolve(ctx.root, f)))
  if (css === undefined && vite !== undefined && ctx.args.start) return seedStartCss(ctx, vite)
  if (css === undefined || vite === undefined) return
  const text = readText(ctx.root, css) ?? ''
  const entries = entriesFor(ctx, css, vite)
  if (
    isStock('index.css', text) ||
    entries.some((e) => normalise(e, 'index.css') === normalise(text, 'index.css'))
  ) {
    if (writeText(ctx.root, css, `${entries[1]}\n`)) {
      say(`${css}: is the one stylesheet entry (tailwind.css, tokens, sources)`)
    }
  } else {
    say(`kept ${css}: not the stock create-vite stylesheet; doctor names the entry it needs`)
  }
}
