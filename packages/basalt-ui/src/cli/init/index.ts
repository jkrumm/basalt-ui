/**
 * `init --profile tokens|site|bridge|parts|app [--root <path>]... [--tokens-out <css>]
 * [--tokens-json-out <json>] [--extra <file>] [--accent --neutral --vibrancy --selector] [--locales en,de]
 * [--agents <path.md>] [--design <path.md>]
 * [--catalogs <pattern>]...`: the one
 * door into an install (docs/v3/concepts/skills-agent-layer.md 4.1). The profile is declared,
 * never inferred. It declares the manifest, generates the token outputs, installs the profile's
 * peers within their declared ranges (saved exactly), places the managed files through `sync`, seeds the budget and DESIGN.md,
 * writes the router scaffold at `app` (`./router-seeds`; with `--start` the TanStack Start host
 * scaffold instead) and ends in `doctor`, which reports, then the session note when the run changed an
 * agent-read file (`../agent-note`); `init` exits 0 when every step ran, 1 when one could not.
 * Running it twice changes nothing. Over a 2.x install it first retires what 2.x placed (`./upgrade`). The
 * steps live in `./steps`.
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'

import { doctor } from '../doctor'
import { findRepoRoot, packageRoot, readBasaltConfig, resolveAppDir } from '../project'
import { agentFiles, sessionNote } from '../agent-note'
import { generateRouteTree } from '../route-tree'
import { parseLegacyLedger } from '../legacy-2x'
import { HARNESSES, isHarness } from '../harness'
import type { Harness } from '../harness'
import {
  AGENTS_FILE,
  isCatalogPattern,
  isLocaleTag,
  isMarkdownFile,
  MANIFEST_PATH,
  PROFILES,
  readManifest,
  splitFlags,
} from '../manifest'
import { VITE_CONFIGS } from '../router-wiring'
import { isSiblingApp, undeclaredInstall } from '../resolver'
import { readIfExists } from '../source-text'
import { ownedBy, siblingOf } from '../sync/sibling'
import { retireLegacy } from './upgrade'
import type { Manifest, Profile } from '../manifest'
import {
  declareManifest,
  generateTokens,
  installPeers,
  belowRootRefusal,
  installRoot,
  defaultExtra,
  skipPlacements,
  placeManaged,
  placeViewportMeta,
  say,
  seedBudgetFile,
  seedDesign,
  seedSeries,
  wireApp,
  wireBuildScript,
  wireCheckScript,
  wireFormatScript,
  wireFormatterAndLint,
  wireLintScript,
  forgetWritten,
} from './steps'
import { bunLints, bunVersion } from '../../lint/bin'
import { dropStockAssets, formatWritten, seedTestLane } from './app-files'
import { placeRouterSeeds } from './router-seeds'
import { placeTauri, tauriRefusal } from './tauri'
import { NATIVE } from './tauri-target'
import type { CargoPort, Native } from './tauri-target'
import type { Args, Ctx, Runner } from './steps'

export type InitDeps = {
  /** Runs a command in a directory; true on exit 0. Defaults to a real spawn. */
  run?: Runner
  /** Shipped-source root; defaults to this package. */
  pkgRoot?: string
  /** The closing report; defaults to `doctor`. */
  doctor?: (root: string) => Promise<number>
  /** Writes the first route tree in an app directory; null on success. Defaults to the router generator. */
  routeTree?: (appDir: string) => Promise<string | null>
  /** `bun --version`, which picks `bun lint` and `bun fmt`; `null` is no Bun. Defaults to the one on PATH. */
  bunVersion?: string | null
  /** Runs `cargo metadata` in a Cargo workspace `--tauri` joins; defaults to a real spawn. */
  cargo?: CargoPort
}

/** Longest an install waits. */
const RUN_TIMEOUT_MS = 10 * 60_000

const spawnRun: Runner = (argv, dir) =>
  spawnSync(argv[0] ?? '', argv.slice(1), {
    cwd: dir,
    stdio: 'inherit',
    timeout: RUN_TIMEOUT_MS,
    shell: process.platform === 'win32',
  }).status === 0

/** `cargo metadata --no-deps` in a workspace root: its stdout, its failure's text, or that cargo is not on the PATH. */
const spawnCargo: CargoPort = (dir) => {
  const run = spawnSync(
    'cargo',
    ['metadata', '--no-deps', '--format-version', '1', '--manifest-path', dir + '/Cargo.toml'],
    { cwd: dir, encoding: 'utf8', timeout: RUN_TIMEOUT_MS },
  )
  if (run.error !== undefined && 'code' in run.error && run.error.code === 'ENOENT') {
    return { status: 'missing' }
  }
  if (run.status === 0) return { status: 'ok', stdout: run.stdout }
  return {
    status: 'failed',
    text: run.stderr.trim() || run.error?.message || 'exit ' + String(run.status),
  }
}

export const FLAGS = {
  profile: { type: 'string' },
  root: { type: 'string', multiple: true },
  'tokens-out': { type: 'string' },
  'tokens-json-out': { type: 'string' },
  extra: { type: 'string' },
  accent: { type: 'string' },
  neutral: { type: 'string' },
  vibrancy: { type: 'string' },
  selector: { type: 'string' },
  'no-install': { type: 'boolean' },
  start: { type: 'boolean' },
  tauri: { type: 'boolean' },
  native: { type: 'string' },
  harness: { type: 'string' },
  locales: { type: 'string' },
  agents: { type: 'string' },
  design: { type: 'string' },
  catalogs: { type: 'string', multiple: true },
} as const

/** A path inside the repo: relative, no `..`, no line breaks. */
const isInside = (path: string): boolean =>
  path !== '' &&
  !isAbsolute(path) &&
  !/^[a-zA-Z]:|\n|\r/.test(path) &&
  !path.split(/[\\/]/).includes('..')

const clean = (path: string): string => path.replace(/^(?:\.\/)+/, '').replace(/\/+$/, '') || '.'

/** A root holding a Vite config or index.html is the app, not its source. Doctor checks the root's parent for the Vite config, and the root and its parent for index.html, so such a root sends it to the wrong directory. */
const appDirRoot = (base: string, roots: readonly string[]): string | undefined =>
  roots.find(
    (root) =>
      root !== '.' &&
      ['index.html', ...VITE_CONFIGS].some((file) => existsSync(resolve(base, root, file))),
  )

/** The flags as `Args`, or the first reason they are not a legal call. */
export function parseInit(
  argv: readonly string[],
  at = (root: string) => root,
): { args: Args } | { error: string } {
  let values: ReturnType<typeof parseArgs<{ options: typeof FLAGS }>>['values']
  try {
    values = parseArgs({ args: [...argv], options: FLAGS, strict: true }).values
  } catch (error) {
    return { error: (error as Error).message }
  }
  const profile = values.profile as Profile | undefined
  if (profile === undefined || !PROFILES.includes(profile)) {
    return {
      error:
        profile === undefined
          ? `--profile is required and never inferred: ${PROFILES.join(' | ')}`
          : `--profile must be one of ${PROFILES.join(' | ')} (got '${profile}')`,
    }
  }
  if (values.start === true && profile !== 'app') {
    return { error: `--start needs --profile app (got '${profile}')` }
  }
  if (values.tauri === true && profile !== 'app') {
    return { error: `--tauri needs --profile app (got '${profile}')` }
  }
  // A Start app renders on a server, and the desktop shell loads a static dist/.
  if (values.tauri === true && values.start === true) {
    return { error: '--tauri cannot be used with --start: the shell loads a static dist/' }
  }
  if (values.native !== undefined && values.tauri !== true) {
    return { error: '--native needs --tauri: it names the native commands of the desktop shell' }
  }
  const native = values.native
    ?.split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '')
  const badNative = native?.find((name) => !(NATIVE as readonly string[]).includes(name))
  if (badNative !== undefined || native?.length === 0) {
    return {
      error: `--native takes a comma list of ${NATIVE.join(', ')} (got '${badNative ?? ''}')`,
    }
  }
  const harnesses = values.harness
    ?.split(',')
    .map((h) => h.trim())
    .filter((h) => h !== '')
  const unknown = harnesses?.find((h) => !isHarness(h))
  if (unknown !== undefined || harnesses?.length === 0) {
    return {
      error: `--harness takes a comma list of ${HARNESSES.join(', ')} (got '${unknown ?? ''}')`,
    }
  }
  const locales = values.locales
    ?.split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag !== '')
  const badTag = locales?.find((tag) => !isLocaleTag(tag))
  if (badTag !== undefined || locales?.length === 0) {
    return {
      error: `--locales takes a comma list of language tags, the source one first, like en,de (got '${badTag ?? ''}')`,
    }
  }
  const catalogs = values.catalogs?.map(clean)
  const badCatalog = catalogs?.find((p) => !isCatalogPattern(p) || !isInside(p))
  if (badCatalog !== undefined) {
    return {
      error: `--catalogs takes a path pattern with {locale}, relative to the repo root, like 'packages/i18n/locales/*/{locale}.po' (got '${badCatalog}')`,
    }
  }
  const roots = [...new Set((values.root ?? ['.']).map(at).map(clean))]
  const tokensOut = clean(
    values['tokens-out'] ?? `${roots[0] === '.' ? '' : `${roots[0]}/`}tokens.css`,
  )
  const tokensJsonOut =
    values['tokens-json-out'] === undefined ? undefined : clean(values['tokens-json-out'])
  const extra = values.extra === undefined ? undefined : clean(values.extra)
  const agents = values.agents === undefined ? undefined : clean(values.agents)
  const design = values.design === undefined ? undefined : clean(values.design)
  for (const [flag, value] of [
    ['--agents', agents],
    ['--design', design],
  ] as const) {
    if (value !== undefined && !(isInside(value) && isMarkdownFile(value))) {
      return {
        error: `${flag} takes a .md path relative to the repo root, without '..' (got '${value}')`,
      }
    }
  }
  const paths = [
    ...roots,
    tokensOut,
    ...(tokensJsonOut === undefined ? [] : [tokensJsonOut]),
    ...(extra === undefined ? [] : [extra]),
  ]
  const outside = paths.find((p) => !isInside(p))
  if (outside !== undefined) {
    return { error: `'${outside}' must be a path relative to the repo root, without '..'` }
  }
  const identity = [
    ...(values.accent === undefined ? [] : ['--accent', values.accent]),
    ...(values.neutral === undefined ? [] : ['--neutral', values.neutral]),
    ...(values.vibrancy === undefined ? [] : [`--vibrancy=${values.vibrancy}`]),
    ...(values.selector === undefined ? [] : ['--selector', values.selector]),
  ]
  return {
    args: {
      profile,
      roots,
      tokensOut,
      tokensJsonOut,
      extra,
      identity,
      noInstall: values['no-install'] === true,
      start: values.start === true,
      ...(values.tauri === true ? { tauri: true } : {}),
      ...(native === undefined ? {} : { native: native as Native[] }),
      ...(harnesses === undefined ? {} : { harnesses: [...new Set(harnesses)] as Harness[] }),
      ...(locales === undefined ? {} : { locales: [...new Set(locales)] }),
      ...(agents === undefined ? {} : { agents }),
      ...(design === undefined ? {} : { design }),
      ...(catalogs === undefined ? {} : { catalogs: [...new Set(catalogs)] }),
    },
  }
}

/**
 * The roots the 3.x manifest already records at this profile, so the same command run twice declares
 * the same tree. The one that holds the token sheet comes first: new sheets go beside it.
 */
function recordedRoots(manifest: Manifest, profile: Profile): string[] {
  const holdsSheet = (root: string): boolean =>
    manifest.tokens.some((t) => t.out === (root === '.' ? 'tokens.css' : `${root}/tokens.css`))
  return Object.entries(manifest.roots)
    .filter(([, declared]) => declared === profile)
    .map(([root]) => root)
    .toSorted((a, b) => Number(holdsSheet(b)) - Number(holdsSheet(a)))
}

/** `--flag value` pairs by name: every flag a css token row holds takes a value. */
function flagValues(flags: readonly string[]): Map<string, string> {
  const split = splitFlags(flags)
  return new Map(split.flatMap((f, i) => (f.startsWith('--') ? [[f, split[i + 1] ?? '']] : [])))
}

/**
 * On a root the manifest already records, what the run does not name (the sheet's path and each
 * identity flag) comes from that root's css row: a second run without `--accent` keeps the accent.
 * The row is never an `--extra`, `--accents` or `--pick` sheet, nor one inside another declared root.
 */
function inheritSheet(args: Args, current: Manifest | undefined, namesOut: boolean): Args {
  const [root = '.'] = args.roots
  if (current?.roots[root] === undefined) return args
  const declared = [...new Set([...Object.keys(current.roots), ...args.roots])]
  const holds = (dir: string, path: string): boolean => dir === '.' || path.startsWith(`${dir}/`)
  const depth = (dir: string): number => (dir === '.' ? 0 : dir.length)
  const rows = current.tokens.filter((row) => {
    const flags = flagValues(row.flags)
    if (row.format !== 'css' || ['--extra', '--accents', '--pick'].some((f) => flags.has(f)))
      return false
    const [owner] = declared
      .filter((dir) => holds(dir, row.out))
      .toSorted((a, b) => depth(b) - depth(a))
    return owner === undefined || owner === root
  })
  const row =
    rows.find((r) => r.out === args.tokensOut) ??
    rows.find((r) => holds(root, r.out) || dirname(r.out) === dirname(root)) ??
    (rows.length === 1 ? rows[0] : undefined)
  if (row === undefined) return args
  const flags = new Map([...flagValues(row.flags), ...flagValues(args.identity)])
  flags.delete('--format')
  return {
    ...args,
    tokensOut: namesOut ? args.tokensOut : row.out,
    identity: [...flags].flatMap(([name, value]) =>
      name === '--vibrancy' ? [`${name}=${value}`] : [name, value],
    ),
  }
}

/** The roots a 2.x install declared in `package.json` that still exist. */
function legacyRoots(root: string): string[] {
  const declared: unknown = readBasaltConfig(root).roots
  return Array.isArray(declared)
    ? declared.filter(
        (r): r is string =>
          typeof r === 'string' && isInside(clean(r)) && existsSync(resolve(root, r)),
      )
    : []
}

export async function init(
  argv: readonly string[],
  cwd: string,
  deps: InitDeps = {},
): Promise<number> {
  const fail = (why: string): number => (console.error(`✖ basalt-ui init: ${why}`), 1)
  let parsed = parseInit(argv)
  if ('error' in parsed) return fail(parsed.error)
  const root = installRoot(cwd)
  const refusal = belowRootRefusal(cwd, root)
  if (refusal !== null) return fail(refusal)
  // `--root src` typed in a workspace app is that app's `src`, unless the install root has one.
  parsed = parseInit(argv, (value) =>
    existsSync(resolve(root, value)) || !existsSync(resolve(cwd, value))
      ? value
      : relative(root, resolve(cwd, value)),
  )
  if ('error' in parsed) return fail(parsed.error)
  const recorded = readManifest(root)
  const text = readIfExists(resolve(root, MANIFEST_PATH))
  const ledger = text === null ? null : parseLegacyLedger(text)
  // A manifest neither version reads stops the run before anything is written.
  if (recorded !== null && 'error' in recorded && ledger === null) return fail(recorded.error)
  const current = recorded !== null && !('error' in recorded) ? recorded.manifest : undefined
  // No --root: the roots the 3.x manifest records; with no such manifest (a 2.x one, or `.basalt/`
  // gone) the ones `package.json` declared for 2.x; else the root.
  if (!argv.some((arg) => /^--root(=|$)/.test(arg))) {
    const roots =
      current === undefined ? legacyRoots(root) : recordedRoots(current, parsed.args.profile)
    if (current === undefined && roots.length > 0) {
      say(`roots from package.json basalt.roots: ${roots.join(', ')}`)
    }
    if (roots.length > 0) {
      parsed = parseInit([...argv, ...roots.flatMap((r) => ['--root', r])])
      if ('error' in parsed) return fail(parsed.error)
    }
  }
  const app = appDirRoot(root, parsed.args.roots)
  if (app !== undefined) {
    return fail(
      `${app} holds a Vite config or index.html, so it is the app, not its source: use ${app}/src`,
    )
  }
  // No --extra: at a profile that takes a series file, the recorded one, else the conventional one.
  const conventional = defaultExtra(parsed.args.profile, parsed.args.roots)
  const namesOut = argv.some((arg) => /^--tokens-out(=|$)/.test(arg))
  const args: Args = {
    ...inheritSheet(parsed.args, current, namesOut),
    extra:
      parsed.args.extra ??
      (conventional === undefined ? undefined : (current?.extra ?? conventional)),
  }
  const ctx: Ctx = {
    root,
    args,
    pkgRoot: deps.pkgRoot ?? packageRoot(),
    run: args.noInstall ? undefined : (deps.run ?? spawnRun),
    cargo: deps.cargo ?? spawnCargo,
    problems: [],
    todo: [],
    previousRoots: current?.roots ?? {},
    bunLint: bunLints(deps.bunVersion === undefined ? bunVersion() : deps.bunVersion),
  }
  // Refused before the first write: a run that stops halfway leaves a tree no step finishes.
  const declaring = Object.fromEntries(args.roots.map((r) => [r, args.profile]))
  const blocked = undeclaredInstall(root, { roots: { ...current?.roots, ...declaring } })
  if (blocked !== null) return fail(`${blocked} Nothing was written.`)
  const refused = tauriRefusal(ctx)
  if (refused !== null) return fail(`${refused} Nothing was written.`)
  forgetWritten()
  seedSeries(ctx)

  if (!generateTokens(ctx)) return fail('a token output could not be generated (see above)')
  // A sibling install registers no hook at the repo root: its `check-v3` holds the line.
  const sibling = isSiblingApp(root)
  const bases = sibling ? [root, findRepoRoot(root)] : [root]
  const agentsAt = [AGENTS_FILE, ...[args.agents, current?.agents].filter((a) => a !== undefined)]
  const before = agentFiles(bases, agentsAt)
  // Before the manifest is written over the 2.x ledger it reads.
  try {
    retireLegacy(ctx, ledger, current?.managed ?? {})
  } catch (error) {
    return fail((error as Error).message)
  }
  const declared = declareManifest(ctx, ledger !== null)
  if (declared !== null) return fail(declared.error)
  if (ledger !== null) say(`${MANIFEST_PATH}: the 2.x manifest is now the 3.x one`)

  for (const step of [
    installPeers,
    placeManaged,
    seedBudgetFile,
    wireFormatterAndLint,
    seedDesign,
    placeRouterSeeds,
    dropStockAssets,
    placeViewportMeta,
    wireApp,
    placeTauri,
    wireBuildScript,
    wireLintScript,
    wireFormatScript,
    wireCheckScript,
    seedTestLane,
  ]) {
    try {
      step(ctx)
    } catch (error) {
      ctx.problems.push((error as Error).message)
    }
  }

  if (ctx.routerPlugin === true && !args.noInstall) {
    const app = resolveAppDir(root)
    if (!('error' in app)) {
      const failure = await (deps.routeTree ?? generateRouteTree)(app.dir)
      if (failure === null) say('wrote src/routeTree.gen.ts, the first route tree')
      else ctx.todo.push(`run \`vite build\` once to write src/routeTree.gen.ts (${failure})`)
    }
  }

  try {
    formatWritten(ctx)
  } catch (error) {
    ctx.problems.push((error as Error).message)
  }

  if (sibling) skipPlacements()
  for (const line of ctx.todo) console.log(`to do: ${line}`)
  console.log('')
  if (args.noInstall) {
    console.log(
      'doctor not run (--no-install): once the peers are installed, run `basalt-ui doctor`.',
    )
  } else {
    await (deps.doctor ?? ((dir) => doctor(dir)))(root)
  }
  console.log(
    args.profile === 'site'
      ? 'next: the agent continues with the basalt-site skill: fix each line doctor printed, then run doctor again until it passes.'
      : args.profile === 'tokens'
        ? // A tokens install gets no skill: the playbook is the packaged one.
          'next: the agent reads node_modules/basalt-ui/agent/skills/basalt-app/references/setup.md: fix each line doctor printed, then run doctor again until it passes.'
        : 'next: the agent continues with the basalt-app skill (references/setup.md): fix each line doctor printed, then run doctor again until it passes.',
  )
  const written = readManifest(root)
  const placedBy =
    written !== null && 'manifest' in written ? siblingOf(root, written.manifest) : null
  const note = sessionNote(
    before,
    bases,
    agentsAt,
    placedBy === null ? undefined : ownedBy(root, placedBy.prefix),
  )
  if (note !== null) console.log(`\n${note}`)
  if (ctx.problems.length === 0) return 0
  for (const problem of ctx.problems) console.error(`✖ basalt-ui init: ${problem}`)
  return 1
}
