/**
 * The migration ledger. Lanes add rows to `migrations/areas/<area>.json` (one file per area, so two
 * lanes touching different areas never conflict); the release merges them into
 * `migrations/<version>.json` and renders MIGRATING.md from the merge. MIGRATING.md is generated:
 * never hand-edit it.
 *
 * FAILS CLOSED. Unknown keys, wrong types, a wrong `area`, a missing or extra file all throw with
 * the file and path named. The surface-diff gate throws when a release removes or renames a public
 * symbol, subpath or `--basalt-*` name that no row names.
 *
 * Usage: bun packages/basalt-ui/scripts/release-migrating.ts <version>
 *        bun packages/basalt-ui/scripts/release-migrating.ts --check  (validate + gate, writes nothing)
 * Env:   RELEASE_MIGRATING_ROOT overrides the repo root (tests drive a scratch git repo with it).
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseShards, readShards } from './export-surface-shards.mjs'

const defaultRoot = join(import.meta.dirname, '..', '..', '..')
const root = process.env.RELEASE_MIGRATING_ROOT ?? defaultRoot

const migratingPath = join(root, 'packages/basalt-ui/MIGRATING.md')

const VERSION_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/

export const AREAS = [
  'tokens',
  'ui',
  'router',
  'data',
  'page',
  'shell',
  'cards',
  'controls',
  'state',
  'table',
  'charts',
  'content',
  'ai',
  'cli',
  'lint',
  'agent',
  'legacy-1x',
  'removed-2x',
] as const

const PROFILES = ['tokens', 'site', 'bridge', 'parts', 'app'] as const
const FROM_RANGE = '>=1.40 <3'
/** The row kinds. A kind outside this list is a typo, not a new class: add it here with its meaning. */
const KINDS = [
  'flag',
  'kept',
  'manual',
  'map',
  'merged',
  'moved',
  'removed',
  'removed-prop',
  'renamed',
  'renamed-prop',
  'replace',
  'required-prop',
  /** A change an agent applies by reading: it carries `example` (before and after) and `verify`. */
  'rewrite',
] as const
/** Kinds that may omit `to`: a removal, or a manual row whose note carries the decision. */
const TO_OPTIONAL = new Set<string>(['removed', 'removed-prop', 'manual'])

export type Row = {
  id: string
  kind: string
  from: string
  to?: string
  profiles?: string[]
  example?: { before: string; after: string }
  verify?: string
  manual?: boolean
  note?: string
}
export type Content = {
  rows: Row[]
  tokens: {
    renamed: { from: string; to: string }[]
    valueShifts: { token: string; from: string; to: string }[]
  }
  storage: { key: string; action: string; to?: string }[]
  urls: { store: string; golden: string }[]
  attrs: { from: string; to: string }[]
  rules: { old: string; new: string; severity: string }[]
}
/**
 * An area file may pin its own `from` range, `to` version and `profiles` (only `legacy-1x` does: the
 * 1.x floor). The merge ignores them: the merged file carries the release-wide range.
 */
export type AreaFile = Content & {
  schema: 1
  area: string
  from?: string
  to?: string
  profiles?: string[]
}
export type Merged = Content & {
  schema: 1
  from: string
  to: string
  profiles: string[]
}
export type Surface = Record<string, string[]>

// ── strict validation ─────────────────────────────────────────────────────────

type Obj = Record<string, unknown>

function fail(file: string, path: string, message: string): never {
  throw new Error(`release-migrating: ${file}: ${path || '<root>'}: ${message}`)
}

function obj(file: string, path: string, value: unknown, keys: Record<string, boolean>): Obj {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail(file, path, 'expected an object')
  }
  const record = value as Obj
  for (const key of Object.keys(record)) {
    if (!(key in keys)) fail(file, `${path}.${key}`.replace(/^\./, ''), 'unknown key')
  }
  for (const [key, required] of Object.entries(keys)) {
    if (required && !(key in record)) fail(file, `${path}.${key}`.replace(/^\./, ''), 'missing')
  }
  return record
}

function str(file: string, path: string, value: unknown, nonEmpty: boolean): string {
  if (typeof value !== 'string') fail(file, path, 'expected a string')
  if (nonEmpty && value === '') fail(file, path, 'expected a non-empty string')
  return value
}

function optStr(file: string, path: string, record: Obj, key: string): void {
  if (key in record) str(file, `${path}.${key}`, record[key], false)
}

function arr(file: string, path: string, value: unknown): unknown[] {
  if (!Array.isArray(value)) fail(file, path, 'expected an array')
  return value
}

function each(file: string, path: string, value: unknown, check: (item: Obj, at: string) => void) {
  const keys = ITEM_KEYS[path.split('.').pop() as string] as Record<string, boolean>
  arr(file, path, value).forEach((item, i) => {
    check(obj(file, `${path}[${i}]`, item, keys), `${path}[${i}]`)
  })
}

const ITEM_KEYS: Record<string, Record<string, boolean>> = {
  rows: {
    id: true,
    kind: true,
    from: true,
    to: false,
    profiles: false,
    example: false,
    verify: false,
    manual: false,
    note: false,
  },
  renamed: { from: true, to: true },
  valueShifts: { token: true, from: true, to: true },
  storage: { key: true, action: true, to: false },
  urls: { store: true, golden: true },
  attrs: { from: true, to: true },
  rules: { old: true, new: true, severity: true },
}

function requireStrings(file: string, at: string, item: Obj) {
  for (const [key, value] of Object.entries(item)) str(file, `${at}.${key}`, value, false)
}

/** Throws unless `value` is exactly an area file for `area`. */
export function validateArea(file: string, area: string, value: unknown): AreaFile {
  const top = obj(file, '', value, {
    schema: true,
    area: true,
    from: false,
    to: false,
    profiles: false,
    rows: true,
    tokens: true,
    storage: true,
    urls: true,
    attrs: true,
    rules: true,
  })
  if (top.schema !== 1) fail(file, 'schema', 'expected 1')
  if (top.area !== area) fail(file, 'area', `expected '${area}'`)
  for (const key of ['from', 'to']) if (key in top) str(file, key, top[key], true)
  if ('profiles' in top) {
    arr(file, 'profiles', top.profiles).forEach((p, i) => {
      if (!PROFILES.includes(p as (typeof PROFILES)[number])) {
        fail(file, `profiles[${i}]`, `expected one of ${PROFILES.join(', ')}`)
      }
    })
  }

  each(file, 'rows', top.rows, (row, at) => {
    for (const key of ['id', 'kind', 'from']) str(file, `${at}.${key}`, row[key], true)
    if (!KINDS.includes(row.kind as (typeof KINDS)[number])) {
      fail(
        file,
        `${at}.kind`,
        `unknown kind '${String(row.kind)}', expected one of ${KINDS.join(', ')}`,
      )
    }
    if (!TO_OPTIONAL.has(row.kind as string)) str(file, `${at}.to`, row.to, true)
    for (const key of ['to', 'verify', 'note']) optStr(file, at, row, key)
    if ('example' in row) {
      const example = obj(file, `${at}.example`, row.example, { before: true, after: true })
      requireStrings(file, `${at}.example`, example)
    }
    if (row.kind === 'rewrite') {
      if (!('example' in row))
        fail(file, `${at}.example`, 'a rewrite row carries { before, after }')
      str(file, `${at}.verify`, row.verify, true)
    }
    if ('manual' in row && typeof row.manual !== 'boolean') {
      fail(file, `${at}.manual`, 'expected a boolean')
    }
    if ('profiles' in row) {
      arr(file, `${at}.profiles`, row.profiles).forEach((p, i) => {
        if (!PROFILES.includes(p as (typeof PROFILES)[number])) {
          fail(file, `${at}.profiles[${i}]`, `expected one of ${PROFILES.join(', ')}`)
        }
      })
    }
  })

  const tokens = obj(file, 'tokens', top.tokens, { renamed: true, valueShifts: true })
  each(file, 'tokens.renamed', tokens.renamed, (item, at) => requireStrings(file, at, item))
  each(file, 'tokens.valueShifts', tokens.valueShifts, (item, at) => requireStrings(file, at, item))
  for (const key of ['storage', 'urls', 'attrs', 'rules']) {
    each(file, key, top[key], (item, at) => requireStrings(file, at, item))
  }
  return top as unknown as AreaFile
}

/** Reads and validates every area file; the directory must hold exactly `AREAS`. */
export function loadAreas(rootDir: string = root): AreaFile[] {
  const dir = join(rootDir, 'packages/basalt-ui/migrations/areas')
  const expected = AREAS.map((area) => `${area}.json`)
  const present = existsSync(dir) ? readdirSync(dir).toSorted() : []
  const missing = expected.filter((name) => !present.includes(name))
  const extra = present.filter((name) => !expected.includes(name))
  if (missing.length > 0 || extra.length > 0) {
    throw new Error(
      `release-migrating: migrations/areas: missing [${missing.join(', ')}], unexpected [${extra.join(', ')}]`,
    )
  }

  const ids = new Map<string, string>()
  return AREAS.map((area) => {
    const file = `migrations/areas/${area}.json`
    let parsed: unknown
    try {
      parsed = JSON.parse(readFileSync(join(dir, `${area}.json`), 'utf8'))
    } catch (error) {
      throw new Error(`release-migrating: ${file}: not valid JSON`, { cause: error })
    }
    const validated = validateArea(file, area, parsed)
    validated.rows.forEach((row, i) => {
      const seen = ids.get(row.id)
      if (seen !== undefined)
        fail(file, `rows[${i}].id`, `duplicate id '${row.id}' (also in ${seen})`)
      ids.set(row.id, file)
    })
    return validated
  })
}

// ── merge / digest ────────────────────────────────────────────────────────────

export function mergeAreas(areas: readonly AreaFile[], version: string): Merged {
  return {
    schema: 1,
    from: FROM_RANGE,
    to: version,
    profiles: [...PROFILES],
    rows: areas.flatMap((a) => a.rows),
    tokens: {
      renamed: areas.flatMap((a) => a.tokens.renamed),
      valueShifts: areas.flatMap((a) => a.tokens.valueShifts),
    },
    storage: areas.flatMap((a) => a.storage),
    urls: areas.flatMap((a) => a.urls),
    attrs: areas.flatMap((a) => a.attrs),
    rules: areas.flatMap((a) => a.rules),
  }
}

/** Digest of the merged content only, so it does not move with the release version. */
export function digestOf(merged: Content): string {
  const canonical = JSON.stringify({
    rows: merged.rows,
    tokens: merged.tokens,
    storage: merged.storage,
    urls: merged.urls,
    attrs: merged.attrs,
    rules: merged.rules,
  })
  return createHash('sha256').update(canonical).digest('hex')
}

// ── renderer ──────────────────────────────────────────────────────────────────

const HEADER = [
  '3.0 is a rewrite of the styling and component layer, and 2.x consumers migrate when they choose: 2.x',
  'stays on npm as published and a pin keeps working. Each row names a 2.x name, token or storage key that',
  '3.0 renamed, removed or changed, with its replacement. Every public name 3.0 removed or renamed has a row.',
].join('\n')

export const DIGEST_RE =
  /^<!-- Generated by scripts\/release-migrating\.ts .*\(digest ([0-9a-f]{64})\)/m

function section(title: string, bullets: string[]): string[] {
  return [`### ${title}`, '', ...(bullets.length > 0 ? bullets : ['_None._']), '']
}

export function renderMigrating(merged: Content, digest: string): string {
  const rows = merged.rows.map((r) => {
    const target = r.to === undefined ? '' : ` → \`${r.to}\``
    const manual = r.manual === true ? ' — manual' : ''
    return `- \`${r.id}\` (${r.kind}): \`${r.from}\`${target}${manual}`
  })
  const tokens = [
    ...merged.tokens.renamed.map((t) => `- \`${t.from}\` → \`${t.to}\``),
    ...merged.tokens.valueShifts.map((t) => `- \`${t.token}\`: \`${t.from}\` → \`${t.to}\``),
  ]
  const storage = merged.storage.map(
    (s) => `- \`${s.key}\`: ${s.action}${s.to === undefined ? '' : ` → \`${s.to}\``}`,
  )
  const urls = merged.urls.map((u) => `- \`${u.store}\`: golden \`${u.golden}\``)
  const attrs = merged.attrs.map((a) => `- \`${a.from}\` → \`${a.to}\``)
  const rules = merged.rules.map((r) => `- \`${r.old}\` → \`${r.new}\` (${r.severity})`)

  return [
    '# Migrating basalt-ui',
    '',
    `<!-- Generated by scripts/release-migrating.ts from migrations/areas (digest ${digest}). Do not edit. -->`,
    '',
    HEADER,
    '',
    '## 2.x to 3.0',
    '',
    ...section('Rows', rows),
    ...section('Tokens', tokens),
    ...section('Storage', storage),
    ...section('URLs', urls),
    ...section('Attributes', attrs),
    ...section('Lint rules', rules),
  ]
    .join('\n')
    .replace(/\n+$/, '\n')
}

// ── surface-diff gate ─────────────────────────────────────────────────────────

const specifierOf = (key: string): string =>
  key === '.' ? 'basalt-ui' : `basalt-ui/${key.slice(2)}`

function surfaceIds(surface: Surface): string[] {
  return Object.entries(surface).flatMap(([key, names]) =>
    names.map((name) => `${specifierOf(key)}#${name}`),
  )
}

/** Every quoted custom-property name of a name list, under whichever prefix the tag shipped. */
function parseBasaltNames(source: string): string[] {
  return [...source.matchAll(/'(--[a-z]+-[A-Za-z0-9-]+)'/g)].map((m) => m[1] as string)
}

/**
 * The prefix renames: a row whose `from` and `to` both end in `*` (the 3.0 `--basalt-*` rename). A name
 * under the old prefix is covered when its twin under the new one is still emitted.
 */
function prefixRenames(merged: Content): [string, string][] {
  return merged.rows.flatMap((r): [string, string][] =>
    r.from.endsWith('*') && r.to?.endsWith('*') === true
      ? [[r.from.slice(0, -1), r.to.slice(0, -1)]]
      : [],
  )
}

export function findUncovered(
  prevSurface: Surface,
  nowSurface: Surface,
  prevBasalt: readonly string[],
  nowBasalt: readonly string[],
  merged: Content,
): string[] {
  const fromSet = new Set(merged.rows.map((r) => r.from))
  const renamedFrom = new Set(merged.tokens.renamed.map((t) => t.from))

  const nowIds = new Set(surfaceIds(nowSurface))
  const removedSymbols = surfaceIds(prevSurface).filter((id) => !nowIds.has(id))
  const uncoveredSymbols = removedSymbols.filter(
    (id) => !fromSet.has(id) && !fromSet.has(id.slice(0, id.indexOf('#'))),
  )

  const nowBasaltSet = new Set(nowBasalt)
  const prefixes = prefixRenames(merged)
  const twinLives = (name: string) =>
    prefixes.some(
      ([from, to]) => name.startsWith(from) && nowBasaltSet.has(to + name.slice(from.length)),
    )
  const uncoveredBasalt = prevBasalt.filter(
    (name) =>
      !nowBasaltSet.has(name) && !fromSet.has(name) && !renamedFrom.has(name) && !twinLives(name),
  )
  return [...new Set([...uncoveredSymbols, ...uncoveredBasalt])].toSorted()
}

function git(rootDir: string, args: string[]): string {
  const result = Bun.spawnSync(['git', ...args], { cwd: rootDir, stdout: 'pipe', stderr: 'pipe' })
  if (!result.success) {
    throw new Error(`release-migrating: git ${args.join(' ')} failed: ${result.stderr.toString()}`)
  }
  return result.stdout.toString()
}

/** Highest stable `v*` tag other than `v<version>`, or undefined when none resolves. */
function previousTag(rootDir: string, version: string): string | undefined {
  let listing: string
  try {
    listing = git(rootDir, ['tag', '--list', 'v*', '--sort=-v:refname'])
  } catch {
    return undefined
  }
  return listing.split('\n').find((tag) => /^v\d+\.\d+\.\d+$/.test(tag) && tag !== `v${version}`)
}

const SURFACE_DIR = 'packages/basalt-ui/scripts/export-surface'
/** The pre-shard single-file snapshot, still what a tag from before the shard split carries. */
const LEGACY_SURFACE_PATH = 'packages/basalt-ui/scripts/export-surface.json'
const BASALT_PATH = 'packages/basalt-ui/src/tokens/basalt-names.ts'
/** Where a tag before the 3.0 rename carries the same list: `src/tokens`, then `src/guard` before the move. */
export const LEGACY_BASALT_PATHS = [
  'packages/basalt-ui/src/tokens/vx-names.ts',
  'packages/basalt-ui/src/guard/vx-names.ts',
]

/** The surface a tag shipped: its shards, or the single-file snapshot of a pre-shard tag. */
function surfaceAtTag(rootDir: string, tag: string): Surface {
  const listing = git(rootDir, ['ls-tree', '--name-only', tag, `${SURFACE_DIR}/`])
  const files = listing
    .split('\n')
    .filter((path) => path.endsWith('.json'))
    .map((path): [string, string] => [
      path.slice(SURFACE_DIR.length + 1),
      git(rootDir, ['show', `${tag}:${path}`]),
    ])
  if (files.length > 0) return parseShards(files)
  return JSON.parse(git(rootDir, ['show', `${tag}:${LEGACY_SURFACE_PATH}`])) as Surface
}

/** The name list a tag shipped: at its current path, or at the first legacy path the tag carries. */
function basaltSourceAtTag(rootDir: string, tag: string): string {
  const paths = [BASALT_PATH, ...LEGACY_BASALT_PATHS]
  const found = paths.find(
    (path) => git(rootDir, ['ls-tree', '--name-only', tag, path]).trim() !== '',
  )
  return git(rootDir, ['show', `${tag}:${found ?? BASALT_PATH}`])
}

function runGate(rootDir: string, tag: string, merged: Content): void {
  const prevSurface = surfaceAtTag(rootDir, tag)
  const prevBasalt = parseBasaltNames(basaltSourceAtTag(rootDir, tag))
  const nowSurface: Surface = readShards(join(rootDir, SURFACE_DIR))
  const nowBasalt = parseBasaltNames(readFileSync(join(rootDir, BASALT_PATH), 'utf8'))
  const uncovered = findUncovered(prevSurface, nowSurface, prevBasalt, nowBasalt, merged)
  if (uncovered.length > 0) {
    throw new Error(
      `release-migrating: ${uncovered.length} removed or renamed public name(s) have no migration row: ${uncovered.join(', ')}`,
    )
  }
}

// ── CLI ───────────────────────────────────────────────────────────────────────

function main(): void {
  const args = process.argv.slice(2)
  const check = args.includes('--check')
  const version = args.find((arg) => arg !== '--check')

  if (!check && (version === undefined || !VERSION_RE.test(version))) {
    console.error('usage: bun packages/basalt-ui/scripts/release-migrating.ts <version> | --check')
    process.exit(2)
  }

  const areas = loadAreas(root)
  const merged = mergeAreas(areas, version ?? '0.0.0')
  const tag = previousTag(root, version ?? '')

  if (check) {
    if (tag === undefined) console.warn('⚠ no previous v* tag; surface diff skipped')
    else runGate(root, tag, merged)
    console.log('✓ release-migrating --check: migration areas are valid.')
    return
  }

  if (tag === undefined) {
    throw new Error('release-migrating: no previous stable v* tag; cannot run the surface gate')
  }
  runGate(root, tag, merged)

  const jsonPath = join(root, `packages/basalt-ui/migrations/${version}.json`)
  writeFileSync(jsonPath, `${JSON.stringify(merged, null, 2)}\n`, 'utf8')
  writeFileSync(migratingPath, renderMigrating(merged, digestOf(merged)), 'utf8')
  console.log(`wrote ${jsonPath} and ${migratingPath}`)
}

if (import.meta.path === Bun.main) {
  try {
    main()
  } catch (error) {
    console.error((error as Error).message)
    process.exit(1)
  }
}
