/**
 * The modules of the installed package that a set of imports runs, followed export by export: a named
 * import goes through a barrel to the module that declares the name, and from there along every
 * import of it, lazy ones included. A class string lives in a module that runs, so these files are
 * all a stylesheet has to scan; a directory of them scans every part the site never draws.
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

/** The names an import takes from a module; `*` for a namespace, a side effect or a lazy import. */
export type Names = readonly string[] | '*'
export type ModuleImport = { specifier: string; names: Names }

/** One character of an identifier; needs the `u` flag. `\w` is ASCII only. */
export const ID_CHAR = String.raw`[$\u200C\u200D\p{ID_Continue}]`
const FROM = new RegExp(
  String.raw`\b(import|export)(?:\s+|(?=[{*]))((?:type\s+)?(?:${ID_CHAR}+\s*,\s*)?(?:\{[^{}]*\}|\*(?:\s*as\s+${ID_CHAR}+)?|${ID_CHAR}+))\s*\bfrom\s*(['"])([^'"\n]+)\3`,
  'gu',
)
const TYPE_ONLY = new RegExp(String.raw`^type\s+(?:${ID_CHAR}|[*{])`, 'u')
// A template literal names a module only inside `import()`: comments write ``import `x`` `` as prose.
const BARE = /\bimport\s*(?:\(\s*(?=['"`])|(?=['"]))(['"`])([^'"`\n]+)\1/g
const EXPORT_LIST = /\bexport\s*\{([^}]*)\}(?!\s*from\b)/g

// A lookahead, so the `/` closing one comment can also open the next.
const OPENER = /(?=(\/[/*]))/g
// What a line holds before an opener in the middle of it: no quote, and a separator right before.
const CODE_BEFORE = /^[^'"`]*[\s;,{}()]$/
const STAR_LINES = /^[^\n]*(?:\n[ \t]*\*[^\n]*)*$/
// The head of an import or export brace list, and what its body holds up to a comment: names and commas.
const LIST_HEAD = /\b(?:import|export)(?:\s+type\b)?(?:\s*[$\p{ID_Continue}]+\s*,)?\s*$/u
const LIST_BODY = /^(?:[\s,$\u200c\u200d\p{ID_Continue}]|'[^'\n]*'|"[^"\n]*")*$/u

/** Whether the code before an opener ends inside such a list, where every opener starts a comment. */
function inList(code: string): boolean {
  const open = code.lastIndexOf('{')
  return (
    open !== -1 &&
    LIST_HEAD.test(code.slice(Math.max(0, open - 100), open)) &&
    LIST_BODY.test(code.slice(open + 1))
  )
}

/**
 * Where the comment an opener starts ends. Outside a brace list only an unmistakable one is a comment
 * and a doubtful one gives `at`, so it is read; `listed` says every opener is one.
 */
function commentEnd(
  text: string,
  head: string,
  at: number,
  opener: string,
  listed: boolean,
): number {
  const lineStart = text.lastIndexOf('\n', at - 1) + 1
  const newline = text.indexOf('\n', at)
  const lineEnd = newline === -1 ? text.length : newline
  // Off `head`, where an earlier comment is blank: the `/` closing it is no code before this one.
  const before = head.slice(lineStart, at)
  const rest = text.slice(at + opener.length, lineEnd)
  const closedHere = rest.includes('*/')

  const close = text.indexOf('*/', at + 2)
  const end = close === -1 ? lineEnd : close + 2
  if (listed) return opener === '//' ? lineEnd : end
  if (opener === '//') {
    if (/^\s*$/.test(before)) return lineEnd
    return CODE_BEFORE.test(before) && !closedHere ? lineEnd : at
  }
  // A block that starts its line: whole when its opener stands alone or `*` lines carry it.
  if (/^[ \t]*\{?$/.test(before)) {
    if (closedHere) return end
    const alone = /^\*?[ \t\r]*$/.test(rest)
    return close !== -1 && (alone || STAR_LINES.test(text.slice(at, close + 1))) ? end : lineEnd
  }
  if (!CODE_BEFORE.test(before)) return at
  if (closedHere) return /^[\s*]/.test(rest) ? end : at
  return before.endsWith('{') ? lineEnd : at
}

/**
 * The text with its comments blanked, offsets and lines kept: the one reader of comments. It is no
 * lexer, since JSX and Astro text hold lone quotes: outside an import or export brace list it skips
 * only an unmistakable comment and reads every doubtful one, because a commented import only adds CSS and a skipped real one loses it.
 */
function blankComments(text: string): string {
  let code = ''
  let done = 0
  for (const { index, 1: opener = '' } of text.matchAll(OPENER)) {
    if (index < done) continue
    const head = code + text.slice(done, index)
    const end = commentEnd(text, head, index, opener, inList(head))
    if (end === index) continue
    code = head + text.slice(index, end).replace(/[^\n]/g, ' ')
    done = end
  }
  return code + text.slice(done)
}

/** `a, type B, c as d` as `[from, to]` pairs, the type-only entries dropped. */
function bindings(list: string): [string, string][] {
  return list.split(',').flatMap((entry): [string, string][] => {
    const [from = '', as, to] = entry.trim().split(/\s+/)
    if (from === '' || (from === 'type' && as !== undefined && as !== 'as')) return []
    return [[from, as === 'as' && to !== undefined ? to : from]]
  })
}

type Statement = {
  specifier: string
  names: Names
  /** `[name in the module, name here]`; `export … from` publishes the second. */
  pairs: [string, string][]
  reexport: boolean
}

// A name as the text it is: a `$` in `$tone` is not end of input.
const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Every import and re-export of a module's text; a type-only statement runs nothing and is left out. */
export function statements(text: string): Statement[] {
  const found: Statement[] = []
  const code = blankComments(text)
  for (const { 1: keyword, 2: clause = '', 4: specifier = '' } of code.matchAll(FROM)) {
    if (TYPE_ONLY.test(clause) && !/^type\s*,/.test(clause)) continue
    const braces = /\{([^}]*)\}/.exec(clause)?.[1]
    const outside = clause.replace(/\{[^}]*\}/, '')
    const pairs = braces === undefined ? [] : bindings(braces)
    const fallback = new RegExp(String.raw`^\s*(${ID_CHAR}+)`, 'u').exec(outside)?.[1]
    if (fallback !== undefined && keyword === 'import') pairs.push(['default', fallback])
    found.push({
      specifier,
      names: outside.includes('*') ? '*' : pairs.map(([from]) => from),
      pairs,
      reexport: keyword === 'export',
    })
  }
  for (const { 2: specifier = '' } of code.matchAll(BARE)) {
    found.push({ specifier, names: '*', pairs: [], reexport: false })
  }
  return found
}

const SUFFIXES = ['.js', '.ts', '.tsx', '.jsx', '.mjs', '.mts']
const EXTENSIONS = ['', ...SUFFIXES, ...SUFFIXES.map((suffix) => `/index${suffix}`)]
const MODULE = /\.(?:astro|[cm]?[jt]sx?)$/

/** The module a path without its extension names; null for a sheet or no file. */
export function fileAt(path: string): string | null {
  // TypeScript and Astro source name a sibling by the `.js` it is built to.
  const stem = /\.jsx?$/.exec(path)
  const candidates = [
    ...EXTENSIONS.map((extension) => path + extension),
    ...(stem === null
      ? []
      : [`${path.slice(0, stem.index)}.ts`, `${path.slice(0, stem.index)}.tsx`]),
  ]
  for (const file of candidates) {
    // A sheet is no module, and no path lies below one.
    if (!MODULE.test(file) || /\.css(?:\/|$)/.test(path)) continue
    // `existsSync` first: a path below a file (`team.json/index.js`) makes `statSync` throw.
    if (existsSync(file) && statSync(file).isFile()) return file
  }
  return null
}

/** Where the package's modules are: `dist`, or `src` in a checkout with no build. */
export function codeRoot(pkgRoot: string): string {
  const dist = join(pkgRoot, 'dist')
  return existsSync(dist) ? dist : join(pkgRoot, 'src')
}

/** The file a specifier written in `from` names inside the package; null outside it or for a sheet. */
function fileOf(pkgRoot: string, from: string, specifier: string): string | null {
  if (specifier.startsWith('.')) return fileAt(resolve(dirname(from), specifier))
  if (specifier !== 'basalt-ui' && !specifier.startsWith('basalt-ui/')) return null
  const rest = specifier.slice('basalt-ui/'.length) || 'index'
  return fileAt(join(codeRoot(pkgRoot), rest))
}

export type ParsedModules = Map<string, { text: string; statements: Statement[] }>

/** The files, sorted, that the `basalt-ui` imports run. */
export function reachedModules(
  pkgRoot: string,
  imports: readonly ModuleImport[],
  /** Parsed modules, shared by a caller that walks the same package many times. */
  read: ParsedModules = new Map(),
): string[] {
  const reached = new Set<string>()
  const followed = new Set<string>()

  const parse = (file: string) => {
    let module = read.get(file)
    if (module === undefined) {
      const text = readFileSync(file, 'utf8')
      module = { text, statements: statements(text) }
      read.set(file, module)
    }
    return module
  }

  const follow = (from: string, specifier: string, names: Names): void => {
    const file = fileOf(pkgRoot, from, specifier)
    if (file === null) return
    if (names === '*') return run(file)
    for (const name of names) take(file, name)
  }

  /** The whole module runs: it is scanned, and so is what it imports. */
  const run = (file: string): void => {
    if (reached.has(file)) return
    reached.add(file)
    for (const { specifier, names } of parse(file).statements) follow(file, specifier, names)
  }

  /** One export of a module: a name it only passes on leads to its home, without running the barrel. */
  const take = (file: string, name: string): void => {
    const key = `${file}#${name}`
    if (followed.has(key)) return
    followed.add(key)
    const { text, statements: all } = parse(file)
    // A commented export names nothing: the export list and the declaration are read where no comment holds them.
    const code = blankComments(text)
    const listed = [...code.matchAll(EXPORT_LIST)]
      .flatMap(([, list = '']) => bindings(list))
      .find(([, to]) => to === name)?.[0]
    for (const { specifier, pairs, reexport } of all) {
      const pair = pairs.find(([, here]) => here === (reexport ? name : listed))
      if (pair !== undefined) return follow(file, specifier, [pair[0]])
    }
    // Not passed on by name: declared here, unless a star re-export holds it.
    const declared = new RegExp(
      `\\bexport\\s+(?:default\\b|(?:declare\\s+)?(?:async\\s+)?(?:function\\*?|const|let|var|class)\\s+${escapeRegExp(name)}(?!${ID_CHAR}))`,
      'u',
    )
    if (listed !== undefined || declared.test(code)) return run(file)
    const stars = all.filter((s) => s.reexport && s.names === '*')
    if (stars.length === 0) return run(file)
    for (const { specifier } of stars) follow(file, specifier, [name])
  }

  for (const { specifier, names } of imports) follow(pkgRoot, specifier, names)
  return [...reached].toSorted()
}
