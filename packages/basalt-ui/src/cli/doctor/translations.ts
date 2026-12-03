/**
 * Check 14: an app that declares two or more `locales` is translated through. Three facts, read
 * without binding a catalogue library:
 *
 * - every language has each catalogue the others have, and no message in it is absent or empty
 *   (`.po` and flat or Lingui-minimal `.json`; the paths are the manifest's `catalogs`). A language
 *   of the manifest's `partialLocales` needs its catalogues but may miss messages in them;
 * - the app's `check` script runs the catalogue tool's extract and then its strict compile
 *   (`lingui extract --clean && lingui compile --strict`): the extract puts a new or changed message
 *   into every catalogue empty, and the compile fails the gate on it before `doctor` runs;
 * - every `BasaltProvider` is given a `locale` that is an expression, never a literal or only a
 *   spread: the app's one source of the active language is what the formatters follow.
 */
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'

import { tokenize } from '../source-text'
import { need, pass, readText, rootFiles, verdictOf } from './types'
import type { Check, Ctx } from './types'
import { gateScripts } from './wiring'
import type { Manifest } from '../manifest'
import { isTranslated } from '../../lint/preset'

export const DEFAULT_CATALOGS: readonly string[] = ['src/locales/{locale}.po']
const STEP = '(basalt-app setup: Translations)'
/** Message ids named per finding; the rest are a count. */
const SHOWN = 3

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The files one pattern matches for `locale`, keyed by what each `*` matched. */
function matchesOf(root: string, pattern: string, locale: string): Map<string, string> {
  const segments = pattern.replaceAll('{locale}', locale).split('/')
  const found = new Map<string, string>()
  const walk = (at: string, index: number, stars: readonly string[]): void => {
    const segment = segments[index]
    if (segment === undefined) {
      if (readText(root, at) !== null) found.set(stars.join('/'), at)
      return
    }
    const join = (name: string): string => (at === '' ? name : `${at}/${name}`)
    if (!segment.includes('*')) return walk(join(segment), index + 1, stars)
    const shape = new RegExp(`^${segment.split('*').map(escape).join('(.*)')}$`)
    let names: string[] = []
    try {
      names = readdirSync(resolve(root, at === '' ? '.' : at))
    } catch {
      return
    }
    for (const name of names.toSorted()) {
      const hit = shape.exec(name)
      if (hit !== null) walk(join(name), index + 1, [...stars, ...hit.slice(1)])
    }
  }
  walk('', 0, [])
  return found
}

/** Message id to whether it is translated. */
type Messages = Map<string, boolean>

const unquote = (line: string): string => {
  const quoted = line.slice(line.indexOf('"'), line.lastIndexOf('"') + 1)
  try {
    return JSON.parse(quoted) as string
  } catch {
    return quoted.slice(1, -1)
  }
}

/** A gettext catalogue: the header (empty id) and obsolete `#~` entries are no messages. */
export function readPo(text: string): Messages {
  const messages: Messages = new Map()
  for (const block of text.split(/\r?\n\s*\r?\n/)) {
    const fields = new Map<string, string>()
    let field: string | undefined
    for (const raw of block.split(/\r?\n/)) {
      const line = raw.trim()
      if (line.startsWith('#') || line === '') continue
      const keyword = /^(msgctxt|msgid_plural|msgid|msgstr(?:\[\d+\])?)\s+"/.exec(line)
      if (keyword !== null) {
        field = keyword[1] ?? ''
        fields.set(field, unquote(line))
      } else if (field !== undefined && line.startsWith('"')) {
        fields.set(field, `${fields.get(field) ?? ''}${unquote(line)}`)
      }
    }
    const id = fields.get('msgid')
    if (id === undefined || id === '') continue
    const context = fields.get('msgctxt')
    const forms = [...fields].filter(([name]) => name.startsWith('msgstr')).map(([, v]) => v)
    messages.set(
      context === undefined ? id : `${context} | ${id}`,
      forms.length > 0 && forms.every((form) => form !== ''),
    )
  }
  return messages
}

const LINGUI_KEYS: ReadonlySet<string> = new Set(
  'translation message description comments origin context placeholders obsolete extra flags'.split(
    ' ',
  ),
)
/** An entry of Lingui's json format: a `translation` and its metadata, not a nested group. */
const isLinguiEntry = (value: object): boolean =>
  'translation' in value && Object.keys(value).every((key) => LINGUI_KEYS.has(key))

/** A flat or nested map of id to string, or to Lingui's `{ translation }`. */
export function readJsonCatalog(text: string): Messages | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null
  const messages: Messages = new Map()
  const walk = (record: object, prefix: string): void => {
    for (const [key, value] of Object.entries(record) as [string, unknown][]) {
      const id = prefix === '' ? key : `${prefix}.${key}`
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        if (isLinguiEntry(value)) {
          const { translation } = value as { translation?: unknown }
          messages.set(id, typeof translation === 'string' && translation !== '')
        } else walk(value, id)
      } else
        messages.set(id, Array.isArray(value) ? value.length > 0 : value !== '' && value !== null)
    }
  }
  walk(parsed, '')
  return messages
}

const named = (ids: readonly string[]): string => {
  const shown = ids
    .slice(0, SHOWN)
    .map((id) => JSON.stringify(id.length > 40 ? `${id.slice(0, 39)}…` : id))
  return `${shown.join(', ')}${ids.length > SHOWN ? ` and ${ids.length - SHOWN} more` : ''}`
}

function catalogFindings(
  ctx: Ctx,
  patterns: readonly string[],
  locales: readonly string[],
  partial: ReadonlySet<string>,
): string[] {
  const findings: string[] = []
  for (const pattern of patterns) {
    const files = locales.map((locale) => [locale, matchesOf(ctx.root, pattern, locale)] as const)
    const groups = [...new Set(files.flatMap(([, found]) => [...found.keys()]))].toSorted()
    if (groups.length === 0) {
      findings.push(
        `no catalogue matches ${pattern}: extract the messages, or set \`catalogs\` in the manifest ${STEP}`,
      )
      continue
    }
    for (const group of groups) {
      const read: { locale: string; file: string; messages: Messages }[] = []
      for (const [locale, found] of files) {
        const file = found.get(group)
        if (file === undefined) {
          const stars = group.split('/')
          const expected = pattern
            .replaceAll('{locale}', locale)
            .replace(/\*/g, () => stars.shift() ?? '*')
          findings.push(`${locale} has no catalogue ${expected} ${STEP}`)
          continue
        }
        const text = readText(ctx.root, file) ?? ''
        const messages = file.endsWith('.po')
          ? readPo(text)
          : file.endsWith('.json')
            ? readJsonCatalog(text)
            : null
        if (messages === null) findings.push(`${file} is no .po or .json catalogue doctor can read`)
        else read.push({ locale, file, messages })
      }
      const ids = [...new Set(read.flatMap((c) => [...c.messages.keys()]))]
      if (read.length > 0 && ids.length === 0) {
        findings.push(`${read.map((c) => c.file).join(', ')}: no message at all ${STEP}`)
      }
      for (const { locale, file, messages } of read) {
        if (partial.has(locale)) continue
        const missing = ids.filter((id) => messages.get(id) !== true)
        if (missing.length > 0) {
          findings.push(
            `${file}: ${missing.length} message${missing.length === 1 ? '' : 's'} missing (${named(missing)}) ${STEP}`,
          )
        }
      }
    }
  }
  return findings
}

const SCRIPT_CALL = /\b(?:bun|npm|pnpm|yarn)\s+(?:run\s+)?([\w:.-]+)/g
const STRICT_COMPILE = /\bcompile\b[^&|;]*--strict\b/

/** Whether `check`, or a script of the same package it runs, compiles the catalogues strictly. */
export function compilesStrictly(scripts: Readonly<Record<string, unknown>>): boolean {
  const seen = new Set<string>()
  const reaches = (name: string): boolean => {
    const command = scripts[name]
    if (typeof command !== 'string' || seen.has(name)) return false
    seen.add(name)
    return (
      STRICT_COMPILE.test(command) ||
      [...command.matchAll(SCRIPT_CALL)].some(([, called]) => reaches(called ?? ''))
    )
  }
  return reaches('check')
}

/** The text `name` runs, each call to a script of the same package replaced by that script's text, in order. */
function expanded(
  scripts: Readonly<Record<string, unknown>>,
  name: string,
  seen: ReadonlySet<string> = new Set(),
): string {
  const command = scripts[name]
  if (typeof command !== 'string' || seen.has(name)) return ''
  const visited = new Set(seen).add(name)
  return command.replace(SCRIPT_CALL, (call, called: string) =>
    typeof scripts[called] === 'string' ? expanded(scripts, called, visited) : call,
  )
}

const EXTRACT = /\blingui\s+extract\b/

/** Whether `check` extracts the messages before it compiles them strictly, so a message nobody extracted cannot pass. */
export function extractsBeforeCompile(scripts: Readonly<Record<string, unknown>>): boolean {
  const text = expanded(scripts, 'check')
  const compile = STRICT_COMPILE.exec(text)
  return compile !== null && EXTRACT.test(text.slice(0, compile.index))
}

/** The attribute text of every `<BasaltProvider …>` in `source`, comments dropped. */
export function providerTags(source: string): string[] {
  const { code } = tokenize(source)
  const tags: string[] = []
  for (const open of code.matchAll(/<BasaltProvider(?=[\s/>])/g)) {
    let depth = 0
    let quote = ''
    for (let at = open.index + open[0].length; at < code.length; at++) {
      const char = code[at] ?? ''
      if (quote !== '') {
        if (char === quote) quote = ''
      } else if (char === '"' || char === "'" || char === '`') quote = char
      else if (char === '{') depth++
      else if (char === '}') depth--
      else if (char === '>' && depth === 0) {
        tags.push(code.slice(open.index + open[0].length, at))
        break
      }
    }
  }
  return tags
}

/** `locale={expr}` where the expression is not itself a literal, or the `{locale}` shorthand. */
const FED = /(?:^|\s)locale=\{(?!\s*['"`][^'"`$]*['"`]\s*\})/

function providerFindings(ctx: Ctx, manifest: Manifest): string[] {
  const sources = rootFiles(ctx, manifest, /\.[jt]sx$/).filter((f) => !/\.(?:test|spec)\./.test(f))
  const tags = sources.flatMap((file) =>
    providerTags(readText(ctx.root, file) ?? '').map((tag) => ({ file, tag })),
  )
  if (tags.length === 0) {
    return manifest.profile === 'site'
      ? []
      : [`no <BasaltProvider> under the declared roots takes the active locale ${STEP}`]
  }
  return tags
    .filter(({ tag }) => !FED.test(tag))
    .map(
      ({ file }) =>
        `${file}: <BasaltProvider> needs locale={…} fed from the app's one source of the active language, not a literal or only a spread ${STEP}`,
    )
}

function gateFindings(gates: readonly Readonly<Record<string, unknown>>[]): string[] {
  if (!gates.some(compilesStrictly)) {
    return [
      `package.json: the check script runs no strict catalogue compile (lingui compile --strict) ${STEP}`,
    ]
  }
  return gates.some(extractsBeforeCompile)
    ? []
    : [
        `package.json: the check script runs no \`lingui extract\` before the strict compile, so a message nobody extracted passes (lingui extract --clean && lingui compile --strict) ${STEP}`,
      ]
}

export const translationChecks: Check[] = [
  {
    id: 14,
    name: 'translations',
    run(ctx) {
      const manifest = need(ctx)
      const locales = manifest.locales ?? []
      if (!isTranslated(manifest)) {
        return pass('fewer than two `locales` declared: no catalogue to hold')
      }
      const partial = new Set(manifest.partialLocales)
      const findings = [
        ...catalogFindings(ctx, manifest.catalogs ?? DEFAULT_CATALOGS, locales, partial),
        ...gateFindings(gateScripts(ctx)),
        ...providerFindings(ctx, manifest),
      ]
      const complete = locales.filter((locale) => !partial.has(locale))
      const rest = partial.size === 0 ? '' : `; ${[...partial].join(', ')} may be partial`
      return verdictOf(
        findings,
        `${complete.join(', ')}: every catalogue complete and wired${rest}`,
      )
    },
  },
]
