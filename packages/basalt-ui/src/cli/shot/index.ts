/**
 * `basalt-ui shot <route…> (--base <url> | --dist <dir>) --out <fresh dir> [--states <list>]` —
 * render routes in a real browser at the manifest's viewports and write `board.html`,
 * `metrics.json` and `png/*` for a design round. `basalt-ui shot detect` reads that dir back
 * without a browser (`./detect`).
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { parseArgs } from 'node:util'

import { readManifest, scopeKind } from '../manifest'
import type { ManifestState } from '../manifest'
import { buildBoard } from './board'
import { capture } from './capture'
import { detect } from './detect'
import { installLine, launchLine, ShotError, resolvePlaywright, withBrowser } from './playwright'
import type { Playwright, PlaywrightResolver } from './playwright'
import {
  apiProxy,
  parseApi,
  parseCookies,
  parseExpected,
  parseHeaders,
  parseStorage,
} from './real-data'
import type { ApiRoute, Pair, Source } from './real-data'
import { assertRoutesBuilt, serveDist } from './serve'
import {
  DEFAULT_VIEWPORTS,
  LAST_SHOT,
  PROFILE_VIEWPORTS,
  SCHEMES,
  SHOT_BOARD,
  SHOT_METRICS,
  STATES,
  parseViewport,
} from './types'
import type { ShotMetrics, ShotState, ViewportSpec } from './types'

const USAGE_LINE =
  'usage: basalt-ui shot <route…> (--base <url> | --dist <dir>) --out <fresh dir> [--states <list>] [--local-storage k=@env:X] [--api /p=origin] [--header n=@env:X] [--cookie n=@env:X] [--expect-status 401] [--api-allow-writes] [--wait <ms|networkidle>] [--auto-anchors] [--landing </,/route>] [--film] [--profile app [--own-states]]'

export type ShotDeps = {
  resolve?: PlaywrightResolver
  /** Replaces the browser run (tests): returns what `capture` would. */
  capture?: typeof capture
  /** Chrome switches a caller adds to the launch (`make bench` caps what a heavy page holds in memory). */
  chromeArgs?: readonly string[]
  now?: () => Date
  log?: (line: string) => void
}

export type ShotArgs = {
  routes: string[]
  base?: string
  dist?: string
  out: string
  states: ShotState[]
  /** The manifest's `viewports` (a desktop-only app declares no phone), else the defaults. */
  viewports: ViewportSpec[]
  /** Resolved secrets: held for the browser only, never written anywhere. */
  localStorage: Pair[]
  api: ApiRoute[]
  headers: Pair[]
  /** Cookies the browser holds for the app origin: held for the browser only, never written anywhere. */
  cookies: Pair[]
  /** Statuses of proxied calls that are the page's intended state (a lock screen's 401), not a data problem. */
  expectStatus: number[]
  /** Extra settle in ms after the anchors render. */
  wait: number
  /** `--wait networkidle`: also wait, best effort, for the network to go idle. */
  networkIdle: boolean
  /**
   * The root the command runs under is a `site` (`scopeKind`): read by the content rubric, anchored as content.
   * `detect`: it covers a site beside an app, so each served page says which it is.
   */
  site: boolean | 'detect'
  allowWrites: boolean
  autoAnchors: boolean
  /** `--film`: record frames of each selling route with motion on. */
  film: boolean
  /** `--profile app`: each manifest state drawn against another, by address; absent without a paired state. */
  pairs?: NonNullable<ShotMetrics['pairs']>
  /** `--landing`'s routes; absent: `capture` takes `/` where it reads as a content site's page. */
  landing?: string[]
}

/** The manifest at or above `cwd` as read (a parse error included; null when none exists up to the root), and its directory. */
function manifestAbove(cwd: string): { dir: string; read: ReturnType<typeof readManifest> } {
  for (let dir = resolve(cwd); ; dir = dirname(dir)) {
    const read = readManifest(dir)
    if (read || dirname(dir) === dir) return { dir, read }
  }
}

/** What the root `cwd` runs under holds, in the manifest at or above it (`scopeKind`): `detect` for both kinds. */
export function manifestSite(cwd: string): ShotArgs['site'] {
  const { dir, read } = manifestAbove(cwd)
  if (read === null || !('manifest' in read)) return false
  const kind = scopeKind(read.manifest, relative(dir, resolve(cwd)).split(sep).join('/'))
  return kind === 'mixed' ? 'detect' : kind === 'site'
}

/** The viewports `.basalt/manifest.json` declares at or above `cwd`; the defaults when it declares none. */
export function manifestViewports(cwd: string): ViewportSpec[] {
  const { read } = manifestAbove(cwd)
  const declared = read && 'manifest' in read ? read.manifest.viewports : []
  const specs = (declared.length ? declared : DEFAULT_VIEWPORTS).map(
    (v) => [v, parseViewport(v)] as const,
  )
  const bad = specs.find(([, spec]) => !spec)
  if (bad) throw new ShotError(`manifest viewport '${bad[0]}' is not <width>x<height>`)
  return specs.map(([, spec]) => spec as ViewportSpec)
}

/** The `words` numbers of the manifest at or above `cwd`; a manifest that fails to parse is said, never read as none. */
function manifestWords(
  cwd: string,
  log: (line: string) => void,
): Record<string, number> | undefined {
  const { read } = manifestAbove(cwd)
  if (read && 'error' in read)
    log(`[shot] manifest not read, its word numbers are not held: ${read.error}`)
  return read && 'manifest' in read ? read.manifest.words : undefined
}

/**
 * The named states `.basalt/manifest.json` declares at or above `cwd`; none when it declares none or
 * there is no manifest. A manifest that fails to parse is refused, so a bad state is never dropped silently.
 */
function profileStates(cwd: string): Record<string, ManifestState> {
  const { read } = manifestAbove(cwd)
  if (read && 'error' in read)
    throw new ShotError(`--profile app reads the manifest: ${read.error}`)
  return read?.manifest.states ?? {}
}

/** An address without its query and hash. */
const pathOf = (address: string): string => address.replace(/[?#].*$/, '')

/** Parses argv; throws `ShotError` with the one-line reason. */
export function parseShotArgs(
  flags: readonly string[],
  src: Source = { env: process.env, cwd: process.cwd() },
): ShotArgs {
  const fail = (why: string): never => {
    throw new ShotError(`${why}\n${USAGE_LINE}`)
  }
  let parsed
  try {
    parsed = parseArgs({
      args: [...flags],
      allowPositionals: true,
      options: {
        base: { type: 'string' },
        dist: { type: 'string' },
        out: { type: 'string' },
        states: { type: 'string' },
        'local-storage': { type: 'string', multiple: true },
        api: { type: 'string', multiple: true },
        header: { type: 'string', multiple: true },
        cookie: { type: 'string', multiple: true },
        'expect-status': { type: 'string', multiple: true },
        wait: { type: 'string' },
        'auto-anchors': { type: 'boolean' },
        landing: { type: 'string' },
        profile: { type: 'string' },
        'own-states': { type: 'boolean' },
        film: { type: 'boolean' },
        'api-allow-writes': { type: 'boolean' },
      },
    })
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error))
  }
  const { values, positionals } = parsed
  if (values.base) sanitizeBase(values.base)
  if (positionals.length === 0) fail('no route given.')
  const bad = positionals.find((r) => !r.startsWith('/'))
  if (bad) fail(`route '${bad}' must start with '/'.`)
  const spaced = positionals.find((r) => /\s/.test(r))
  if (spaced)
    fail(
      `route '${spaced}' contains whitespace: pass each route as its own argument (zsh does not word-split $ROUTES; use \${=ROUTES} or an array).`,
    )
  const landing = values.landing
    ?.split(',')
    .map((r) => r.trim())
    .filter(Boolean)
  const stray = landing?.find((r) => !positionals.includes(r))
  if (stray) fail(`--landing route '${stray}' is not one of the shot routes.`)
  if (Boolean(values.base) === Boolean(values.dist))
    fail('pass exactly one of --base <url> or --dist <dir>.')
  const out =
    values.out ??
    fail(
      '--out <dir> is required: every round writes to a fresh directory that does not exist yet.',
    )
  const states = values.states
    ? values.states
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [...STATES]
  const unknown = states.find((s) => !(STATES as readonly string[]).includes(s))
  if (unknown) throw new ShotError(`unknown state '${unknown}'. Known: ${STATES.join(', ')}`)
  if (values.profile !== undefined && values.profile !== 'app')
    throw new ShotError(`unknown profile '${values.profile}'. Known: app`)
  const own = values['own-states'] ?? false
  if (own && !values.profile) fail('--own-states needs --profile app.')
  const declared = values.profile ? profileStates(src.cwd) : {}
  const paths = new Set(positionals.map(pathOf))
  const named = own
    ? Object.fromEntries(
        Object.entries(declared).filter(([, state]) => paths.has(pathOf(state.address))),
      )
    : declared
  const site = manifestSite(src.cwd)
  if (values.profile && site === true) fail('--profile app is for an app root.')
  const stateRoutes = [...new Set(Object.values(named).map((s) => s.address))].filter(
    (address) => !positionals.includes(address),
  )
  const pairs = Object.entries(named).flatMap(([name, { address, from }]) => {
    const against = from !== undefined && Object.hasOwn(named, from) ? named[from] : undefined
    return against ? [{ name, route: address, from: against.address }] : []
  })
  const headers = values.header?.length ?? 0
  const cookies = values.cookie?.length ?? 0
  const secrets = headers + cookies + (values['local-storage']?.length ?? 0) > 0
  const api = parseApi(values.api ?? [], secrets)
  if (api.length > 0 && !values.dist) fail('--api needs --dist (it proxies the static server).')
  if (headers > 0 && new Set(api.map((r) => r.origin)).size > 1)
    fail('--header goes to every --api origin; it is refused when --api names more than one.')
  if (headers > 0 && api.length === 0) fail('--header is sent on --api requests only; pass --api.')
  const expectStatus = parseExpected(values['expect-status'] ?? [])
  if (expectStatus.length > 0 && api.length === 0)
    fail('--expect-status reads --api calls only; pass --api.')
  if (cookies > 0 && values.base) {
    const url = new URL(values.base)
    if (url.protocol !== 'https:' && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))
      fail('--cookie goes to the app origin: with --base it must be https (loopback excepted).')
  }
  const wait = values.wait ?? '0'
  if (wait !== 'networkidle' && !/^\d+$/.test(wait))
    fail("--wait takes milliseconds or 'networkidle'.")
  return {
    routes: [...positionals, ...stateRoutes],
    viewports: values.profile
      ? PROFILE_VIEWPORTS.flatMap((v) => parseViewport(v) ?? [])
      : manifestViewports(src.cwd),
    localStorage: parseStorage(values['local-storage'] ?? [], src),
    api,
    headers: parseHeaders(values.header ?? [], src),
    cookies: parseCookies(values.cookie ?? [], src),
    expectStatus,
    wait: wait === 'networkidle' ? 0 : Number(wait),
    networkIdle: wait === 'networkidle',
    site,
    ...(pairs.length > 0 && { pairs }),
    allowWrites: values['api-allow-writes'] ?? false,
    autoAnchors: values['auto-anchors'] ?? false,
    film: values.film ?? false,
    ...(landing && { landing }),
    ...(values.base ? { base: values.base.replace(/\/+$/, '') } : {}),
    ...(values.dist ? { dist: values.dist } : {}),
    out,
    states: STATES.filter((s) => states.includes(s)),
  }
}

/** Validates `out` WITHOUT touching it and returns its absolute path: inside the project, outside `.git`/`node_modules`, and not there yet. */
export function planOut(cwd: string, out: string): string {
  const dir = resolve(cwd, out)
  const rel = relative(cwd, dir)
  const refuse = (why: string): never => {
    throw new ShotError(`--out ${out} ${why}`)
  }
  if (rel === '' || rel === '..' || rel.startsWith(`..${sep}`) || resolve(rel) === rel)
    refuse(`must be a directory inside the project (${cwd}; in a monorepo, the app dir)`)
  if (rel.split(sep).some((part) => part === '.git' || part === 'node_modules'))
    refuse('is (or sits inside) a protected directory (.git, node_modules)')
  if (existsSync(dir))
    refuse('exists already: every round writes to a fresh directory (shots-2, shots-3, …)')
  return dir
}

/** `--base` as recorded: origin and path only, never credentials, query or fragment. */
export function sanitizeBase(base: string): string {
  try {
    const url = new URL(base)
    return `${url.origin}${url.pathname}`.replace(/\/+$/, '')
  } catch {
    throw new ShotError(`--base ${base} is not a URL`)
  }
}

/** `.basalt/last-shot.json`: the latest round's time, out dir, number and successful shots: the reviewer, `detect` and doctor's stale-board notice read it. */
function writeLast(cwd: string, out: string, at: Date, ok: number): void {
  const file = join(cwd, LAST_SHOT)
  let round = 1
  try {
    round += Number((JSON.parse(readFileSync(file, 'utf8')) as { round?: unknown }).round) || 0
  } catch {
    // No round recorded yet: this is the first.
  }
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify({ at: at.toISOString(), out, round, ok }, null, 2) + '\n')
}

/** One handler for SIGINT/SIGTERM: runs every stop (browser kill, server stop), then exits. */
function exitOnSignal(stops: readonly (() => unknown)[]): () => void {
  const exitWith = (code: number) => (): void => {
    void Promise.allSettled(stops.map((stop) => stop())).finally(() => process.exit(code))
  }
  const [onInt, onTerm] = [exitWith(130), exitWith(143)]
  // The Bun/Node typings disagree on the signal overloads; the events are plain EventEmitter ones.
  const events: NodeJS.EventEmitter = process
  events.once('SIGINT', onInt)
  events.once('SIGTERM', onTerm)
  return () => {
    events.removeListener('SIGINT', onInt)
    events.removeListener('SIGTERM', onTerm)
  }
}

export async function shot(
  flags: readonly string[],
  cwd: string,
  deps: ShotDeps = {},
): Promise<number> {
  if (flags[0] === 'detect') return detect(flags.slice(1), cwd, deps)
  const log = deps.log ?? ((line: string) => console.log(line))
  const stops: (() => unknown)[] = []
  const uninstall = exitOnSignal(stops)
  let server: Awaited<ReturnType<typeof serveDist>> | null = null
  try {
    const args = parseShotArgs(flags, { env: process.env, cwd })
    const outDir = planOut(cwd, args.out)
    const pw: Playwright | null = (deps.resolve ?? resolvePlaywright)(cwd)
    if (!pw) throw new ShotError(installLine(cwd))
    const now = (deps.now ?? (() => new Date()))()
    const proxy =
      args.api.length > 0
        ? apiProxy(args.api, args.headers, {
            log,
            allowWrites: args.allowWrites,
            expect: args.expectStatus,
          })
        : null
    // A site's pages are static files: a route with none fails by name, never shoots the home page.
    const spa = args.site !== true
    if (args.dist && !spa) assertRoutesBuilt(resolve(cwd, args.dist), args.dist, args.routes)
    server = args.dist ? await serveDist(resolve(cwd, args.dist), proxy?.handle, { spa }) : null
    if (server) stops.push(server.stop)
    const base = server?.origin ?? args.base ?? ''
    // The browser is up BEFORE the out dir exists: a failed launch leaves nothing behind.
    const result = await withBrowser(
      pw,
      (browser) => {
        mkdirSync(join(outDir, 'png'), { recursive: true })
        writeFileSync(join(outDir, '.gitignore'), '*\n')
        return (deps.capture ?? capture)({
          browser,
          base,
          routes: args.routes,
          viewports: args.viewports,
          states: args.states,
          pngDir: join(outDir, 'png'),
          localStorage: args.localStorage,
          cookies: args.cookies,
          wait: args.wait,
          networkIdle: args.networkIdle,
          site: args.site,
          autoAnchors: args.autoAnchors,
          ...(args.landing && { landing: args.landing }),
          ...(args.film && { filmDir: join(outDir, 'film') }),
          ...(proxy && { apiProblems: proxy.drain, apiStopCaching: proxy.stopCaching }),
          log,
        })
      },
      { stops, install: launchLine(cwd), args: deps.chromeArgs ?? [] },
    ).catch((error: unknown) => {
      rmSync(outDir, { recursive: true, force: true })
      throw error
    })
    const wordBudgets = manifestWords(cwd, log)
    const metrics: ShotMetrics = {
      version: 1,
      generatedAt: now.toISOString(),
      base: sanitizeBase(base),
      routes: args.routes,
      viewports: args.viewports.map((v) => v.label),
      schemes: [...SCHEMES],
      states: args.states,
      ...(args.pairs && { pairs: args.pairs }),
      ...(wordBudgets && { wordBudgets }),
      ...(args.site === true && { rubric: 'content' as const }),
      ...result,
    }
    writeFileSync(join(outDir, SHOT_METRICS), JSON.stringify(metrics, null, 2) + '\n')
    writeFileSync(join(outDir, SHOT_BOARD), buildBoard(metrics))
    const count = (status: string): number => result.shots.filter((s) => s.status === status).length
    writeLast(cwd, relative(cwd, outDir).split(sep).join('/'), now, count('ok'))
    const absent = count('absent') ? `${count('absent')} absent, ` : ''
    log(
      `[shot] ${count('ok')} shots, ${count('not-declared')} not declared, ${absent}${count('skipped')} skipped, ${count('error')} failed → ${relative(cwd, outDir)}/board.html`,
    )
    if (count('error') > 0) {
      console.error(`basalt-ui shot: ${count('error')} shot(s) failed; see board.html`)
      return 1
    }
    return count('ok') === 0 ? 1 : 0
  } catch (error) {
    if (!(error instanceof ShotError)) throw error
    console.error(error.message)
    return 1
  } finally {
    server?.stop()
    uninstall()
  }
}

export { openContext } from './capture'
export { withBrowser } from './playwright'
export { serveDist } from './serve'
export { VIEWPORT_SPECS } from './types'
