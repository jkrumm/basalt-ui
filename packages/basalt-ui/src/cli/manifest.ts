/**
 * The v3 consumer manifest, `.basalt/manifest.json` (docs/v3/ARCHITECTURE.md section 2): the one
 * reader and writer. A leaf module, so sync, init, doctor and eject can all depend on it.
 * `managed` is the E1 ledger: sha256 of the raw bytes `sync` last wrote per managed agent file.
 * The file carries `format`: a file without one is format 0, a newer one is refused, and `sync`
 * rewrites an older one through `MIGRATIONS` (one step per format, each a pure function of the raw
 * object), so a later release can change a key's shape and every install follows on its next sync.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

import { isHarness } from './harness'
import type { Harness } from './harness'
import { parseLegacyLedger } from './legacy-2x'

export const MANIFEST_PATH = '.basalt/manifest.json'
export const PROFILES = ['tokens', 'site', 'bridge', 'parts', 'app'] as const
export type Profile = (typeof PROFILES)[number]

/** Where the block and the design record live unless the manifest says otherwise. */
export const AGENTS_FILE = 'AGENTS.md'
export const DESIGN_FILE = 'DESIGN.md'
/** The block's sentence on a defect in basalt-ui when the manifest sets no `report`. */
export const DEFAULT_REPORT =
  'send it with a minimal reproduction (file, command, output) to the tracker in `bugs.url` of `node_modules/basalt-ui/package.json`.'

/** The file the block is spliced into, relative to the install root. */
export const agentsPath = (manifest: Pick<Manifest, 'agents'>): string =>
  manifest.agents ?? AGENTS_FILE
/** The design record, relative to the install root. */
export const designPath = (manifest: Pick<Manifest, 'design'>): string =>
  manifest.design ?? DESIGN_FILE

/**
 * Whether every root that takes code is a `site`: the declared roots above `tokens` (a token sheet beside a site does not
 * make it an app), else the manifest's own profile. The one reading sync, doctor and shot share.
 */
export function isSiteManifest(manifest: Pick<Manifest, 'profile' | 'roots'>): boolean {
  const declared = Object.values(manifest.roots).filter((profile) => profile !== 'tokens')
  return (declared.length > 0 ? declared : [manifest.profile]).every(
    (profile) => profile === 'site',
  )
}

/**
 * The profiles the directory at `scope` (relative to the manifest's, `''` for its own) holds: those of the roots under
 * it, else of the deepest root above it, else the manifest's own.
 */
export function profilesAt(
  manifest: Pick<Manifest, 'profile' | 'roots'>,
  scope: string,
): Profile[] {
  const roots = Object.entries(manifest.roots).map(
    ([root, profile]) => [cleanRoot(root).replace(/^\.$/, ''), profile] as const,
  )
  const under = roots.filter(([root]) => within(root, scope))
  const above = roots
    .filter(([root]) => within(scope, root))
    .toSorted(([a], [b]) => b.length - a.length)
  const owners = under.length > 0 ? under : above.slice(0, 1)
  return owners.length > 0 ? owners.map(([, profile]) => profile) : [manifest.profile]
}

/**
 * What the directory at `scope` (relative to the manifest's, `''` for its own) holds: the roots under it, else the
 * deepest root above it, else the profile. `mixed` when it covers a site beside a root that is not one.
 */
export function scopeKind(
  manifest: Pick<Manifest, 'profile' | 'roots'>,
  scope: string,
): 'site' | 'app' | 'mixed' {
  const code = Object.entries(manifest.roots).filter(([, profile]) => profile !== 'tokens')
  const profiles = profilesAt({ profile: manifest.profile, roots: Object.fromEntries(code) }, scope)
  if (profiles.every((profile) => profile === 'site')) return 'site'
  return profiles.includes('site') ? 'mixed' : 'app'
}

/** One committed `tokens:css` output and its flags; `scope: 'page'` keeps a css sheet out of an Astro site's `sources.css`. */
export type TokenOutput = { out: string; format: 'css' | 'json'; flags: string[]; scope?: 'page' }

/** One named state: a URL address, and the state it is drawn against (a key of `states`). */
export type ManifestState = { address: string; from?: string }

export type Manifest = {
  profile: Profile
  /** The basalt-ui version `sync` last ran at. */
  version: string
  /** Source root (relative to the install root) -> its declared profile. */
  roots: Record<string, Profile>
  ejected: Record<string, Record<string, unknown>>
  /** Managed file path -> sha256 of the raw bytes `sync` last wrote. */
  managed: Record<string, string>
  deepRender: string[]
  authoredContent: string[]
  viewports: string[]
  /**
   * Named states of the app that a URL reaches (`/room?panel=open`), for `shot --profile app`: each
   * address is shot as a route, and a state with a `from` is paired with that state in metrics.json.
   */
  states?: Record<string, ManifestState>
  /**
   * Per route, the words its first window may hold before `shot detect` notes it (450 when unnamed).
   * The app's to edit.
   */
  words?: Record<string, number>
  classPrefixes?: string[]
  /**
   * The languages the app ships, BCP 47 tags, the source language first. Two or more turn on the
   * literal-text guards (`react/jsx-no-literals`, `basalt/label-literal`) and `doctor`'s check that
   * every language's catalogue is complete.
   */
  locales?: string[]
  /**
   * Languages of `locales`, never the source one, whose catalogue is still being translated: the app
   * ships them and its catalogue tool falls back to the source language, so `doctor` requires their
   * catalogue files but not every message in them.
   */
  partialLocales?: string[]
  /**
   * Where a language's message catalogues live, relative to the install root: paths with
   * `{locale}`, where `*` stands for one directory or file name. Absent reads as
   * `src/locales/{locale}.po`.
   */
  catalogs?: string[]
  /**
   * Directories (relative to the install root) that draw their own surface, a game table or a
   * seating plan: `primitive-bypass` lets positioned geometry and hand-drawn marks through there,
   * and stylelint lets status, chart and brand color paint a surface, `color-mix` run over the app's own
   * custom properties, and a grid track, an inset and a shadow take lengths.
   */
  bespoke?: string[]
  /**
   * Paths (relative to the install root: a directory or one file, no glob) inside a `site` root whose
   * pages sell. Absent: none declared.
   */
  marketing?: string[]
  /**
   * A `site` root's words modules (globs relative to the install root, each naming `.ts` files): a
   * site keeps a language's words in a module instead of a message catalogue, so the literal-text
   * guards are off in them. Pages and parts stay checked.
   */
  wordModules?: string[]
  /** The agent harnesses the layer is placed for; absent reads as Claude Code alone, `[]` places none. */
  harnesses?: Harness[]
  /** `false` wires no edit hook in any harness; absent is true. */
  hook?: boolean
  tokens: TokenOutput[]
  /** The `--extra` file `tokens:css` reads. */
  extra?: string
  /**
   * Where the managed block lives, relative to the install root: the AGENTS file of the app this
   * install serves (`apps/console/AGENTS.md`), so the repo's root file stays about the repo.
   * Absent reads as `AGENTS.md`.
   */
  agents?: string
  /**
   * Where the design record lives, relative to the install root (`apps/console/DESIGN.md`): `doctor`
   * reads it there, `init` seeds it there and the block names it. Absent reads as `DESIGN.md`.
   */
  design?: string
  /**
   * The block's one sentence on a defect in basalt-ui (where to send it): a repo whose agents file
   * issues through another channel names it here. Absent reads as `DEFAULT_REPORT`.
   */
  report?: string
  /** A sibling install's name prefix for its repo-root rules and skills (`basalt-v3-`, `basalt-v3-<dir>-`). */
  sibling?: string
  /** Fields this version does not know, kept so a newer manifest survives an older `sync`. */
  rest: Record<string, unknown>
}

/** The format this version writes. */
export const MANIFEST_FORMAT = 1

/** `MIGRATIONS[n]` lifts a raw format-n manifest to format n + 1. 0 -> 1 only adds the field. */
const MIGRATIONS: readonly ((raw: Record<string, unknown>) => Record<string, unknown>)[] = [
  (raw) => raw,
]

/** `format` is the one the file was written in; `manifest` is already lifted to the current one. */
export type ManifestRead = { manifest: Manifest; format: number } | { error: string }

/**
 * The keys the CLI writes: `init`, `sync` and `eject` own them, and the pre-edit guard refuses a
 * hand edit that changes one. Every other key is the consumer's to edit: `profile`, `roots`,
 * `locales`, `partialLocales`, `catalogs`, `wordModules`, `bespoke`, `marketing`, `deepRender`, `authoredContent`, `viewports`, `states`, `words`, `classPrefixes`, `harnesses`, `hook`,
 * `agents`, `design`, `report`, `tokens`, `extra`.
 */
export const CLI_OWNED_KEYS = ['format', 'version', 'managed', 'ejected', 'sibling'] as const

const LISTS = [
  'deepRender',
  'authoredContent',
  'viewports',
  'classPrefixes',
  'bespoke',
  'marketing',
] as const
const KNOWN = [
  'format',
  'profile',
  'version',
  'roots',
  'ejected',
  'managed',
  'tokens',
  'extra',
  'sibling',
  'agents',
  'design',
  'report',
  'harnesses',
  'hook',
  'locales',
  'partialLocales',
  'catalogs',
  'wordModules',
  'states',
  'words',
  ...LISTS,
]

/** The keys a hand edit may change: every known one the CLI does not write. */
export const CONSUMER_KEYS = KNOWN.filter(
  (key) => !(CLI_OWNED_KEYS as readonly string[]).includes(key),
)

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
/** A well-formed BCP 47 tag (`en`, `de-CH`, `zh-Hans`). */
export const isLocaleTag = (tag: string): boolean => {
  try {
    return Intl.getCanonicalLocales(tag).length === 1
  } catch {
    return false
  }
}
export const isCatalogPattern = (pattern: string): boolean =>
  pattern.includes('{locale}') && !/^([/\\]|[a-zA-Z]:)/.test(pattern) && !/\n|\r/.test(pattern)
const isProfile = (v: unknown): v is Profile => PROFILES.includes(v as Profile)
const isStrings = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((s) => typeof s === 'string')
const isRelative = (root: string): boolean =>
  root !== '' &&
  !/^([/\\]|[a-zA-Z]:)/.test(root) &&
  !/\n|\r/.test(root) &&
  !root.split('/').includes('..')
/** A markdown file below the install root: relative, no glob, not a directory. */
export const isMarkdownFile = (path: string): boolean =>
  isRelative(path) && !path.startsWith('./') && /\.md$/i.test(path) && !/[*?[\]{}]/.test(path)
/** The root (`.`, `./.`) would waive the whole project: a bespoke surface is one named directory, no glob. */
const isBespokeDir = (dir: string): boolean =>
  isRelative(dir) &&
  dir.split('/').some((segment) => segment !== '' && segment !== '.') &&
  !/[*?[\]{}]/.test(dir)
/** A declared root as a clean relative path (`./src/` -> `src`, the root itself -> `.`). */
export const cleanRoot = (raw: string): string =>
  raw.replace(/^(?:\.\/)+/, '').replace(/\/+$/, '') || '.'

const within = (path: string, root: string): boolean =>
  root === '' || path === root || path.startsWith(`${root}/`)

/** `roots` as the paths the preset lints (`cleanRoot`), the install root as `''`. */
const declaredRoots = (roots: Manifest['roots']) =>
  Object.entries(roots).map(([root, of]) => [cleanRoot(root).replace(/^\.$/, ''), of] as const)

/** The profile of the innermost declared root that holds `path`; with no roots, the manifest's. */
const ownerOf = (path: string, declared: ReturnType<typeof declaredRoots>, profile: Profile) =>
  declared.length === 0
    ? profile
    : declared
        .filter(([root]) => within(path, root))
        .toSorted(([a], [b]) => b.length - a.length)[0]?.[1]

/**
 * A words module glob: `.ts` files only, so no markup is ever waived, below a root declared `site`
 * with no other profile nested under the directory the glob starts in. An `app` root keeps its
 * words in a message catalogue.
 */
function isWordModule(glob: string, profile: Profile, roots: Manifest['roots']): boolean {
  if (!isRelative(glob) || /^(?:\.\/|!)/.test(glob) || !/\.[cm]?ts$/.test(glob)) return false
  const segments = glob.split('/')
  if (segments.some((segment) => segment === '' || segment === '.')) return false
  const wild = segments.findIndex((segment) => /[*?[\]{}]/.test(segment))
  const dir = segments.slice(0, wild === -1 ? -1 : wild).join('/')
  const declared = declaredRoots(roots)
  return (
    ownerOf(dir, declared, profile) === 'site' &&
    declared.every(([root, of]) => of === 'site' || !within(root, dir))
  )
}
const isTokenOutput = (v: unknown): v is TokenOutput =>
  isRecord(v) &&
  typeof v['out'] === 'string' &&
  (v['format'] === 'css' || v['format'] === 'json') &&
  isStrings(v['flags']) &&
  (v['scope'] === undefined || v['scope'] === 'page')

/** `--flag=value` as two tokens: how `tokens:css` reads an argv (a negative `--vibrancy` needs the `=` form). */
export const splitFlags = (argv: readonly string[]): string[] =>
  argv.flatMap((a) =>
    /^--[a-z-]+=/.test(a) ? [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a],
  )

/** The `--format` a row's flags name. */
function flagFormat(flags: readonly string[]): string | undefined {
  const split = splitFlags(flags)
  const at = split.indexOf('--format')
  return at === -1 ? undefined : split[at + 1]
}

/**
 * The argv a token row renders with. A `json` row takes `--format json` unless its flags name a format
 * (`parseManifest` refuses a row whose flags name another); css is `tokens:css`'s default, and a css row
 * takes no `--format`, since `--extra` refuses one.
 */
export function tokenArgv(entry: TokenOutput): string[] {
  const needsFormat = entry.format === 'json' && flagFormat(entry.flags) === undefined
  return needsFormat ? [...entry.flags, '--format', 'json'] : [...entry.flags]
}

/** `states` as a reason it is refused (naming the key), or null: names of lower-case letters, digits and hyphens, URL addresses, a `from` that names another state. */
function checkStates(states: unknown): string | null {
  if (!isRecord(states)) return '`states` must map a state name to { address, from? }'
  for (const [name, entry] of Object.entries(states)) {
    const key = `states.${name}`
    if (!/^[a-z0-9-]+$/.test(name)) {
      return `\`${key}\`: a state name is lower-case letters, digits and hyphens`
    }
    if (!isRecord(entry) || Object.keys(entry).some((k) => k !== 'address' && k !== 'from')) {
      return `\`${key}\` must be { address, from? }`
    }
    const { address, from } = entry
    if (
      typeof address !== 'string' ||
      !address.startsWith('/') ||
      address.startsWith('//') ||
      /\s/.test(address)
    ) {
      return `\`${key}.address\` must start with / (one slash, no spaces), like /room?panel=open`
    }
    if (
      from !== undefined &&
      !(typeof from === 'string' && from !== name && Object.hasOwn(states, from))
    ) {
      return `\`${key}.from\` must name another key of \`states\``
    }
  }
  return null
}

/** Parses manifest text; an `error` names the first thing wrong. */
export function parseManifest(text: string): ManifestRead {
  const bad = (why: string): ManifestRead => ({ error: `${MANIFEST_PATH}: ${why}` })
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return bad('not valid JSON')
  }
  if (!isRecord(parsed)) return bad('must be a JSON object')
  let raw = parsed
  const format = raw['format'] ?? 0
  if (!Number.isInteger(format) || (format as number) < 0) {
    return bad('`format` must be a non-negative integer')
  }
  if ((format as number) > MANIFEST_FORMAT) {
    return bad(
      `format ${String(format)} is newer than this basalt-ui reads (${MANIFEST_FORMAT}); upgrade basalt-ui`,
    )
  }
  for (const step of MIGRATIONS.slice(format as number, MANIFEST_FORMAT)) raw = step(raw)
  const {
    profile,
    version = '',
    roots = {},
    ejected = {},
    managed = {},
    tokens = [],
    extra,
    sibling,
    agents,
    design,
    report,
    harnesses,
    hook,
    locales,
    partialLocales,
    catalogs,
    wordModules,
    states,
    words,
  } = raw
  if (!isProfile(profile)) {
    const door = `run \`basalt-ui init --profile <${PROFILES.join('|')}>\``
    return bad(
      parseLegacyLedger(text) === null
        ? `declares no profile (${PROFILES.join(' | ')}): restore it, or delete the file and ${door}`
        : `is a 2.x manifest; ${door}, which reads it and writes the 3.x one (basalt-app setup: 2.x install)`,
    )
  }
  if (typeof version !== 'string') return bad('`version` must be a string')
  if (!isRecord(roots) || !Object.entries(roots).every(([r, p]) => isRelative(r) && isProfile(p))) {
    return bad('`roots` must map a relative directory to a profile')
  }
  if (!isRecord(ejected) || !Object.values(ejected).every(isRecord)) {
    return bad('`ejected` must map a name to an object')
  }
  if (
    !isRecord(managed) ||
    !Object.entries(managed).every(([path, d]) => isRelative(path) && typeof d === 'string')
  ) {
    return bad('`managed` must map a relative path to a sha256 string')
  }
  if (!Array.isArray(tokens) || !tokens.every(isTokenOutput)) {
    return bad(
      '`tokens` must be an array of { out, format: "css" | "json", flags: string[], scope?: "page" }',
    )
  }
  const clash = tokens.find((row) => {
    const named = flagFormat(row.flags)
    return named !== undefined && named !== row.format
  })
  if (clash !== undefined) {
    return bad(
      `\`tokens\` row ${clash.out} names --format ${flagFormat(clash.flags)} but its format is ${clash.format}: keep one`,
    )
  }
  const jsonExtra = tokens.find(
    (row) => row.format === 'json' && splitFlags(row.flags).includes('--extra'),
  )
  if (jsonExtra !== undefined) {
    return bad(`\`tokens\` row ${jsonExtra.out} is json and names --extra: the extra sheet is css`)
  }
  if (extra !== undefined && typeof extra !== 'string') return bad('`extra` must be a file path')
  if (
    sibling !== undefined &&
    (typeof sibling !== 'string' || !/^basalt-v3-[\w-]*$/.test(sibling))
  ) {
    return bad('`sibling` must be a name prefix starting `basalt-v3-`')
  }
  for (const [key, value] of [
    ['agents', agents],
    ['design', design],
  ] as const) {
    if (value !== undefined && !(typeof value === 'string' && isMarkdownFile(value))) {
      return bad(`\`${key}\` must be a relative path to a .md file below the install root`)
    }
  }
  if (report !== undefined && !(typeof report === 'string' && /^[^\n\r]+$/.test(report.trim()))) {
    return bad('`report` must be one line of text')
  }
  if (harnesses !== undefined && !(Array.isArray(harnesses) && harnesses.every(isHarness))) {
    return bad('`harnesses` must list claude-code, codex, opencode or pi')
  }
  if (hook !== undefined && typeof hook !== 'boolean') return bad('`hook` must be true or false')
  if (
    locales !== undefined &&
    !(isStrings(locales) && locales.every(isLocaleTag) && new Set(locales).size === locales.length)
  ) {
    return bad('`locales` must list distinct language tags (en, de, zh-Hans), the source one first')
  }
  if (
    partialLocales !== undefined &&
    !(
      isStrings(partialLocales) &&
      new Set(partialLocales).size === partialLocales.length &&
      partialLocales.every((tag) => ((locales ?? []) as string[]).indexOf(tag) > 0)
    )
  ) {
    return bad(
      '`partialLocales` must list distinct languages of `locales`, never the source (first) one',
    )
  }
  if (catalogs !== undefined && !(isStrings(catalogs) && catalogs.every(isCatalogPattern))) {
    return bad(
      '`catalogs` must list relative paths that name {locale}, like src/locales/{locale}.po',
    )
  }
  if (
    wordModules !== undefined &&
    !(
      isStrings(wordModules) &&
      wordModules.every((glob) => isWordModule(glob, profile, roots as Manifest['roots']))
    )
  ) {
    return bad(
      '`wordModules` must list `.ts` globs below a `site` root, like apps/site/src/strings.*.ts',
    )
  }
  const statesError = states === undefined ? null : checkStates(states)
  if (statesError !== null) return bad(statesError)
  if (
    words !== undefined &&
    !(
      isRecord(words) &&
      Object.entries(words).every(
        ([route, n]) => route.startsWith('/') && Number.isInteger(n) && (n as number) > 0,
      )
    )
  ) {
    return bad('`words` must map a route (/work) to a whole number of words above 0')
  }
  const lists = LISTS.map((key) => raw[key] ?? [])
  if (!lists.every(isStrings)) return bad(`${LISTS.join(', ')} must be arrays of strings`)
  if (!(lists[4] as string[]).every(isBespokeDir)) {
    return bad('`bespoke` must list relative directories below the root, without globs')
  }
  const marketing = lists[5] as string[]
  // One spelling for both checks: an inner `.` or empty segment would hide a nested root from `within`.
  const paths = marketing.map(cleanRoot)
  if (!marketing.every(isBespokeDir) || paths.some((path) => /(^|\/)\.?(\/|$)/.test(path))) {
    return bad('`marketing` must list relative paths below the root, without globs')
  }
  const declared = declaredRoots(roots as Manifest['roots'])
  if (!paths.every((path) => ownerOf(path, declared, profile) === 'site')) {
    return bad('`marketing` must lie inside a `site` root')
  }

  return {
    format: format as number,
    manifest: {
      profile,
      version,
      roots: roots as Manifest['roots'],
      ejected: ejected as Manifest['ejected'],
      managed: managed as Manifest['managed'],
      deepRender: lists[0] as string[],
      authoredContent: lists[1] as string[],
      viewports: lists[2] as string[],
      ...(states === undefined ? {} : { states: states as Record<string, ManifestState> }),
      ...(words === undefined ? {} : { words: words as Record<string, number> }),
      ...((lists[3] as string[]).length > 0 ? { classPrefixes: lists[3] as string[] } : {}),
      ...((lists[4] as string[]).length > 0 ? { bespoke: lists[4] as string[] } : {}),
      ...(marketing.length > 0 ? { marketing } : {}),
      ...(harnesses === undefined ? {} : { harnesses: [...new Set(harnesses as Harness[])] }),
      ...(hook === undefined ? {} : { hook }),
      ...(locales === undefined ? {} : { locales: locales as string[] }),
      ...(partialLocales === undefined ? {} : { partialLocales: partialLocales as string[] }),
      ...(catalogs === undefined ? {} : { catalogs: catalogs as string[] }),
      ...(wordModules === undefined ? {} : { wordModules: wordModules as string[] }),
      tokens,
      ...(extra === undefined ? {} : { extra }),
      ...(typeof sibling === 'string' ? { sibling } : {}),
      ...(typeof agents === 'string' ? { agents } : {}),
      ...(typeof design === 'string' ? { design } : {}),
      ...(typeof report === 'string' ? { report: report.trim() } : {}),
      rest: Object.fromEntries(Object.entries(raw).filter(([key]) => !KNOWN.includes(key))),
    },
  }
}

const sorted = <T>(record: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(record).toSorted(([a], [b]) => a.localeCompare(b)))

/** The canonical bytes: fixed key order, sorted maps, two-space indent, one trailing newline. */
export function serializeManifest(m: Manifest): string {
  const { profile, version, deepRender, authoredContent, viewports, tokens, extra, sibling, rest } =
    m
  const body = {
    format: MANIFEST_FORMAT,
    profile,
    version,
    roots: sorted(m.roots),
    ejected: sorted(m.ejected),
    managed: sorted(m.managed),
    deepRender,
    authoredContent,
    viewports,
    ...(m.states === undefined ? {} : { states: m.states }),
    ...(m.words === undefined ? {} : { words: m.words }),
    ...(m.classPrefixes?.length ? { classPrefixes: m.classPrefixes } : {}),
    ...(m.bespoke?.length ? { bespoke: m.bespoke } : {}),
    ...(m.marketing?.length ? { marketing: m.marketing } : {}),
    ...(m.harnesses === undefined ? {} : { harnesses: m.harnesses }),
    ...(m.hook === undefined ? {} : { hook: m.hook }),
    ...(m.locales === undefined ? {} : { locales: m.locales }),
    ...(m.partialLocales?.length ? { partialLocales: m.partialLocales } : {}),
    ...(m.catalogs === undefined ? {} : { catalogs: m.catalogs }),
    ...(m.wordModules?.length ? { wordModules: m.wordModules } : {}),
    tokens,
    ...(extra === undefined ? {} : { extra }),
    ...(sibling === undefined ? {} : { sibling }),
    ...(m.agents === undefined ? {} : { agents: m.agents }),
    ...(m.design === undefined ? {} : { design: m.design }),
    ...(m.report === undefined ? {} : { report: m.report }),
    ...rest,
  }
  return `${JSON.stringify(body, null, 2)}\n`
}

/** `<dir>/.basalt/manifest.json` parsed, or null when there is none. */
export function readManifest(dir: string): ManifestRead | null {
  try {
    return parseManifest(readFileSync(resolve(dir, MANIFEST_PATH), 'utf8'))
  } catch {
    return null
  }
}

/** Writes the canonical bytes; touches nothing when the file already holds them. */
export function writeManifest(dir: string, manifest: Manifest): void {
  const abs = resolve(dir, MANIFEST_PATH)
  const next = serializeManifest(manifest)
  if (existsSync(abs) && readFileSync(abs, 'utf8') === next) return
  mkdirSync(dirname(abs), { recursive: true })
  writeFileSync(abs, next)
}
