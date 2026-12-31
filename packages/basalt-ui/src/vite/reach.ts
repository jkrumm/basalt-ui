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

const FROM =
  /\b(import|export)(?:\s+|(?=[{*]))((?:type\s+)?(?:[\w$]+\s*,\s*)?(?:\{[^{}]*\}|\*(?:\s*as\s+[\w$]+)?|[\w$]+))\s*\bfrom\s*(['"])([^'"\n]+)\3/g
const COMMENT = /\/\*[\s\S]*?\*\/|\/\/[^\n]*/g
// A template literal names a module only inside `import()`: comments write ``import `x` `` as prose.
const BARE = /\bimport\s*(?:\(\s*(?=['"`])|(?=['"]))(['"`])([^'"`\n]+)\1/g
// The list's body skips the comments COMMENT names, so a `}` in one does not end it.
const EXPORT_LIST = new RegExp(
  `\\bexport\\s*\\{((?:[^}/]|${COMMENT.source}|\\/(?![/*]))*)\\}(?!\\s*from\\b)`,
  'g',
)
// A block comment whose opener stands alone on its line, so a `/*` in prose or a regex opens none.
const OPEN_BLOCK = /^[ \t]*\{?\/\*\*?[ \t\r]*$[\s\S]*?\*\//gm
// What a line holds before a match when the match is surely in a comment: a line that starts as one,
// or a `//` or `{/*` with no quote before it, none of them closed again. Every doubtful shape is read:
// a commented import only adds CSS, a skipped real one loses it.
const COMMENTED =
  /^\s*(?:\/\/|(?:\/\*|\*(?![\w$[/]))(?!.*\*\/))|^[^'"`]*(?:\{\/\*|(?<=[\s;,{}()])\/\/)(?!.*\*\/)/

const commented = (text: string, at: number): boolean =>
  COMMENTED.test(text.slice(text.lastIndexOf('\n', at - 1) + 1, at))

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

// Blanks what a reader must not take as code: each block comment whose opener stands alone on its line, and each whole-line // comment.
const OWN_LINE = /^[ \t]*\/\/[^\n]*/gm
const blankComments = (text: string): string =>
  text
    .replace(OPEN_BLOCK, (block) => block.replace(/[^\n]/g, ' '))
    .replace(OWN_LINE, (line) => ' '.repeat(line.length))

// A name as the text it is: a `$` in `$tone` is not end of input.
const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// A brace list's entries, with the comments inside it dropped.
const bindingsOf = (list: string) => bindings(list.replace(COMMENT, ''))

/** Every import and re-export of a module's text; a type-only statement runs nothing and is left out. */
export function statements(text: string): Statement[] {
  const found: Statement[] = []
  const code = blankComments(text)
  for (const { index, 1: keyword, 2: clause = '', 4: specifier = '' } of code.matchAll(FROM)) {
    if (commented(code, index)) continue
    if (/^type\s+[\w$*{]/.test(clause) && !/^type\s*,/.test(clause)) continue
    const braces = /\{([^}]*)\}/.exec(clause)?.[1]
    const outside = clause.replace(/\{[^}]*\}/, '')
    const pairs = braces === undefined ? [] : bindingsOf(braces)
    const fallback = /^\s*([\w$]+)/.exec(outside)?.[1]
    if (fallback !== undefined && keyword === 'import') pairs.push(['default', fallback])
    found.push({
      specifier,
      names: outside.includes('*') ? '*' : pairs.map(([from]) => from),
      pairs,
      reexport: keyword === 'export',
    })
  }
  for (const { index, 2: specifier = '' } of code.matchAll(BARE)) {
    if (commented(code, index)) continue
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
      .filter(({ index }) => !commented(code, index))
      .flatMap(([, list = '']) => bindingsOf(list))
      .find(([, to]) => to === name)?.[0]
    for (const { specifier, pairs, reexport } of all) {
      const pair = pairs.find(([, here]) => here === (reexport ? name : listed))
      if (pair !== undefined) return follow(file, specifier, [pair[0]])
    }
    // Not passed on by name: declared here, unless a star re-export holds it.
    const declared = new RegExp(
      `\\bexport\\s+(?:default\\b|(?:declare\\s+)?(?:async\\s+)?(?:function\\*?|const|let|var|class)\\s+${escapeRegExp(name)}(?![\\w$]))`,
    )
    const declaredHere = [...code.matchAll(new RegExp(declared, 'g'))].some(
      ({ index }) => !commented(code, index),
    )
    if (listed !== undefined || declaredHere) return run(file)
    const stars = all.filter((s) => s.reexport && s.names === '*')
    if (stars.length === 0) return run(file)
    for (const { specifier } of stars) follow(file, specifier, [name])
  }

  for (const { specifier, names } of imports) follow(pkgRoot, specifier, names)
  return [...reached].toSorted()
}
