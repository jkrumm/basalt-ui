/**
 * Migration rows (docs/v3/concepts/migration-release.md 3.2): reading the files a package ships and
 * selecting the entries newer than a `--from` version. No network, no dependencies.
 *
 * One source, read from the package dir the CLI runs from: `migrations/areas/*.json`. Every entry
 * carries `since`, the version that introduced it. A change not yet released says `"since": "next"`;
 * the release step writes the published version over it, so no author guesses a version number.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export const PROFILES = ['tokens', 'site', 'bridge', 'parts', 'app'] as const
export type Profile = (typeof PROFILES)[number]

/** The `since` of a change no release carries yet: newer than every version. */
export const UNRELEASED = 'next'

/** What every entry of every list carries. */
export interface Dated {
  /** The version that introduced the change (`x.y.z`), or `next` before its release. */
  since: string
}

export interface MigrationRow extends Dated {
  id: string
  kind: string
  from: string
  to?: string
  profiles?: string[]
  /** Present on a `rewrite` row: the change shown on one site, before and after. */
  example?: { before: string; after: string }
  verify?: string
  manual?: boolean
  note?: string
}

/**
 * What a row's `from` can say. A closed set: a `from` outside it matches no app, so
 * `release-migrating` refuses it. Words about the break belong in `note`.
 */
export type RowFrom =
  /** `module` or `module#Symbol[.member]`, read off the app's imports; `*` globs. */
  | { form: 'import'; module: string; symbol?: string; member?: string }
  /** `basalt-ui <verb> [--flag [value]]`: one line of a source or config file runs it. */
  | { form: 'command'; verb: string; words: string[] }
  /** `file:<path>`: the app has its own source file whose path ends in `<path>`. */
  | { form: 'file'; path: string }
  /** `peer:<package>`: a package.json of the app declares it. */
  | { form: 'peer'; name: string }
  /** One word searched in the app's sources; a trailing `*` makes it a prefix. */
  | { form: 'text'; needle: string }

const PEER = /^peer:((?:@[a-z\d][\w.-]*\/)?[a-z\d][\w.-]*)$/
const FILE = /^file:((?:[a-z\d][\w.-]*\/)*[a-z\d][\w.-]*\.tsx)$/
const BASALT = /^basalt-ui(?=$|[/# ])/
const COMMAND = /^basalt-ui ([a-z][a-z:-]*)((?: --[a-z][a-z-]*(?: [a-z][a-z-]*)?)*)$/
const MODULE_NAME = /^(?:@[\w*.-]+\/)?[\w*.-]+(?:\/[\w*.-]+)*$/
/** A symbol (or `*`, any import of the module), then members; a member may be an array (`actions[]`). */
const SYMBOL_PATH = /^([A-Za-z_$][\w$]*|\*)((?:\.[A-Za-z_$][\w$-]*(?:\[\])?)*)$/
const WORD = /^[^\s,|]+$/
/** A searched word: `*` only as the last character, after something to search. */
const TEXT = /^[^*]+\*?$/

/** The form of a row's `from`, or null when no app can ever match it. */
export function parseFrom(from: string): RowFrom | null {
  if (from.startsWith('file:')) {
    const path = FILE.exec(from)?.[1]
    return path === undefined ? null : { form: 'file', path }
  }
  if (from.startsWith('peer:')) {
    const name = PEER.exec(from)?.[1]
    return name === undefined ? null : { form: 'peer', name }
  }
  const basalt = BASALT.test(from)
  if (basalt && from.includes(' ')) {
    const m = COMMAND.exec(from)
    if (m === null) return null
    return { form: 'command', verb: m[1] as string, words: (m[2] ?? '').split(' ').filter(Boolean) }
  }
  if (!WORD.test(from)) return null
  const hash = from.indexOf('#')
  if (hash < 0) {
    if (!basalt) return TEXT.test(from) ? { form: 'text', needle: from } : null
    return MODULE_NAME.test(from) ? { form: 'import', module: from } : null
  }
  const module = from.slice(0, hash)
  const path = SYMBOL_PATH.exec(from.slice(hash + 1))
  if (!MODULE_NAME.test(module) || path === null) return null
  const member = (path[2] ?? '').slice(1)
  return { form: 'import', module, symbol: path[1] as string, ...(member ? { member } : {}) }
}

export interface TokenShift extends Dated {
  token: string
  from: string
  to: string
}
export interface TokenRename extends Dated {
  from: string
  to: string
}
export interface StorageRow extends Dated {
  key: string
  action: string
  to?: string
}
export interface UrlRow extends Dated {
  store: string
  golden?: string
}
export interface AttrRow extends Dated {
  from: string
  to?: string
}
export interface RuleRow extends Dated {
  old: string
  new?: string
  severity?: string
}

export interface MigrationFile {
  /** `areas/<name>.json`, relative to `migrations/`. */
  source: string
  /** Semver range of the versions this file migrates from (the 1.x floor); absent = any version. */
  from?: string
  profiles?: string[]
  rows: MigrationRow[]
  tokens: { renamed: TokenRename[]; valueShifts: TokenShift[] }
  storage: StorageRow[]
  urls: UrlRow[]
  attrs: AttrRow[]
  rules: RuleRow[]
}

export type Version = readonly [number, number, number]

const VERSION = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/

/** `x.y.z` (optionally `-pre`) or null. A partial or prefixed version is not a version. */
export function parseVersion(text: string): { v: Version; pre: string | null } | null {
  const m = VERSION.exec(text)
  if (m === null) return null
  return { v: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] ?? null }
}

function compare(a: ReturnType<typeof parseVersion> & object, b: typeof a): number {
  for (let i = 0; i < 3; i++) {
    const d = (a.v[i] ?? 0) - (b.v[i] ?? 0)
    if (d !== 0) return d
  }
  if (a.pre === b.pre) return 0
  if (a.pre === null) return 1
  if (b.pre === null) return -1
  return a.pre < b.pre ? -1 : 1
}

/** A comparator operand: `1`, `1.40`, `1.40.3` (missing parts are zero), or null. */
function parsePartial(
  text: string,
): { parts: number[]; version: NonNullable<ReturnType<typeof parseVersion>> } | null {
  const m = /^(\d+)(?:\.(\d+|x|\*))?(?:\.(\d+|x|\*))?(?:-([0-9A-Za-z.-]+))?$/.exec(text)
  if (m === null) return null
  const parts: number[] = []
  for (const g of [m[1], m[2], m[3]]) {
    if (g === undefined || g === 'x' || g === '*') break
    parts.push(Number(g))
  }
  const v: Version = [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0]
  return { parts, version: { v, pre: m[4] ?? null } }
}

function matchesComparator(
  version: NonNullable<ReturnType<typeof parseVersion>>,
  token: string,
): boolean | null {
  if (token === '*' || token === 'x') return true
  const op = /^(>=|<=|>|<|=)?(.+)$/.exec(token)
  const operand = op?.[2] === undefined ? null : parsePartial(op[2])
  if (op === null || operand === null) return null
  const symbol = op[1] ?? ''
  const cmp = compare(version, operand.version)
  if (symbol === '>=') return cmp >= 0
  if (symbol === '>')
    return cmp > 0 && !(operand.parts.length < 3 && sameLead(version, operand.parts))
  if (symbol === '<=')
    return cmp <= 0 || (operand.parts.length < 3 && sameLead(version, operand.parts))
  if (symbol === '<') return cmp < 0
  // `=` or bare: a full version is equality, a partial one (`2`, `2.1`) is an x-range.
  return operand.parts.length === 3 ? cmp === 0 : sameLead(version, operand.parts)
}

function sameLead(
  version: NonNullable<ReturnType<typeof parseVersion>>,
  parts: readonly number[],
): boolean {
  return parts.every((p, i) => version.v[i] === p)
}

/** Whether `version` is in `range`: comparators ANDed by spaces, sets ORed by `||`. Throws on junk. */
export function satisfies(version: string, range: string): boolean {
  const v = parseVersion(version)
  if (v === null) throw new Error(`unparseable version '${version}'`)
  return range.split('||').some((set) => {
    const tokens = set.trim().split(/\s+/).filter(Boolean)
    if (tokens.length === 0) throw new Error(`unparseable range '${range}'`)
    return tokens.every((token) => {
      const ok = matchesComparator(v, token)
      if (ok === null) throw new Error(`unparseable range '${range}'`)
      return ok
    })
  })
}

function fail(source: string, why: string): never {
  throw new Error(`migrations/${source}: ${why}`)
}

function list<T>(value: unknown, source: string, field: string, ok: (x: Item) => boolean): T[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) fail(source, `'${field}' must be an array`)
  for (const item of value) {
    if (typeof item !== 'object' || item === null || !ok(item as Item)) {
      fail(source, `'${field}' holds an entry of the wrong shape`)
    }
  }
  return value as T[]
}

type Field = 'id' | 'kind' | 'from' | 'to' | 'token' | 'key' | 'action' | 'store' | 'old' | 'since'
type Item = Partial<Record<Field, unknown>>
interface RawFile {
  schema?: unknown
  from?: unknown
  to?: unknown
  profiles?: unknown
  rows?: unknown
  tokens?: { renamed?: unknown; valueShifts?: unknown }
  storage?: unknown
  urls?: unknown
  attrs?: unknown
  rules?: unknown
}

const isStr = (x: unknown): x is string => typeof x === 'string' && x.length > 0

/** Whether `since` is a stable `x.y.z` or the unreleased placeholder. */
export function isSince(since: unknown): since is string {
  return since === UNRELEASED || (isStr(since) && parseVersion(since)?.pre === null)
}

/** Whether the change `since` names came after the version `from`. */
export function newerThan(since: string, from: string): boolean {
  if (since === UNRELEASED) return true
  const a = parseVersion(since)
  const b = parseVersion(from)
  if (a === null || b === null)
    throw new Error(`unparseable version '${a === null ? since : from}'`)
  return compare(a, b) > 0
}

/** Parse and validate one rows file. Throws an `Error` naming the file on a shape it cannot use. */
export function parseMigrationFile(source: string, text: string): MigrationFile {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return fail(source, 'not valid JSON')
  }
  if (typeof raw !== 'object' || raw === null) return fail(source, 'not a JSON object')
  const o = raw as RawFile
  if (o.schema !== 1) return fail(source, `schema must be 1, got ${JSON.stringify(o.schema)}`)
  if (o.from !== undefined) {
    if (!isStr(o.from)) fail(source, `'from' must be a string`)
    try {
      satisfies('0.0.0', o.from)
    } catch {
      fail(source, `'from' is not a version range: '${o.from}'`)
    }
  }

  const dated = <T>(value: unknown, field: string, ok: (x: Item) => boolean): T[] =>
    list<T>(value, source, field, (x) => ok(x) && isSince(x.since))
  const tokens = o.tokens ?? {}
  return {
    source,
    ...(isStr(o.from) ? { from: o.from } : {}),
    ...(Array.isArray(o.profiles) ? { profiles: o.profiles.filter(isStr) } : {}),
    rows: dated<MigrationRow>(o.rows, 'rows', (r) => isStr(r.id) && isStr(r.kind) && isStr(r.from)),
    tokens: {
      renamed: dated<TokenRename>(tokens.renamed, 'tokens.renamed', (r) => isStr(r.from)),
      valueShifts: dated<TokenShift>(tokens.valueShifts, 'tokens.valueShifts', (r) =>
        isStr(r.token),
      ),
    },
    storage: dated<StorageRow>(o.storage, 'storage', (r) => isStr(r.key) && isStr(r.action)),
    urls: dated<UrlRow>(o.urls, 'urls', (r) => isStr(r.store)),
    attrs: dated<AttrRow>(o.attrs, 'attrs', (r) => isStr(r.from)),
    rules: dated<RuleRow>(o.rules, 'rules', (r) => isStr(r.old)),
  }
}

function jsonFiles(dir: string): string[] {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isFile() && e.name.endsWith('.json'))
      .map((e) => e.name)
      .toSorted()
  } catch {
    return []
  }
}

/** Every rows file the package carries: `migrations/areas/*.json`. */
export function loadMigrationFiles(pkgRoot: string): MigrationFile[] {
  const base = join(pkgRoot, 'migrations')
  return jsonFiles(join(base, 'areas')).map((name) =>
    parseMigrationFile(`areas/${name}`, readFileSync(join(base, 'areas', name), 'utf8')),
  )
}

/**
 * The app files a `file:` row replaces: file name without `.tsx` to the shipped import its `to`
 * names.
 */
export function replacedFiles(pkgRoot: string): Map<string, string> {
  const found = new Map<string, string>()
  for (const row of loadMigrationFiles(pkgRoot).flatMap((f) => f.rows)) {
    const from = parseFrom(row.from)
    if (from?.form !== 'file' || row.to === undefined) continue
    found.set(from.path.slice(from.path.lastIndexOf('/') + 1, -'.tsx'.length), row.to)
  }
  return found
}

/** Every entry of a file, across its lists. */
export function entriesOf(file: MigrationFile): Dated[] {
  return [
    ...file.rows,
    ...file.tokens.renamed,
    ...file.tokens.valueShifts,
    ...file.storage,
    ...file.urls,
    ...file.attrs,
    ...file.rules,
  ]
}

/** Whether a file speaks to an app coming from `from`: its own `from` range holds it, or it has none. */
export const inRange = (file: MigrationFile, from: string): boolean =>
  file.from === undefined || satisfies(from, file.from)

/** What `--from` selects: of the files in range, the entries newer than it. An empty file drops out. */
export function newerFiles(files: readonly MigrationFile[], from: string): MigrationFile[] {
  const newer = <T extends Dated>(items: readonly T[]): T[] =>
    items.filter((item) => newerThan(item.since, from))
  return files
    .filter((f) => inRange(f, from))
    .map((f) => ({
      ...f,
      rows: newer(f.rows),
      tokens: { renamed: newer(f.tokens.renamed), valueShifts: newer(f.tokens.valueShifts) },
      storage: newer(f.storage),
      urls: newer(f.urls),
      attrs: newer(f.attrs),
      rules: newer(f.rules),
    }))
    .filter((f) => entriesOf(f).length > 0)
}
