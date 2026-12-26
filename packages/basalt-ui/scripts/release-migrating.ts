/**
 * The migration ledger. Lanes add rows to `migrations/areas/<area>.json` (one file per area, so two
 * lanes touching different areas never conflict). The areas ship in the package: `basalt-ui migrate`
 * reads them, and MIGRATING.md is rendered from them. MIGRATING.md is generated: never hand-edit it.
 *
 * Every entry carries `since`, the version that introduced it, which is what `migrate --from` selects
 * by. An unreleased change says `"since": "next"`; the release writes the published version over it,
 * and a tarball that still says `next` is refused before `npm publish` (`--packed`).
 *
 * FAILS CLOSED. Unknown keys, wrong types, a missing `since` or one naming a version that is not
 * released, a wrong `area`, a missing or extra file all throw with the file and path named. The
 * surface-diff gate throws when a release removes or renames a public symbol, subpath or
 * `--basalt-*` name that no row newer than the previous tag names. The name gate throws the other way:
 * on a removing row whose bare symbol or module is still importable, and on any other row whose
 * basalt-ui module the exports map does not list.
 *
 * Usage: bun packages/basalt-ui/scripts/release-migrating.ts <version>   (the release step)
 *        … --check          validate + gate, writes nothing
 *        … --render         rewrite MIGRATING.md from the areas (`make regen`)
 *        … --check-header   refuse a MIGRATING.md without exactly one digest line (`make gen-check`)
 *        … --packed <dir>   refuse the placeholder in a package dir or an unpacked tarball
 * Env:   RELEASE_MIGRATING_ROOT overrides the repo root (tests drive a scratch git repo with it).
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { REMOVING, REMOVING_PROP } from '../src/cli/migrate'
import {
  PROFILES,
  UNRELEASED,
  entriesOf,
  isSince,
  loadMigrationFiles,
  newerThan,
  parseFrom,
} from '../src/cli/migrate/rows'
import type { MigrationRow } from '../src/cli/migrate/rows'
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
  'shadcn',
  'legacy-1x',
  'removed-2x',
] as const

/** The first release that carries rows: a `since` up to it is fixed before any 3.x tag exists. */
const FIRST_RELEASE = '3.0.0'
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

export type Row = MigrationRow
export type Content = {
  rows: Row[]
  tokens: {
    renamed: { since: string; from: string; to: string }[]
    valueShifts: { since: string; token: string; from: string; to: string }[]
  }
  storage: { since: string; key: string; action: string; to?: string }[]
  urls: { since: string; store: string; golden: string }[]
  attrs: { since: string; from: string; to: string }[]
  rules: { since: string; old: string; new: string; severity: string }[]
}
/**
 * An area file may pin its own `from` range and `profiles` (only `legacy-1x` does: the 1.x floor);
 * `to` names the version that floor lands on.
 */
export type AreaFile = Content & {
  schema: 1
  area: string
  from?: string
  to?: string
  profiles?: string[]
}
export type Surface = Record<string, string[]>
/** `package.json#exports`: a `null` target blocks a subpath. */
export type Exports = Record<string, unknown>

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
    if (required && !(key in record)) {
      const hint = key === 'since' ? `: ${SINCE_HINT}` : ''
      fail(file, `${path}.${key}`.replace(/^\./, ''), `missing${hint}`)
    }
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
    const entry = obj(file, `${path}[${i}]`, item, keys)
    if (!isSince(entry.since)) fail(file, `${path}[${i}].since`, `expected ${SINCE_HINT}`)
    check(entry, `${path}[${i}]`)
  })
}

const ITEM_KEYS: Record<string, Record<string, boolean>> = {
  rows: {
    id: true,
    since: true,
    kind: true,
    from: true,
    to: false,
    profiles: false,
    example: false,
    verify: false,
    manual: false,
    note: false,
  },
  renamed: { since: true, from: true, to: true },
  valueShifts: { since: true, token: true, from: true, to: true },
  storage: { since: true, key: true, action: true, to: false },
  urls: { since: true, store: true, golden: true },
  attrs: { since: true, from: true, to: true },
  rules: { since: true, old: true, new: true, severity: true },
}

const FROM_HINT =
  'write one module#Symbol[.member] (one row per symbol), a module, "basalt-ui <verb> [--flag]", "peer:<package>", "file:<path>.tsx" or one word; the rest goes in note'

/** One JSX attribute of a component: all `--check` can read for a prop row. */
const COMPONENT = /^[A-Z][\w$]*$/
const ATTRIBUTE = /^[A-Za-z_$][\w$-]*$/
const PROP_HINT =
  'a removed-prop or renamed-prop row names Component.attribute; migrate cannot gate an object option, a nested path or a type member: write "replace"'

const SINCE_HINT = `the published x.y.z, or "${UNRELEASED}" for a change no release carries yet`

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
    const from = parseFrom(row.from as string)
    if (from === null) {
      fail(
        file,
        `${at}.from`,
        `migrate cannot match '${String(row.from)}' (row '${String(row.id)}'): ${FROM_HINT}`,
      )
    }
    if (
      REMOVING_PROP.has(row.kind as string) &&
      !(
        from.form === 'import' &&
        COMPONENT.test(from.symbol ?? '') &&
        ATTRIBUTE.test(from.member ?? '')
      )
    ) {
      fail(file, `${at}.from`, `'${String(row.from)}' (row '${String(row.id)}'): ${PROP_HINT}`)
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

export function mergeAreas(areas: readonly AreaFile[]): Content {
  return {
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

/** Digest of the rows alone, so a re-render of the same areas is the same file. */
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

// ── unreleased rows ───────────────────────────────────────────────────────────

/** An entry of any list: the name to report it by, and what makes it this entry and no other. */
type Labelled = { since: string; label: string; identity: string }

function labelled(area: Content): Labelled[] {
  const entry = (since: string, label: string, ...rest: (string | undefined)[]): Labelled => ({
    since,
    label,
    identity: JSON.stringify([label, ...rest, since]),
  })
  return [
    // A row's kind and subject are the break; its target and words may be corrected in place.
    ...area.rows.map((r) => entry(r.since, r.id, r.kind, r.from)),
    ...area.tokens.renamed.map((t) => entry(t.since, t.from, t.to)),
    ...area.tokens.valueShifts.map((t) => entry(t.since, t.token, t.from, t.to)),
    ...area.storage.map((s) => entry(s.since, s.key, s.action, s.to)),
    ...area.urls.map((u) => entry(u.since, u.store, u.golden)),
    ...area.attrs.map((a) => entry(a.since, a.from, a.to)),
    ...area.rules.map((r) => entry(r.since, r.old, r.new)),
  ]
}

/** Throws on a `since` past `released`: an author who guesses the next version gets it wrong. */
export function checkSince(areas: readonly AreaFile[], released: string): void {
  for (const area of areas) {
    const ahead = labelled(area).find((e) => e.since !== UNRELEASED && newerThan(e.since, released))
    if (ahead !== undefined) {
      fail(
        `migrations/areas/${area.area}.json`,
        ahead.label,
        `since ${ahead.since} is not released (newest: ${released}): write "${UNRELEASED}"`,
      )
    }
  }
}

/**
 * Throws on an entry the previous tag did not ship that names a released version, a neighbour's
 * copied one included: `--from` that version would never select it.
 */
function checkNewEntries(
  areas: readonly AreaFile[],
  shipped: ReadonlySet<string>,
  cutting?: string,
): void {
  for (const area of areas) {
    const stale = labelled(area).find(
      (e) =>
        e.since !== UNRELEASED && e.since !== cutting && !shipped.has(`${area.area} ${e.identity}`),
    )
    if (stale !== undefined) {
      fail(
        `migrations/areas/${area.area}.json`,
        stale.label,
        `not in the previous release, so since ${stale.since} is wrong: write "${UNRELEASED}"`,
      )
    }
  }
}

/** Writes `version` over every placeholder in the package's area files; the text keeps its form. */
export function resolveSince(pkgDir: string, version: string): void {
  const dir = join(pkgDir, 'migrations/areas')
  const placeholder = new RegExp(`("since"\\s*:\\s*)"${UNRELEASED}"`, 'g')
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
    const text = readFileSync(join(dir, name), 'utf8')
    const resolved = text.replace(placeholder, `$1"${version}"`)
    if (resolved !== text) writeFileSync(join(dir, name), resolved, 'utf8')
  }
}

/** Throws unless the package dir carries rows and every one names the version that introduced it. */
export function assertPublishable(pkgDir: string): void {
  const files = loadMigrationFiles(pkgDir)
  if (files.length === 0) {
    throw new Error(`release-migrating: ${pkgDir} carries no migrations/areas/*.json`)
  }
  const unresolved = files.filter((f) => entriesOf(f).some((e) => e.since === UNRELEASED))
  if (unresolved.length > 0) {
    throw new Error(
      `release-migrating: unreleased rows ("since": "${UNRELEASED}") must not be published: ${unresolved
        .map((f) => `migrations/${f.source}`)
        .join(
          ', ',
        )}. The release step writes the version: ${'`'}make release${'`'}, never a hand publish.`,
    )
  }
}

// ── renderer ──────────────────────────────────────────────────────────────────

const HEADER = [
  'What each release renamed, removed or changed, newest first. `basalt-ui migrate --from <your version>',
  '--profile <profile>` prints the rows newer than that version that your app touches, with file:line;',
  'a `file:` row, for a source file your app holds, prints at any version.',
  '',
  '3.0 is a rewrite of the styling and component layer, and 2.x consumers migrate when they choose: 2.x',
  'stays on npm as published and a pin keeps working. Every public name a release removed or renamed has a',
  'row under that release.',
].join('\n')

export const DIGEST_RE =
  /^<!-- Generated by scripts\/release-migrating\.ts .*\(digest ([0-9a-f]{64})\)/m

/** One render writes one digest line. A second one is a line merge that kept both sides. */
export function assertOneDigestLine(markdown: string): void {
  const found = markdown.match(new RegExp(DIGEST_RE.source, 'gm'))?.length ?? 0
  if (found !== 1) {
    throw new Error(
      `release-migrating: MIGRATING.md carries ${found} "Generated by" digest lines, expected 1: run make regen and commit the file`,
    )
  }
}

/** Inline code that survives backticks in the text. */
function code(text: string): string {
  return text.includes('`') ? `\`\` ${text} \`\`` : `\`${text}\``
}

const oneLine = (text: string): string => text.replace(/\s*\n\s*/g, ' ')

const cell = (text: string): string => oneLine(text).replaceAll('|', '\\|')

function table(head: [string, string], rows: [string, string][]): string[] {
  if (rows.length === 0) return []
  return [
    `| ${head[0]} | ${head[1]} |`,
    '|-|-|',
    ...rows.map(([a, b]) => `| ${cell(a)} | ${cell(b)} |`),
    '',
  ]
}

function bullets(title: string, items: string[]): string[] {
  return items.length === 0 ? [] : [`${title}:`, '', ...items.map((i) => `- ${oneLine(i)}`), '']
}

const target = (r: Row): string => (r.to === undefined ? '' : ` → ${code(r.to)}`)
const flags = (r: Row): string => `${r.kind}${r.manual === true ? ', manual' : ''}`

/** A rewrite row is read by its example, so it leads its area and shows it in full. */
function rewriteBlock(r: Row): string[] {
  const fenced = (label: string, body: string): string[] => [
    `${label}:`,
    '',
    '```text',
    body,
    '```',
    '',
  ]
  return [
    `#### ${code(r.from)} (${flags(r)}, ${code(r.id)})`,
    '',
    ...(r.example === undefined
      ? []
      : [...fenced('Before', r.example.before), ...fenced('After', r.example.after)]),
    ...(r.to === undefined ? [] : [`To: ${code(r.to)}`, '']),
    ...(r.note === undefined ? [] : [r.note, '']),
    ...(r.verify === undefined ? [] : [`Verify: ${r.verify}`, '']),
  ]
}

function rowLine(r: Row): string {
  const note = r.note === undefined ? '' : `: ${r.note}`
  return `${code(r.from)}${target(r)} (${flags(r)}, ${code(r.id)})${note}`
}

/** A token row's second column: the new name, then the kind where it is not a plain rename, then the note. */
function tokenTarget(r: Row): string {
  const to = r.to === undefined ? '' : code(r.to)
  const kind = r.kind === 'renamed' && r.manual !== true ? '' : `(${flags(r)})`
  const note = r.note === undefined ? '' : `: ${r.note}`
  return `${[to, kind].filter(Boolean).join(' ')}${note}`
}

function areaBlock(area: AreaFile): string[] {
  const rewrites = area.rows.filter((r) => r.kind === 'rewrite')
  const rest = area.rows.filter((r) => r.kind !== 'rewrite')
  const rows =
    area.area === 'tokens'
      ? table(
          ['From', 'To'],
          rest.map((r): [string, string] => [code(r.from), tokenTarget(r)]),
        )
      : rest.length === 0
        ? []
        : [...rest.map((r) => `- ${oneLine(rowLine(r))}`), '']
  return [
    `### ${area.area}`,
    '',
    ...(area.from === undefined ? [] : [`Only for an app coming from ${code(area.from)}.`, '']),
    ...rewrites.flatMap(rewriteBlock),
    ...rows,
    ...table(
      ['Token', 'Renamed to'],
      area.tokens.renamed.map((t): [string, string] => [code(t.from), code(t.to)]),
    ),
    ...table(
      ['Token', 'Value'],
      area.tokens.valueShifts.map((t): [string, string] => [
        code(t.token),
        `${code(t.from)} → ${code(t.to)}`,
      ]),
    ),
    ...bullets(
      'Storage',
      area.storage.map(
        (s) => `${code(s.key)}: ${s.action}${s.to === undefined ? '' : ` → ${code(s.to)}`}`,
      ),
    ),
    ...bullets(
      'URLs',
      area.urls.map((u) => `${code(u.store)}: golden ${code(u.golden)}`),
    ),
    ...bullets(
      'Attributes',
      area.attrs.map((a) => `${code(a.from)} → ${code(a.to)}`),
    ),
    ...bullets(
      'Lint rules',
      area.rules.map((r) => `${code(r.old)} → ${code(r.new)} (${r.severity})`),
    ),
  ]
}

/** The entries of one area that one version introduced. */
function ofVersion(area: AreaFile, version: string): AreaFile {
  const own = <T extends { since: string }>(items: T[]): T[] =>
    items.filter((item) => item.since === version)
  return {
    ...area,
    rows: own(area.rows),
    tokens: { renamed: own(area.tokens.renamed), valueShifts: own(area.tokens.valueShifts) },
    storage: own(area.storage),
    urls: own(area.urls),
    attrs: own(area.attrs),
    rules: own(area.rules),
  }
}

/** The versions the areas name, newest first; the unreleased rows lead. */
function versionsOf(areas: readonly AreaFile[]): string[] {
  const all = new Set(areas.flatMap((a) => labelled(a).map((e) => e.since)))
  return [...all].toSorted((a, b) => {
    if (a === b) return 0
    if (a === UNRELEASED || b === UNRELEASED) return a === UNRELEASED ? -1 : 1
    return newerThan(a, b) ? -1 : 1
  })
}

export function renderMigrating(areas: readonly AreaFile[], digest: string): string {
  const sections = versionsOf(areas).flatMap((version) => [
    `## ${version === UNRELEASED ? 'Unreleased' : version}`,
    '',
    ...areas
      .map((a) => ofVersion(a, version))
      .filter((a) => labelled(a).length > 0)
      .flatMap(areaBlock),
  ])
  return [
    '# Migrating basalt-ui',
    '',
    `<!-- Generated by scripts/release-migrating.ts from migrations/areas (digest ${digest}). Do not edit. -->`,
    '',
    HEADER,
    '',
    ...sections,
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

  // A subpath that exported no names (`./lint`) leaves no id behind, so the keys are compared too.
  const uncoveredSubpaths = Object.keys(prevSurface)
    .filter((key) => !Object.hasOwn(nowSurface, key))
    .map(specifierOf)
    .filter((specifier) => !fromSet.has(specifier))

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
  return [...new Set([...uncoveredSubpaths, ...uncoveredSymbols, ...uncoveredBasalt])].toSorted()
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

/** The entries a tag shipped, or null when it dates none (a tag from before rows carried `since`). */
function shippedAtTag(rootDir: string, tag: string): Set<string> | null {
  const dir = 'packages/basalt-ui/migrations/areas'
  const paths = git(rootDir, ['ls-tree', '--name-only', tag, `${dir}/`])
    .split('\n')
    .filter((path) => path.endsWith('.json'))
  const entries = paths.flatMap((path) => {
    const area = JSON.parse(git(rootDir, ['show', `${tag}:${path}`])) as AreaFile
    return labelled(area).map((e) => ({ ...e, identity: `${area.area} ${e.identity}` }))
  })
  const dated = entries.filter((e) => e.since !== undefined)
  return dated.length === 0 ? null : new Set(dated.map((e) => e.identity))
}

function runGate(rootDir: string, tag: string, merged: Content): void {
  const prevSurface = surfaceAtTag(rootDir, tag)
  // Only a row newer than the tag covers a name that tag shipped: an older row spoke for an older break.
  const rows = merged.rows.filter((r) => newerThan(r.since, tag.slice(1)))
  const renamed = merged.tokens.renamed.filter((r) => newerThan(r.since, tag.slice(1)))
  const covering = { ...merged, rows, tokens: { ...merged.tokens, renamed } }
  const prevBasalt = parseBasaltNames(basaltSourceAtTag(rootDir, tag))
  const nowSurface: Surface = readShards(join(rootDir, SURFACE_DIR))
  const nowBasalt = parseBasaltNames(readFileSync(join(rootDir, BASALT_PATH), 'utf8'))
  const uncovered = findUncovered(prevSurface, nowSurface, prevBasalt, nowBasalt, covering)
  if (uncovered.length > 0) {
    throw new Error(
      `release-migrating: ${uncovered.length} removed or renamed public name(s) have no migration row: ${uncovered.join(', ')}`,
    )
  }
}

// ── name gate ─────────────────────────────────────────────────────────────────

/**
 * Whether the exports map lists `module`: an exact key decides (`null` blocks it), else a pattern;
 * `*` in either stands for any text.
 */
function isListed(module: string, exportsMap: Exports): boolean {
  const exact = Object.entries(exportsMap).find(([key]) => specifierOf(key) === module)
  if (exact !== undefined) return exact[1] !== null
  const matches = (pattern: string, value: string): boolean => {
    const escaped = pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    return new RegExp(`^${escaped.join('.*')}$`).test(value)
  }
  return Object.entries(exportsMap).some(([key, target]) => {
    const listed = specifierOf(key)
    return target !== null && (matches(listed, module) || matches(module, listed))
  })
}

/** Whether a bare module still imports. A pattern like `./ui/*` proves nothing: the surface does. */
function moduleStays(module: string, surface: Surface, exportsMap: Exports): boolean {
  if (module.includes('*')) return false
  const published = Object.keys(surface).some((key) => specifierOf(key) === module)
  return (
    published ||
    Object.entries(exportsMap).some(([k, v]) => v !== null && specifierOf(k) === module)
  )
}

/**
 * The rows that name the wrong thing. A removing row on a bare symbol or module fails
 * `migrate --check` while it is imported, so the name must be gone; every other row must name a
 * basalt-ui module an app can import, or it never reaches one.
 */
export function findMisnamed(
  rows: readonly Row[],
  surface: Surface,
  exportsMap: Exports,
): string[] {
  const names = new Set(surfaceIds(surface))
  return rows.flatMap((row): string[] => {
    const from = parseFrom(row.from)
    if (from?.form !== 'import' || !/^basalt-ui(?=$|\/)/.test(from.module)) return []
    if (!REMOVING.has(row.kind) && !REMOVING_PROP.has(row.kind)) {
      return isListed(from.module, exportsMap)
        ? []
        : [
            `${row.id}: '${from.module}' is not in the exports map: fix from, or the kind is removing`,
          ]
    }
    if (!REMOVING.has(row.kind) || from.member !== undefined || from.symbol === '*') return []
    const stays =
      from.symbol === undefined
        ? moduleStays(from.module, surface, exportsMap)
        : names.has(`${from.module}#${from.symbol}`)
    return stays ? [`${row.id}: '${row.from}' is still importable: write "replace"`] : []
  })
}

function runNameGate(rootDir: string, merged: Content): void {
  const manifest = readFileSync(join(rootDir, 'packages/basalt-ui/package.json'), 'utf8')
  const { exports } = JSON.parse(manifest) as { exports: Exports }
  const surface = readShards(join(rootDir, SURFACE_DIR))
  const misnamed = findMisnamed(merged.rows, surface, exports)
  if (misnamed.length > 0) {
    throw new Error(
      `release-migrating: ${misnamed.length} row(s) name the wrong thing:\n${misnamed.join('\n')}`,
    )
  }
}

// ── CLI ───────────────────────────────────────────────────────────────────────

const USAGE =
  'usage: bun packages/basalt-ui/scripts/release-migrating.ts <version> | --check | --render | --check-header | --packed <dir>'

function writeMigrating(areas: readonly AreaFile[]): void {
  writeFileSync(migratingPath, renderMigrating(areas, digestOf(mergeAreas(areas))), 'utf8')
}

function usage(): never {
  console.error(USAGE)
  process.exit(2)
}

function main(): void {
  const [first, second] = process.argv.slice(2)

  if (first === '--packed') {
    if (second === undefined) usage()
    assertPublishable(second)
    console.log('✓ release-migrating --packed: every row names its version.')
    return
  }
  if (first === '--check-header') {
    assertOneDigestLine(readFileSync(migratingPath, 'utf8'))
    console.log('✓ release-migrating --check-header: MIGRATING.md carries one digest line.')
    return
  }
  if (first === '--render') {
    writeMigrating(loadAreas(root))
    return
  }

  const check = first === '--check'
  if (!check && (first === undefined || !VERSION_RE.test(first))) usage()

  const areas = loadAreas(root)
  const merged = mergeAreas(areas)
  const tag = previousTag(root, check ? '' : (first as string))

  if (check) {
    runNameGate(root, merged)
    if (tag === undefined)
      console.warn('⚠ no previous v* tag; since check and surface diff skipped')
    else {
      const tagged = tag.slice(1)
      checkSince(areas, newerThan(tagged, FIRST_RELEASE) ? tagged : FIRST_RELEASE)
      const shipped = shippedAtTag(root, tag)
      if (shipped !== null) checkNewEntries(areas, shipped)
      runGate(root, tag, merged)
    }
    console.log('✓ release-migrating --check: migration areas are valid.')
    return
  }

  const version = first as string
  if (tag === undefined) {
    throw new Error('release-migrating: no previous stable v* tag; cannot run the surface gate')
  }
  checkSince(areas, version)
  const shipped = shippedAtTag(root, tag)
  if (shipped !== null) checkNewEntries(areas, shipped, version)
  runGate(root, tag, merged)
  runNameGate(root, merged)

  resolveSince(join(root, 'packages/basalt-ui'), version)
  writeMigrating(loadAreas(root))
  console.log(`wrote migrations/areas and ${migratingPath} for ${version}`)
}

if (import.meta.path === Bun.main) {
  try {
    main()
  } catch (error) {
    console.error((error as Error).message)
    process.exit(1)
  }
}
