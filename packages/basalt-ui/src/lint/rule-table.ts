/**
 * The rule table: the one source for basalt's own lint ids and the preset input (guardrails
 * sections 4, 9, 10). 2.x kept five hand-synced registries and they
 * drifted; every list below is derived from the table, never typed beside it.
 *
 * A rule family (class, import-bypass, structure) declares its ids with `defineRules` in its own
 * module and adds one line to `FAMILIES` in `./index.ts`; `mergeTables` then validates them as one
 * table.
 */
import type { FormContext, Visitor } from './factory'

/** The plugin namespace every id is reported and waived under: `basalt/<id>`. */
export const PLUGIN_NAME = 'basalt'

/** `tokens` has no oxlint preset; `repo` ships in no preset (basalt-ui's own dogfood only). */
export type Profile = 'bridge' | 'parts' | 'app' | 'repo' | 'site'
export const PROFILES: readonly Profile[] = ['bridge', 'parts', 'app', 'repo', 'site']

/**
 * Zones a rule can be off in (section 6). Zone A, app code, switches nothing off. Zone B, `bespoke`,
 * is a directory a consumer names in `manifest.bespoke` for a surface it draws itself (a game table):
 * only the forms that deny positioned geometry, hand-drawn marks and a chart package no kind covers
 * are off there, plus the bought `require-static-classes`, which preset.ts writes off for the zone
 * (not from this table: its `zonesOff.bespoke` stays empty).
 */
export type Zone = 'ejected' | 'seed' | 'vendored' | 'bespoke'
export const ZONES: readonly Zone[] = ['ejected', 'seed', 'vendored', 'bespoke']

export type Family = 'class' | 'import' | 'structure'

type FormBase = {
  /** Kebab-case, unique within its rule; the diagnostic's messageId. */
  readonly id: string
  /** The fix the message names: a token, component or step, never only "not allowed". */
  readonly fix: string
  /** The next rung of the bending ladder when the fix does not fit. */
  readonly next: string
  /** One fixture file per form, unique across the table: the form count is this list. */
  readonly fixture: string
  /** `false` builds the form but runs nothing. */
  readonly enabled?: boolean
  /**
   * Zones this one form is off in, where the rest of its rule stays on. The preset writes the id
   * into the rule's `formsOff` option for the files of that zone; the rule needs `schema` for it.
   */
  readonly zonesOff?: readonly Zone[]
  /** Required when `enabled` is false: why the form is off and what turns it on. */
  readonly reason?: string
}

/** A form `classPatternRule` runs: `pattern` is tested against each class token. */
export type ClassForm = FormBase & { readonly pattern: RegExp; readonly detect?: never }

/** A form with its own AST detector; it reports through `ctx.report` with this form's message. */
export type AstForm = FormBase & {
  readonly detect: (ctx: FormContext) => Visitor
  readonly pattern?: never
}

export type Form = ClassForm | AstForm

export type RuleEntry = {
  readonly family: Family
  readonly profiles: readonly Profile[]
  readonly zonesOff?: readonly Zone[]
  /**
   * The rule runs only where the manifest declares this: `locales`, two or more languages. The
   * shipped preset files list it `off`; `sync` renders it `error` for such an install.
   */
  readonly needs?: 'locales'
  /**
   * A new rule in its first release (MAINTAINING.md § Guards): the preset writes it at `warn` and
   * `basalt-ui lint` prints its findings without failing. Removing it promotes the rule to `error`.
   */
  readonly grace?: true
  /** The recorded defect or reproduced trap the rule stops (section 1.3: no record, no rule). */
  readonly defect: string
  /** May be empty for an id registered ahead of its body. */
  readonly forms: readonly Form[]
  /** JSON schema of the rule's options (ESLint rejects options a rule declares no schema for). */
  readonly schema?: readonly unknown[]
  /**
   * Rule options the preset writes for a profile, in the rule's option-array shape. A profile
   * absent here gets none. `tw-off-law` stands its parts-only forms down on `{ profile: 'bridge' }`.
   */
  readonly profileOptions?: Readonly<Partial<Record<Profile, readonly unknown[]>>>
}

export type RuleTable = Readonly<Record<string, RuleEntry>>

export class RuleTableError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`Invalid rule table:\n- ${problems.join('\n- ')}`)
    this.name = 'RuleTableError'
  }
}

const KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const BARE_DENIAL = /^\s*(?:not allowed|forbidden|disallowed|banned|invalid|don'?t|do not)\.?\s*$/i

export const isClassForm = (form: Form): form is ClassForm => form.pattern !== undefined
export const isEnabled = (form: Form): boolean => form.enabled !== false

function formProblems(ruleId: string, form: Form): string[] {
  const at = `${ruleId}/${form.id}`
  const problems: string[] = []
  if (!KEBAB.test(form.id)) problems.push(`${at}: form id is not kebab-case`)
  for (const field of ['fix', 'next'] as const) {
    const text = form[field]?.trim() ?? ''
    if (text === '') problems.push(`${at}: no ${field} text`)
    else if (BARE_DENIAL.test(text)) problems.push(`${at}: ${field} names no fix ("${text}")`)
    else if (text.includes('{{')) problems.push(`${at}: ${field} must not contain "{{"`)
  }
  const fixture = form.fixture?.trim() ?? ''
  if (fixture === '') problems.push(`${at}: no fixture path`)
  else if (fixture.startsWith('/') || fixture.split('/').includes('..')) {
    problems.push(`${at}: fixture path must be relative to the fixtures root`)
  }
  if (form.enabled === false && (form.reason?.trim() ?? '') === '') {
    problems.push(`${at}: a disabled form needs a reason`)
  }
  const hasPattern = form.pattern !== undefined
  const hasDetect = form.detect !== undefined
  if (hasPattern === hasDetect) problems.push(`${at}: needs exactly one of pattern or detect`)
  if (form.pattern && /[gy]/.test(form.pattern.flags)) {
    problems.push(`${at}: pattern must not be global or sticky (lastIndex carries between tokens)`)
  }
  return problems
}

function tableProblems(entries: readonly (readonly [string, RuleEntry])[]): string[] {
  const problems: string[] = []
  const seenIds = new Set<string>()
  const seenFixtures = new Map<string, string>()
  for (const [id, entry] of entries) {
    if (seenIds.has(id)) problems.push(`${id}: duplicate rule id`)
    seenIds.add(id)
    if (!KEBAB.test(id)) problems.push(`${id}: rule id is not kebab-case`)
    if (entry.profiles.length === 0) problems.push(`${id}: no profile`)
    for (const profile of Object.keys(entry.profileOptions ?? {}) as Profile[]) {
      if (!PROFILES.includes(profile))
        problems.push(`${id}: options for unknown profile "${profile}"`)
      else if (!entry.profiles.includes(profile)) {
        problems.push(`${id}: options for profile "${profile}", which does not run the rule`)
      }
      if (entry.schema === undefined) problems.push(`${id}: profile options need a schema`)
    }
    for (const profile of entry.profiles) {
      if (!PROFILES.includes(profile)) problems.push(`${id}: unknown profile "${profile}"`)
    }
    for (const zone of entry.zonesOff ?? []) {
      if (!ZONES.includes(zone)) problems.push(`${id}: unknown zone "${zone}"`)
    }
    if (entry.defect.trim() === '') problems.push(`${id}: no recorded defect`)
    const formIds = new Set<string>()
    for (const form of entry.forms) {
      for (const zone of form.zonesOff ?? []) {
        if (!ZONES.includes(zone)) problems.push(`${id}/${form.id}: unknown zone "${zone}"`)
      }
      if (form.zonesOff?.length && entry.schema === undefined) {
        problems.push(`${id}/${form.id}: a form zone needs a rule schema for formsOff`)
      }
      if (formIds.has(form.id)) problems.push(`${id}/${form.id}: duplicate form id`)
      formIds.add(form.id)
      problems.push(...formProblems(id, form))
      const owner = seenFixtures.get(form.fixture)
      if (owner) problems.push(`${id}/${form.id}: fixture ${form.fixture} already used by ${owner}`)
      else seenFixtures.set(form.fixture, `${id}/${form.id}`)
    }
  }
  return problems
}

function assertValid(entries: readonly (readonly [string, RuleEntry])[]): void {
  const problems = tableProblems(entries)
  if (problems.length > 0) throw new RuleTableError(problems)
}

/** Declare one family's ids. Throws `RuleTableError` naming every problem at once. */
export function defineRules<const T extends Record<string, RuleEntry>>(table: T): Readonly<T> {
  assertValid(Object.entries(table))
  return Object.freeze(table)
}

/** Join the families into the one table; a rule id in two families throws. */
export function mergeTables(tables: readonly RuleTable[]): RuleTable {
  const entries = tables.flatMap((table) => Object.entries(table))
  assertValid(entries)
  return Object.freeze(Object.fromEntries(entries))
}

export const ruleIds = (table: RuleTable): string[] => Object.keys(table)

/** The gated form count (E2): one per enabled form's fixture. Disabled forms are not counted. */
export const formCount = (table: RuleTable): number =>
  new Set(
    Object.values(table).flatMap((entry) =>
      entry.forms.filter(isEnabled).map((form) => form.fixture),
    ),
  ).size

export type PresetInput = {
  readonly plugin: typeof PLUGIN_NAME
  /** Qualified rule names (`basalt/<id>`) enabled per profile, in table order. */
  readonly profiles: Readonly<Record<Profile, readonly string[]>>
  /** Rule options per profile, keyed by qualified name; only rules that declare some appear. */
  readonly options: Readonly<Record<Profile, Readonly<Record<string, readonly unknown[]>>>>
  /** Qualified rule names that run only where the manifest declares two or more `locales`. */
  readonly needsLocales: readonly string[]
  /** Qualified rule names in their first release, which the preset writes at `warn`. */
  readonly grace: readonly string[]
  /** Qualified rule names switched off per zone, for the preset's `overrides`. */
  readonly zonesOff: Readonly<Record<Zone, readonly string[]>>
  /** Per zone, the form ids switched off inside a rule that stays on, keyed by qualified rule name. */
  readonly formsOff: Readonly<Record<Zone, Readonly<Record<string, readonly string[]>>>>
}

/** What the preset generator (v3-gr-4) reads; it never lists an id by hand. */
export function presetInput(table: RuleTable): PresetInput {
  const qualified = (id: string): string => `${PLUGIN_NAME}/${id}`
  const entries = Object.entries(table)
  const byProfile = (profile: Profile): string[] =>
    entries.filter(([, e]) => e.profiles.includes(profile)).map(([id]) => qualified(id))
  const byZone = (zone: Zone): string[] =>
    entries.filter(([, e]) => e.zonesOff?.includes(zone)).map(([id]) => qualified(id))
  const formsByZone = (zone: Zone): Record<string, readonly string[]> =>
    Object.fromEntries(
      entries.flatMap(([id, e]) => {
        const ids = e.forms.filter((f) => f.zonesOff?.includes(zone)).map((f) => f.id)
        return ids.length > 0 ? [[qualified(id), ids]] : []
      }),
    )
  const optionsFor = (profile: Profile): Record<string, readonly unknown[]> =>
    Object.fromEntries(
      entries.flatMap(([id, e]) => {
        const options = e.profileOptions?.[profile]
        return options && e.profiles.includes(profile) ? [[qualified(id), options]] : []
      }),
    )
  return {
    plugin: PLUGIN_NAME,
    needsLocales: entries.filter(([, e]) => e.needs === 'locales').map(([id]) => qualified(id)),
    grace: entries.filter(([, e]) => e.grace).map(([id]) => qualified(id)),
    options: {
      bridge: optionsFor('bridge'),
      parts: optionsFor('parts'),
      app: optionsFor('app'),
      repo: optionsFor('repo'),
      site: optionsFor('site'),
    },
    profiles: {
      bridge: byProfile('bridge'),
      parts: byProfile('parts'),
      app: byProfile('app'),
      repo: byProfile('repo'),
      site: byProfile('site'),
    },
    zonesOff: {
      ejected: byZone('ejected'),
      seed: byZone('seed'),
      vendored: byZone('vendored'),
      bespoke: byZone('bespoke'),
    },
    formsOff: {
      ejected: formsByZone('ejected'),
      seed: formsByZone('seed'),
      vendored: formsByZone('vendored'),
      bespoke: formsByZone('bespoke'),
    },
  }
}
