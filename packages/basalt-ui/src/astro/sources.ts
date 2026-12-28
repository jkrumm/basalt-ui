/**
 * `<root>/.basalt/sources.css` for an Astro site: `basalt-ui/static.css`, the token sheets the manifest
 * records, and the `@source` lines of everything the site's own imports and those of its workspace libraries reach in the installed
 * package, so a dialog island brings the button it draws. A build lists the files those imports run
 * (`vite/reach.ts`) and leaves the rest of the package's code out. The dev server lists the subpath directories of the closure `basalt()` computes for a
 * Vite app, and the `ui` directory less each primitive nothing reaches. Paths resolve from the installed
 * package, so a hoisted workspace install works the same. Written each run, only when the bytes change; `basaltAstro()`
 * injects it on every page.
 */
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, sep } from 'node:path'

import {
  closureOf,
  packageGraph,
  SKIP_DIRS,
  shippedPrimitives,
  subpathOf,
  workspaceLibraries,
} from '../vite/graph'
import { codeRoot, reachedModules, statements } from '../vite/reach'
import type { ModuleImport } from '../vite/reach'
import { PRESET_FILES, renderSources } from '../vite/sources'

/** What an import of an MDX island tag reaches: the subpath its island imports. */
const TAG_REACHES: Readonly<Record<string, string>> = {
  'astro/mdx/DataTable.astro': 'table',
  'astro/mdx/Chart.astro': 'charts',
}
/** The directory of the MDX tags and their islands. */
const TAG_DIR = 'astro/mdx'

/** What an import of an astro component that draws another subpath's classes reaches. */
const COMPONENT_REACHES: Readonly<Record<string, string>> = {
  'astro/SiteSearch.astro': 'search',
}

/** Subpaths whose classes `static.css` already carries, or that draw nothing. */
const COVERED = new Set(['static', 'astro', 'theme-script', 'tokens', 'lint', 'stylelint', 'vite'])
/** Primitives `static.css` sources itself: the dev server never excludes them, whatever the closure says. */
const STATIC_PRIMITIVES = new Set(['alert', 'table'])

const SOURCE = /\.(?:astro|mdx|md|[cm]?[jt]sx?)$/
/** The Vite scan's skip list, plus Astro's generated `.astro`. */
const SKIP = new Set([...SKIP_DIRS, '.astro'])
const FENCE = /^ {0,3}(```|~~~)[\s\S]*?^ {0,3}\1/gm

function sourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .toSorted()
    .flatMap((name) => {
      const path = join(dir, name)
      const stat = statSync(path, { throwIfNoEntry: false })
      if (stat === undefined) return []
      if (stat.isDirectory()) return SKIP.has(name) ? [] : sourceFiles(path)
      return SOURCE.test(name) && !/\.(?:test|d)\./.test(name) ? [path] : []
    })
}

/**
 * What the files under `srcDir` and under the source of the workspace libraries the site depends on
 * import: the closure keys (`charts`, `ui/button`), whether an MDX tag is used, and each import with
 * the names it takes. A library's parts need their utilities in the site's stylesheet too, as
 * `basalt()` reads them for an app.
 */
export function siteImports(srcDir: string): {
  keys: string[]
  tags: boolean
  modules: ModuleImport[]
} {
  const keys = new Set<string>()
  const modules: ModuleImport[] = []
  let tags = false
  const libraries = existsSync(srcDir) ? workspaceLibraries(srcDir) : []
  for (const file of [srcDir, ...libraries].flatMap(sourceFiles)) {
    let text = readFileSync(file, 'utf8')
    if (!text.includes('basalt-ui')) continue
    if (/\.mdx?$/.test(file)) text = text.replace(FENCE, '')
    for (const { specifier: spec, names } of statements(text)) {
      if (spec !== 'basalt-ui' && !spec.startsWith('basalt-ui/')) continue
      modules.push({ specifier: spec, names })
      const rest = spec.slice('basalt-ui/'.length)
      const tag = TAG_REACHES[rest]
      if (tag !== undefined) {
        tags = true
        keys.add(tag)
        continue
      }
      const key = COMPONENT_REACHES[rest] ?? subpathOf(spec)
      if (key !== null && !COVERED.has(key)) keys.add(key)
    }
  }
  return { keys: [...keys].toSorted(), tags, modules }
}

const posix = (path: string): string => {
  const rel = path.split(sep).join('/')
  return rel.startsWith('.') ? rel : `./${rel}`
}

type TokenRow = { out?: unknown; format?: unknown; flags?: unknown; scope?: unknown }

/** The token rows of the nearest `.basalt/manifest.json` at or above `root`, and its directory. */
export function tokenRows(root: string): { dir: string; rows: TokenRow[] } {
  for (let dir = root; ; dir = dirname(dir)) {
    const path = join(dir, '.basalt/manifest.json')
    if (existsSync(path)) {
      const manifest = JSON.parse(readFileSync(path, 'utf8')) as { tokens?: TokenRow[] }
      return { dir, rows: manifest.tokens ?? [] }
    }
    if (existsSync(join(dir, '.git')) || dirname(dir) === dir) return { dir, rows: [] }
  }
}

const holds = (dir: string, path: string): boolean => {
  const rel = relative(dir, path)
  return rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
}

/** The nearest directory with a `package.json` at or above `from` and below `top`. */
function packageBelow(top: string, from: string): string | undefined {
  for (let dir = from; dir !== top && holds(top, dir); dir = dirname(dir))
    if (existsSync(join(dir, 'package.json'))) return realpathSync(dir)
  return undefined
}

/**
 * The manifest's token rows that are the site's to read: all but those in another package of the
 * monorepo. A sheet in the site's own package, in no package below the manifest (a shared one) or in a
 * workspace library the site depends on stays; another app's sheet is that app's to import.
 */
export function siteTokenRows(root: string): { dir: string; rows: TokenRow[] } {
  const { dir, rows } = tokenRows(root)
  if (rows.length === 0) return { dir, rows }
  const site = realpathSync(root)
  const libraries = new Set(workspaceLibraries(site))
  return {
    dir,
    rows: rows.filter((row) => {
      if (typeof row.out !== 'string') return true
      const owner = packageBelow(dir, dirname(join(dir, row.out)))
      return owner === undefined || libraries.has(owner) || holds(owner, site)
    }),
  }
}

/** The css token sheets the site puts on every page, absolute; a `scope: 'page'` row is the page's own import. */
export function tokenSheets(root: string): string[] {
  const { dir, rows } = siteTokenRows(root)
  return rows.flatMap((row) =>
    typeof row.out === 'string' && row.format === 'css' && row.scope !== 'page'
      ? [join(dir, row.out)]
      : [],
  )
}

/**
 * The sheet: `static.css`, the recorded token sheets, then the `@source` lines the Vite plugin's
 * renderer writes for the same closure (`renderSources`), less what `static.css` already sources.
 * A build passes `modules` and sources the files those imports run instead: a directory line would
 * ship the utilities of every part in it. The package's code is left out first, which also undoes what
 * `static.css` sources itself, so of the static parts only the reached ones stay. The dev server keeps the directories, so a part added from
 * a subpath already in use is styled without a restart. `outFile` is where it lands.
 */
export function renderSiteSources(input: {
  outFile: string
  pkgRoot: string
  keys: readonly string[]
  tags: boolean
  tokenSheets: readonly string[]
  modules?: readonly ModuleImport[]
}): string {
  const from = dirname(input.outFile)
  const head = [
    '/* @generated by basaltAstro() from basalt-ui/astro on every build and dev start; do not edit, do not commit. */',
    '@import "basalt-ui/static.css";',
    ...input.tokenSheets.map((sheet) => `@import "${posix(relative(from, sheet))}";`),
  ]
  if (input.modules !== undefined) {
    const reached = reachedModules(input.pkgRoot, input.modules)
    // Tailwind scans every sibling of a listed file in a `node_modules` below the site root; the last
    // matching line wins, so the package is left out first and the files are named after it.
    return [
      ...head,
      `@source not "${posix(relative(from, codeRoot(input.pkgRoot)))}";`,
      ...reached.map((file) => `@source "${posix(relative(from, file))}";`),
      ...PRESET_FILES.map((file) => `@source not "../${file}";`),
      '',
    ].join('\n')
  }
  const closure = closureOf(input.keys, packageGraph(input.pkgRoot))
  const subpaths = [
    ...closure.subpaths.filter((key) => !COVERED.has(key)),
    ...(input.tags ? [TAG_DIR] : []),
  ]
  const [, ...sources] = renderSources({
    appRoot: dirname(from),
    pkgRoot: input.pkgRoot,
    closure: { ...closure, subpaths },
    shipped: shippedPrimitives(input.pkgRoot).filter((name) => !STATIC_PRIMITIVES.has(name)),
    ejected: [],
  }).split('\n')
  return [...head, ...sources].join('\n')
}
