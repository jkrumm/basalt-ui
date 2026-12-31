/**
 * `basalt-ui migrate --from <version> --profile <p> [--json] [--check]`
 * (docs/v3/concepts/migration-release.md 3.3).
 *
 * Reads the app's imports (the census), selects the migration rows newer than `--from` whose
 * `from` (`parseFrom` in rows.ts) the app matches, and prints what changes. A `file:` row (a copy
 * the app holds) applies at any `--from`. Never writes, never touches the network.
 * `--check` exits 1 while a removed symbol is still imported, a legacy scheme-attribute
 * selector remains, or a legacy-namespace storage or url key has no row.
 *
 * `--json` shape: `MigrateReport` below, `schema: 1`. Changing a field name is a schema bump.
 */
import { dirname, join, relative, resolve, sep } from 'node:path'
import { parseArgs } from 'node:util'

import { locateInstall } from '../install-root'
import { profilesAt, readManifest } from '../manifest'

import { ID_CHAR } from '../../vite/reach'
import { findCommand, findFile, findText, takeCensus } from './census'
import { BRIDGE_IMPORT, lostClasses } from './lost-classes'
import type { ClassUse, LostClass } from './lost-classes'
import type { Census } from './census'
import { PROFILES, inRange, loadMigrationFiles, newerFiles, parseFrom, parseVersion } from './rows'
import type {
  AttrRow,
  MigrationFile,
  MigrationRow,
  Profile,
  RowFrom,
  RuleRow,
  StorageRow,
  TokenRename,
  TokenShift,
  UrlRow,
} from './rows'

export { PROFILES } from './rows'

const OPTIONS = {
  from: { type: 'string' },
  profile: { type: 'string' },
  json: { type: 'boolean' },
  check: { type: 'boolean' },
} as const

/** A symbol the migration removes from the old name: importing it still is a failure under `--check`. */
export const REMOVING = new Set(['removed', 'renamed', 'moved'])
export const REMOVING_PROP = new Set(['removed-prop', 'renamed-prop'])
/** Always a legacy selector, rows or not (the 2.x scheme attribute). */
const BUILTIN_SELECTOR = '[data-mantine-color-scheme'

export interface ReportRow extends MigrationRow {
  /** Rows file the row came from, relative to `migrations/`. */
  source: string
  /** `file:line` places the app imports, declares or uses what the row's `from` names. */
  at: string[]
}

/** An `attrs` row, or the built-in selector, which carries no `since`: it is a finding at every version. */
export type LegacySelector = Omit<AttrRow, 'since'> & { since?: string }

export interface Failure {
  reason: 'removed-symbol' | 'legacy-selector' | 'unknown-storage-key' | 'unknown-url-key'
  detail: string
  at: string[]
}

export interface MigrateReport {
  schema: 1
  from: string
  profile: Profile
  /** The profiles rows were selected for: `--profile` and every one a manifest here declares. */
  profiles: Profile[]
  /** Number of ts, tsx, astro and css files scanned (never 0: that is an error). */
  scanned: number
  /** Rows files holding at least one entry newer than `--from`. */
  sources: string[]
  /** Rows whose `from` the app matches: an import, a command, a declared peer or a word. */
  rows: ReportRow[]
  tokens: {
    renamed: (TokenRename & { at: string[] })[]
    valueShifts: (TokenShift & { at: string[] })[]
  }
  storage: (StorageRow & { at: string[] })[]
  /** Passed through: a url store has no import to census. */
  urls: UrlRow[]
  attrs: (LegacySelector & { at: string[] })[]
  /** Passed through: a lint rule row has no import to census. */
  rules: RuleRow[]
  /** Class names the app writes that the 3.x theme does not emit; empty when every profile is `tokens`. */
  lostClasses: LostClass[]
  /** `md:` and `xl:` uses, which emit at other widths than Tailwind's; empty when every profile is `tokens`. */
  movedBreakpoints: ClassUse[]
  /** Imported basalt-ui symbols (`module#name`) that no row of any version mentions. */
  unmapped: { symbol: string; at: string[] }[]
  /** Legacy-namespace keys (the 2.x and `basalt-*` prefixes) the app uses that no row maps. */
  unknownKeys: { store: 'storage' | 'url'; key: string; at: string[] }[]
  /** What `--check` fails on; present with or without `--check`. */
  failures: Failure[]
}

const isBasalt = (key: string): boolean => /^basalt-ui(?:[/#]|$)/.test(key)

function rowApplies(present: readonly Profile[], profiles: readonly string[] | undefined): boolean {
  return profiles === undefined || present.some((p) => profiles.includes(p))
}

/**
 * `--profile` and every profile a manifest declares for the scanned tree: the roots of the install at
 * or above `cwd`, and of each install a package below it holds. A mixed workspace gets the rows of all
 * of them in one run; a manifest this version cannot read adds none.
 */
function presentProfiles(profile: Profile, cwd: string, census: Census): Profile[] {
  const present = new Set<Profile>([profile])
  const install = locateInstall(resolve(cwd), profile)
  if ('manifest' in install) {
    const scope = relative(install.installRoot, resolve(cwd)).split(sep).join('/')
    for (const p of profilesAt(install.manifest, scope)) present.add(p)
  }
  for (const file of census.config.keys()) {
    if (!file.endsWith('/package.json')) continue
    const read = readManifest(join(cwd, dirname(file)))
    if (read === null || 'error' in read) continue
    for (const p of profilesAt(read.manifest, '')) present.add(p)
  }
  return PROFILES.filter((p) => present.has(p))
}

const escapeRe = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

type ImportFrom = Extract<RowFrom, { form: 'import' }>

/** Whether a module or `module#symbol` the app imports is the one a row's pattern (`*` globs) names. */
function globbed(pattern: string): (value: string) => boolean {
  if (!pattern.includes('*')) return (value) => value === pattern
  const re = new RegExp(`^${pattern.split('*').map(escapeRe).join('.*')}$`)
  return (value) => re.test(value)
}

/** The census keys (`module#symbol`, or the modules for a symbol-less row) an import row names. */
function importKeys(census: Census, from: ImportFrom): string[] {
  const module = globbed(from.module)
  if (from.symbol === undefined || from.symbol === '*') {
    return [...census.modules.keys()].filter(module)
  }
  return [...census.symbols.keys()].filter((key) => {
    const hash = key.indexOf('#')
    return key.slice(hash + 1) === from.symbol && module(key.slice(0, hash))
  })
}

/** A comment or a quoted string starting here, as the index after it; `from` when neither does. */
function skipped(text: string, from: number, spansLines: boolean): number {
  const two = text.slice(from, from + 2)
  if (two === '//') {
    const end = text.indexOf('\n', from)
    return end === -1 ? text.length : end
  }
  if (two === '/*') {
    const end = text.indexOf('*/', from + 2)
    return end === -1 ? text.length : end + 2
  }
  const quote = text[from] as string
  if (!'"\'`'.includes(quote)) return from
  for (let i = from + 1; i < text.length; i++) {
    if (text[i] === '\\') i++
    else if (text[i] === quote) return i + 1
    // Inside braces an unclosed quote on its line is JSX text (`<b>don't</b>`), not a string.
    else if (text[i] === '\n' && !spansLines && quote !== '`') break
  }
  return from
}

/**
 * The attribute names of the opening tag whose element name ends at `from`: what sits outside every
 * brace, type argument, string and comment, up to the closing `>`.
 */
function tagAttributes(text: string, from: number): string {
  let names = ''
  let braces = 0
  let angles = 0
  for (let i = from; i < text.length; i++) {
    const end = skipped(text, i, braces === 0 && angles === 0)
    if (end !== i) {
      names += ' '
      i = end - 1
      continue
    }
    const ch = text[i] as string
    if (ch === '=' && text[i + 1] === '>') i++
    else if ('{(['.includes(ch)) braces++
    else if ('})]'.includes(ch)) braces--
    else if (braces === 0 && ch === '<') angles++
    else if (braces === 0 && ch === '>') {
      if (angles === 0) break
      angles--
    } else if (braces === 0 && angles === 0) {
      names += ch
      continue
    }
    names += ' '
  }
  return names
}

/**
 * Whether an importing file still writes the removed member: for a prop row, the attribute inside
 * the component's own opening tag; for a compound member, `Local.member`.
 */
function memberStillUsed(census: Census, key: string, member: string, kind: string): boolean {
  const name = escapeRe(member)
  for (const [file, local] of census.importers.get(key) ?? []) {
    const text = census.text.get(file) ?? ''
    const at = escapeRe(local)
    if (!REMOVING_PROP.has(kind)) {
      if (new RegExp(`(?<!${ID_CHAR})${at}\\.${name}(?!${ID_CHAR})`, 'u').test(text)) return true
      continue
    }
    const attribute = new RegExp(`(?<!${ID_CHAR}|[:-])${name}(?!${ID_CHAR}|[:-])`, 'u')
    for (const tag of text.matchAll(new RegExp(`<${at}(?!${ID_CHAR})`, 'gu'))) {
      if (attribute.test(tagAttributes(text, tag.index + tag[0].length))) return true
    }
  }
  return false
}

/** Where the app matches the row's `from`, and whether that is a removed basalt-ui thing still in use. */
function matchRow(row: MigrationRow, census: Census): { at: string[]; removed: boolean } {
  const from = parseFrom(row.from) ?? { form: 'text' as const, needle: row.from }
  if (from.form === 'file') return { at: findFile(census, from.path), removed: false }
  if (from.form === 'peer') return { at: census.peers.get(from.name) ?? [], removed: false }
  if (from.form === 'command') {
    return { at: findCommand(census, from.verb, from.words), removed: false }
  }
  if (from.form === 'text') {
    const needle = from.needle.endsWith('*') ? from.needle.slice(0, -1) : from.needle
    return { at: findText(census, needle), removed: false }
  }
  const keys = importKeys(census, from)
  const symbol = from.symbol === '*' ? undefined : from.symbol
  const places = symbol === undefined ? census.modules : census.symbols
  const at = [...new Set(keys.flatMap((key) => places.get(key) ?? []))]
  if (at.length === 0 || !isBasalt(from.module)) return { at, removed: false }
  const { member } = from
  if (member === undefined) {
    return { at, removed: from.symbol !== '*' && REMOVING.has(row.kind) }
  }
  const removing = REMOVING.has(row.kind) || REMOVING_PROP.has(row.kind)
  return {
    at,
    removed: removing && keys.some((key) => memberStillUsed(census, key, member, row.kind)),
  }
}

function mapped(key: string, rows: readonly MigrationRow[]): boolean {
  const hash = key.indexOf('#')
  return rows.some((r) => {
    const from = parseFrom(r.from)
    if (from?.form !== 'import') return false
    if (!globbed(from.module)(key.slice(0, hash))) return false
    return from.symbol === undefined || from.symbol === '*' || from.symbol === key.slice(hash + 1)
  })
}

/** A `file:` row states what the tree holds, not what a version changed: any `--from` has it. */
const standing = (row: MigrationRow): boolean => parseFrom(row.from)?.form === 'file'

export interface ReportInput {
  from: string
  profile: Profile
}

/** The whole report for an app tree. Throws an `Error` for anything the caller must exit 1 on. */
export function buildReport(input: ReportInput, cwd: string, pkgRoot: string): MigrateReport {
  const census = takeCensus(cwd)
  if (census.files.length === 0) {
    throw new Error(
      `scanned 0 files under ${cwd} (looked for ts, tsx, astro and css); run it in the app directory.`,
    )
  }
  const profiles = presentProfiles(input.profile, cwd, census)
  // Every version's entries decide which keys and symbols are mapped; the newer ones are the worklist.
  const known = loadMigrationFiles(pkgRoot).filter(
    (f) => rowApplies(profiles, f.profiles) && inRange(f, input.from),
  )
  const files: MigrationFile[] = newerFiles(known, input.from)
  const knownRows = known.flatMap((f) => f.rows)
  const allRows = [
    ...files.flatMap((f) =>
      f.rows.filter((r) => !standing(r)).map((r) => ({ ...r, source: f.source })),
    ),
    ...known.flatMap((f) => f.rows.filter(standing).map((r) => ({ ...r, source: f.source }))),
  ]
  const failures: Failure[] = []

  const rows: ReportRow[] = []
  for (const row of allRows) {
    if (!rowApplies(profiles, row.profiles)) continue
    const { at, removed } = matchRow(row, census)
    if (at.length === 0) continue
    rows.push({ ...row, at })
    if (removed) {
      failures.push({
        reason: 'removed-symbol',
        detail: `${row.from} (${row.id}) is removed and still imported`,
        at,
      })
    }
  }

  const present = <T>(items: readonly T[], needle: (item: T) => string): (T & { at: string[] })[] =>
    items.flatMap((item) => {
      const at = findText(census, needle(item))
      return at.length === 0 ? [] : [{ ...item, at }]
    })

  const attrs = present(
    [...files.flatMap((f): LegacySelector[] => f.attrs), { from: BUILTIN_SELECTOR }].map((a) => ({
      ...a,
      from: a.from.endsWith(']') ? a.from.slice(0, -1) : a.from,
    })),
    (a) => a.from,
  )
  const seenSelectors = new Set<string>()
  const legacy = attrs.filter((a) => !seenSelectors.has(a.from) && seenSelectors.add(a.from))
  for (const a of legacy) {
    failures.push({
      reason: 'legacy-selector',
      detail: `legacy selector ${a.from}] is still in use`,
      at: a.at,
    })
  }

  const storage = present(
    files.flatMap((f) => f.storage),
    (s) => s.key,
  )
  const knownKeys = new Set(
    known.flatMap((f) => f.storage.flatMap((s) => [s.key, ...(s.to === undefined ? [] : [s.to])])),
  )
  const knownUrlStores = known.flatMap((f) => f.urls)
  const unknownKeys: MigrateReport['unknownKeys'] = []
  for (const [key, at] of census.storageKeys) {
    if (!knownKeys.has(key)) unknownKeys.push({ store: 'storage', key, at })
  }
  for (const [key, at] of census.urlKeys) {
    if (!knownUrlStores.some((u) => u.store.includes(key)))
      unknownKeys.push({ store: 'url', key, at })
  }
  for (const u of unknownKeys) {
    failures.push({
      reason: u.store === 'storage' ? 'unknown-storage-key' : 'unknown-url-key',
      detail: `${u.store} key '${u.key}' is in a legacy namespace and no row maps it`,
      at: u.at,
    })
  }

  const unmapped = [...census.symbols]
    .filter(([key]) => isBasalt(key) && !mapped(key, knownRows))
    .map(([symbol, at]) => ({ symbol, at }))
    .toSorted((a, b) => a.symbol.localeCompare(b.symbol))
  // A tokens app keeps its own Tailwind theme, or has none.
  const classes = profiles.every((p) => p === 'tokens')
    ? { lost: [], moved: [] }
    : lostClasses(census)

  return {
    schema: 1,
    from: input.from,
    profile: input.profile,
    profiles,
    scanned: census.files.length,
    sources: files.map((f) => f.source),
    rows,
    tokens: {
      renamed: present(
        files.flatMap((f) => f.tokens.renamed),
        (t) => t.from,
      ),
      valueShifts: present(
        files.flatMap((f) => f.tokens.valueShifts),
        (t) => t.token,
      ),
    },
    storage,
    urls: files.flatMap((f) => f.urls),
    attrs: legacy,
    rules: files.flatMap((f) => f.rules),
    unmapped,
    unknownKeys,
    failures,
    lostClasses: classes.lost,
    movedBreakpoints: classes.moved,
  }
}

function classLines(report: MigrateReport): string[] {
  const lines: string[] = []
  const section = (title: string, uses: readonly ClassUse[]): void => {
    if (uses.length === 0) return
    lines.push(title)
    for (const u of uses) lines.push(`  ${u.name}  ${u.count}  at ${u.at[0] ?? ''}`)
  }
  section(
    `classes that no longer emit, restored by @import '${BRIDGE_IMPORT}' after tailwind.css:`,
    report.lostClasses.filter((c) => c.bridge),
  )
  section(
    'classes that no longer emit, rewrite each on a basalt theme name:',
    report.lostClasses.filter((c) => !c.bridge),
  )
  section(
    'breakpoints that moved (md is 840px, not 768px; xl is 1200px, not 1280px):',
    report.movedBreakpoints,
  )
  return lines
}

function formatReport(report: MigrateReport): string {
  const others = report.profiles.filter((p) => p !== report.profile)
  const also = others.length === 0 ? '' : ` (and ${others.join(', ')} from the manifest)`
  const lines = [
    `basalt-ui migrate: from ${report.from}, profile ${report.profile}${also}: ${report.scanned} files scanned, ${report.rows.length} rows apply`,
  ]
  for (const row of report.rows) {
    lines.push(
      `  ${row.id}  ${row.since}  ${row.kind}  ${row.from}${row.to === undefined ? '' : ` -> ${row.to}`}${row.manual === true ? '  [manual]' : ''}`,
    )
    if (row.note !== undefined) lines.push(`    ${row.note}`)
    if (row.example !== undefined) {
      const indent = (text: string): string => text.replaceAll('\n', '\n        ')
      lines.push(
        `    before: ${indent(row.example.before)}`,
        `    after:  ${indent(row.example.after)}`,
      )
    }
    if (row.verify !== undefined) lines.push(`    verify: ${row.verify}`)
    lines.push(
      `    at ${row.at.slice(0, 5).join(', ')}${row.at.length > 5 ? `, +${row.at.length - 5} more` : ''}`,
    )
  }
  for (const t of report.tokens.renamed)
    lines.push(`  token ${t.from} -> ${t.to}  at ${t.at[0] ?? ''}`)
  for (const t of report.tokens.valueShifts)
    lines.push(`  token ${t.token}: ${t.from} -> ${t.to}  at ${t.at[0] ?? ''}`)
  for (const s of report.storage)
    lines.push(
      `  storage ${s.key}: ${s.action}${s.to === undefined ? '' : ` -> ${s.to}`}  at ${s.at[0] ?? ''}`,
    )
  for (const a of report.attrs)
    lines.push(
      `  selector ${a.from}]${a.to === undefined ? '' : ` -> ${a.to}`}  at ${a.at[0] ?? ''}`,
    )
  for (const r of report.rules)
    lines.push(`  rule ${r.old}${r.new === undefined ? '' : ` -> ${r.new}`}`)
  for (const u of report.urls) lines.push(`  url ${u.store}`)
  lines.push(...classLines(report))
  if (report.unmapped.length > 0) {
    lines.push(`unmapped (imported, no row): ${report.unmapped.map((u) => u.symbol).join(', ')}`)
  }
  for (const f of report.failures) lines.push(`FAIL ${f.reason}: ${f.detail}  at ${f.at[0] ?? ''}`)
  return lines.join('\n')
}

/**
 * The `migrate` verb. Exit 1 on an unknown flag, a missing `--profile` or `--from`, a `--from` that
 * is not `x.y.z`, an unknown profile, unreadable rows, a scan of 0 files, and, under `--check`,
 * any failure.
 */
export function migrate(flags: readonly string[], cwd: string, pkgRoot: string): number {
  try {
    const { values } = parseArgs({
      args: [...flags],
      options: OPTIONS,
      strict: true,
      allowPositionals: false,
    })
    if (values.from === undefined) throw new Error('--from <version> is required.')
    if (parseVersion(values.from) === null)
      throw new Error(`--from '${values.from}' is not a version (x.y.z).`)
    const profile = PROFILES.find((p) => p === values.profile)
    if (profile === undefined) {
      throw new Error(
        values.profile === undefined
          ? `--profile is required (${PROFILES.join(' | ')}).`
          : `--profile '${values.profile}' is not one of ${PROFILES.join(' | ')}.`,
      )
    }
    const report = buildReport({ from: values.from, profile }, cwd, pkgRoot)
    console.log(values.json === true ? JSON.stringify(report, null, 2) : formatReport(report))
    return values.check === true && report.failures.length > 0 ? 1 : 0
  } catch (err) {
    const accepted = Object.keys(OPTIONS)
      .map((k) => `--${k}`)
      .join(' ')
    console.error(
      `basalt-ui migrate: ${err instanceof Error ? err.message : String(err)} Accepted: ${accepted}\n`,
    )
    return 1
  }
}
