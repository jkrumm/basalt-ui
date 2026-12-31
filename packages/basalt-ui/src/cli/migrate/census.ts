/**
 * The import census: what an app imports, read from its own source. Regex over text, no AST and no
 * network: the census selects rows, it does not prove a rewrite (`verify` does). Scans ts, tsx,
 * astro and css under a directory; the config files beside them say which peers the app declares,
 * which basalt-ui presets it extends and which basalt-ui commands it runs.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, posix, relative, sep } from 'node:path'

import { ID_CHAR } from '../../vite/reach'
import { parseHeader } from '../merge/header'

const EXTENSIONS = ['.ts', '.tsx', '.astro', '.css']
const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'out',
  '.next',
  '.astro',
  '.turbo',
  '.vite',
  '.output',
  '.claude',
  '.basalt',
  'coverage',
])
const MAX_BYTES = 1_000_000
/** Config files read for peers, preset references and command lines; never counted as scanned. */
const CONFIG_FILE =
  /^(package\.json|Makefile|lefthook\.ya?ml|tsconfig[\w.-]*\.json|\.oxlintrc[\w.-]*|\.stylelintrc[\w.-]*|stylelint\.config\.[cm]?js)$/
const WORKFLOW_FILE = /(^|\/)\.github\/workflows\/[^/]+\.ya?ml$/
/** Where the editor hook lives; `.claude` is otherwise skipped (it holds worktrees). */
const ROOT_CONFIG = ['.claude/settings.json']
const DEPENDENCY_FIELDS = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
] as const

/** `module#symbol` for a named, default (`default`) or namespace (`*`) import; bare `module` for a side-effect one. */
export interface Census {
  /** Scanned files, relative to the scan root, posix separators. */
  files: string[]
  text: Map<string, string>
  /** Symbol key (`basalt-ui/content#Markdown`) to the `file:line` places it is imported or used. */
  symbols: Map<string, string[]>
  /** Module specifier to every `file:line` that imports it (a config file: that names a preset). */
  modules: Map<string, string[]>
  /** Config files read beside the sources, by relative path. */
  config: Map<string, string>
  /** Package name to every `package.json:line` that declares it. */
  peers: Map<string, string[]>
  /** Files importing a symbol key, with the local name it is bound to. */
  importers: Map<string, Map<string, string>>
  /** Legacy-namespace storage and url keys, with where each is used. */
  storageKeys: Map<string, string[]>
  urlKeys: Map<string, string[]>
}

function walk(dir: string, root: string, out: string[], config: string[]): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(join(dir, entry.name), root, out, config)
      continue
    }
    if (!entry.isFile()) continue
    const path = join(dir, entry.name)
    const name = relative(root, path).split(sep).join('/')
    const list = EXTENSIONS.some((e) => entry.name.endsWith(e))
      ? out
      : CONFIG_FILE.test(entry.name) || WORKFLOW_FILE.test(name)
        ? config
        : undefined
    if (list !== undefined && statSync(path).size <= MAX_BYTES) list.push(name)
  }
}

function push<K>(map: Map<K, string[]>, key: K, place: string): void {
  const list = map.get(key)
  if (list === undefined) map.set(key, [place])
  else if (!list.includes(place)) list.push(place)
}

/** A bare specifier: a package, never a relative or absolute path. */
const MODULE = String.raw`[^'"./\s][^'"\s]*`
const PRESET_REF = /basalt-ui\/configs\/[\w.-]+/g
const FROM_CLAUSE = new RegExp(
  String.raw`\b(?:import|export)\s+(?:type\s+)?([^'";]*?)\s*from\s*(['"])(${MODULE})\2`,
  'g',
)
const SIDE_EFFECT = new RegExp(String.raw`\bimport\s*(['"])(${MODULE})\1`, 'g')
const DYNAMIC = new RegExp(String.raw`\bimport\(\s*(['"])(${MODULE})\1\s*\)`, 'g')
const CSS_IMPORT = new RegExp(String.raw`@import\s+(?:url\(\s*)?(['"])(${MODULE})\1`, 'g')
const STORAGE_CALL =
  /\b(?:localStorage|sessionStorage)\s*\.\s*(?:getItem|setItem|removeItem)\s*\(\s*(['"`])([^'"`$]+)\1/g
const URL_PARAM_CALL =
  /\b\w*[pP]arams\s*\.\s*(?:get|getAll|has|set|append|delete)\s*\(\s*(['"`])([^'"`$]+)\1/g

/** Keys in basalt's own legacy namespaces; every other key is the app's and none of our business. */
export const LEGACY_KEY_PREFIX = /^(mantine-|basalt-)/

function lineOf(text: string, index: number): number {
  let line = 1
  for (let i = text.indexOf('\n'); i !== -1 && i < index; i = text.indexOf('\n', i + 1)) line++
  return line
}

const NAMESPACE = new RegExp(String.raw`\*\s+as\s+(${ID_CHAR}+)`, 'u')
const NAMED = new RegExp(
  String.raw`^\s*(?:type\s+)?(${ID_CHAR}+)(?:\s+as\s+(${ID_CHAR}+))?\s*$`,
  'u',
)
const DEFAULT = new RegExp(String.raw`^\s*(?:type\s+)?(${ID_CHAR}+)\s*,?\s*$`, 'u')

/** Names bound by an import clause: `A, { B, type C as D }` / `* as NS` / `{}`. */
function parseClause(clause: string): { symbol: string; local: string }[] {
  const found: { symbol: string; local: string }[] = []
  const ns = NAMESPACE.exec(clause)
  if (ns?.[1] !== undefined) found.push({ symbol: '*', local: ns[1] })
  const braces = /\{([^}]*)\}/.exec(clause)
  if (braces?.[1] !== undefined) {
    for (const part of braces[1].split(',')) {
      const m = NAMED.exec(part)
      if (m?.[1] !== undefined) found.push({ symbol: m[1], local: m[2] ?? m[1] })
    }
  }
  const head = clause.replace(/\{[^}]*\}/, '').replace(NAMESPACE, '')
  const def = DEFAULT.exec(head)
  if (def?.[1] !== undefined) found.push({ symbol: 'default', local: def[1] })
  return found
}

function scanFile(census: Census, file: string, text: string): void {
  const at = (index: number): string => `${file}:${lineOf(text, index)}`
  const bind = (key: string, local: string, place: string): void => {
    push(census.symbols, key, place)
    const byFile = census.importers.get(key) ?? new Map<string, string>()
    byFile.set(file, local)
    census.importers.set(key, byFile)
  }

  for (const m of text.matchAll(FROM_CLAUSE)) {
    const [, clause = '', , module = ''] = m
    const place = at(m.index)
    push(census.modules, module, place)
    for (const { symbol, local } of parseClause(clause)) {
      if (symbol !== '*') {
        bind(`${module}#${symbol}`, local, place)
        continue
      }
      // A namespace import names what it uses at each `NS.Member`.
      const uses = [
        ...text.matchAll(
          new RegExp(
            String.raw`(?<!${ID_CHAR})${local.replace(/\$/g, '\\$')}\.(${ID_CHAR}+)`,
            'gu',
          ),
        ),
      ]
      if (uses.length === 0) bind(`${module}#*`, local, place)
      for (const use of uses) bind(`${module}#${use[1] ?? ''}`, local, at(use.index))
    }
  }
  for (const re of [SIDE_EFFECT, DYNAMIC, CSS_IMPORT]) {
    for (const m of text.matchAll(re)) push(census.modules, m[2] ?? '', at(m.index))
  }
  for (const m of text.matchAll(STORAGE_CALL)) {
    if (LEGACY_KEY_PREFIX.test(m[2] ?? '')) push(census.storageKeys, m[2] ?? '', at(m.index))
  }
  for (const m of text.matchAll(URL_PARAM_CALL)) {
    if (LEGACY_KEY_PREFIX.test(m[2] ?? '')) push(census.urlKeys, m[2] ?? '', at(m.index))
  }
}

function scanConfig(census: Census, file: string, text: string): void {
  for (const m of text.matchAll(PRESET_REF)) {
    push(census.modules, m[0], `${file}:${lineOf(text, m.index)}`)
  }
  if (file !== 'package.json' && !file.endsWith('/package.json')) return
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return
  }
  const manifest = (parsed ?? {}) as Record<string, unknown>
  for (const field of DEPENDENCY_FIELDS) {
    const block = text.indexOf(`"${field}"`)
    for (const name of Object.keys((manifest[field] ?? {}) as Record<string, unknown>)) {
      const at = text.indexOf(`"${name}"`, block)
      push(census.peers, name, `${file}:${lineOf(text, at)}`)
    }
  }
}

function read(path: string): string | undefined {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return undefined
  }
}

/** Scan `root`. Never writes; an unreadable file is skipped, not fatal. */
export function takeCensus(root: string): Census {
  const files: string[] = []
  const config: string[] = []
  walk(root, root, files, config)
  files.sort()
  config.sort()
  const census: Census = {
    files: [],
    text: new Map(),
    symbols: new Map(),
    modules: new Map(),
    importers: new Map(),
    config: new Map(),
    peers: new Map(),
    storageKeys: new Map(),
    urlKeys: new Map(),
  }
  for (const file of files) {
    const text = read(join(root, file))
    if (text === undefined) continue
    census.files.push(file)
    census.text.set(file, text)
    scanFile(census, file, text)
  }
  for (const file of [...config, ...ROOT_CONFIG]) {
    const text = read(join(root, file))
    if (text === undefined) continue
    census.config.set(file, text)
    scanConfig(census, file, text)
  }
  return census
}

/** Whether `rest` holds every one of `words`, in order. */
function inOrder(rest: string, words: readonly string[]): boolean {
  let left = rest
  return words.every((word) => {
    const next = new RegExp(`[\\s=]${word}(?![\\w-])`).exec(left)
    if (next !== null) left = left.slice(next.index + next[0].length)
    return next !== null
  })
}

/** `file:line` of every line, source or config, that runs `basalt-ui <verb>` with each of `words` after it. */
export function findCommand(census: Census, verb: string, words: readonly string[]): string[] {
  const call = new RegExp(`(?<![\\w-])basalt-ui\\s+${verb}(?![\\w:-])`)
  const places: string[] = []
  for (const [file, text] of [...census.text, ...census.config]) {
    text.split('\n').forEach((line, i) => {
      // A chained command's flags are its own: each part of the line is read alone.
      const runs = line.split(/&&|[;|]/).some((part) => {
        const found = call.exec(part)
        return found !== null && inOrder(part.slice(found.index + found[0].length), words)
      })
      if (runs) places.push(`${file}:${i + 1}`)
    })
  }
  return places
}

/** A module specifier of an import, re-export or dynamic import, relative ones included. */
const SPECIFIER = /\b(?:from|import)\s*\(?\s*(['"])([^'"\n]+)\1/g

const bare = (name: string): string => name.replace(/\.tsx$/, '')

/**
 * The app's own files ending in `path`, then every `file:line` importing one, by a relative
 * specifier or an alias ending in `path`. A file under a `basalt:ejected` header is not the app's
 * copy: it is owned through the manifest.
 */
export function findFile(census: Census, path: string): string[] {
  const own = census.files.filter(
    (file) =>
      (file === path || file.endsWith(`/${path}`)) &&
      parseHeader((census.text.get(file) ?? '').split('\n', 1)[0] ?? '') === null,
  )
  if (own.length === 0) return []
  const targets = new Set(own.map(bare))
  const alias = bare(path)
  const imports: string[] = []
  for (const [file, text] of census.text) {
    for (const m of text.matchAll(SPECIFIER)) {
      const spec = bare(m[2] ?? '')
      const hit = spec.startsWith('.')
        ? targets.has(posix.join(posix.dirname(file), spec))
        : spec === alias || spec.endsWith(`/${alias}`)
      if (hit) imports.push(`${file}:${lineOf(text, m.index)}`)
    }
  }
  return [...own.map((file) => `${file}:1`), ...imports]
}

/** `file:line` of every occurrence of `needle` in the scanned sources. */
export function findText(census: Census, needle: string): string[] {
  const places: string[] = []
  for (const [file, text] of census.text) {
    for (let i = text.indexOf(needle); i !== -1; i = text.indexOf(needle, i + needle.length)) {
      places.push(`${file}:${lineOf(text, i)}`)
    }
  }
  return places
}
