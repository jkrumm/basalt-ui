/**
 * `basalt-ui docs <Type>`: the types a part's signature names, answered from the package's shipped
 * `src/` at run time, so no second copy of a definition ships and none can drift. Node built-ins only.
 * A declaration is found by name at the start of a line (the source is formatted, so a top-level
 * declaration starts in column 0 and runs while its lines are indented or close a bracket). A type
 * is exported when an entry named by package.json `exports` reaches its name through `export` lists.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { DocFile } from './catalog'
import { typeNamesIn } from './signature-names'

export type TypeDecl = {
  name: string
  kind: 'interface' | 'type' | 'enum' | 'class' | 'const'
  /** The declaration as written, `export` dropped, field comments kept. */
  def: string
  /** The first JSDoc paragraph, or ''. */
  doc: string
  /** The path from the package root: `src/cards/meter.tsx`. */
  file: string
  exported: boolean
}

const SOURCE = /\.tsx?$/
const SKIPPED = /(\.d\.ts|\.(test(-support)?|type-(guard|test))\.tsx?|\.cases\.ts|\.oxlint\.mjs)$/

/** Every shipped source file of the package, sorted: `src/` minus tests and declarations. */
export function sourceFiles(pkgRoot: string): string[] {
  const src = join(pkgRoot, 'src')
  if (!existsSync(src)) return []
  return readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((f) => SOURCE.test(f) && !SKIPPED.test(f) && !f.includes('node_modules'))
    .toSorted()
    .map((f) => join('src', f))
}

const HEAD =
  /^(export\s+)?(?:declare\s+)?(?:abstract\s+)?(interface|type|enum|class|const)\s+([A-Za-z_$][\w$]*)/

/** The lines of the declaration starting at `start`: it continues over indented lines and bracket closers. */
function declarationEnd(lines: readonly string[], start: number): number {
  let end = start
  for (let at = start + 1; at < lines.length; at++) {
    const line = lines[at]!
    if (line.trim() === '') continue
    if (/^[\s})\]>]/.test(line)) end = at
    else break
  }
  return end
}

/** The first paragraph of the JSDoc block that ends on the line above `start`. */
function docAbove(lines: readonly string[], start: number): string {
  if (!lines[start - 1]?.trim().endsWith('*/')) return ''
  let open = start - 1
  while (open >= 0 && !lines[open]!.trimStart().startsWith('/**')) open--
  if (open < 0) return ''
  const body = lines.slice(open, start).map((l) =>
    l
      .replace(/^\s*\/\*\*+ ?/, '')
      .replace(/\s*\*\/\s*$/, '')
      .replace(/^\s*\* ?/, ''),
  )
  const paragraph: string[] = []
  for (const line of body) {
    if (line.trim() === '' || line.startsWith('@')) {
      if (paragraph.length > 0) break
      if (line.startsWith('@')) break
      continue
    }
    paragraph.push(line.trim())
  }
  return paragraph.join(' ')
}

/** Every top-level declaration of `name` in one source text. */
function declarationsIn(text: string, file: string, name: string): TypeDecl[] {
  if (!text.includes(name)) return []
  const lines = text.split('\n')
  const found: TypeDecl[] = []
  lines.forEach((line, at) => {
    const m = HEAD.exec(line)
    if (m === null || m[3] !== name) return
    const end = declarationEnd(lines, at)
    found.push({
      name,
      kind: m[2] as TypeDecl['kind'],
      def: lines
        .slice(at, end + 1)
        .join('\n')
        .replace(/^export\s+(declare\s+)?/, ''),
      doc: docAbove(lines, at),
      file,
      exported: m[1] !== undefined,
    })
  })
  return found
}

type Source = { texts: Map<string, string>; exports: Map<string, Set<string>> }
const sources = new Map<string, Source>()

/** The shipped source read once per package root: a run asks about many names. */
function sourceOf(pkgRoot: string): Source {
  const known = sources.get(pkgRoot)
  if (known !== undefined) return known
  const texts = new Map(
    sourceFiles(pkgRoot).map((f) => [f, readFileSync(join(pkgRoot, f), 'utf8')]),
  )
  const read = { texts, exports: new Map<string, Set<string>>() }
  sources.set(pkgRoot, read)
  return read
}

/** Every declaration of `name` in the shipped source, in file order. */
export function findTypeDecls(pkgRoot: string, name: string): TypeDecl[] {
  return [...sourceOf(pkgRoot).texts].flatMap(([file, text]) => declarationsIn(text, file, name))
}

/** Every type name the shipped source declares at the top level, for the nearest-name hint. */
export function declaredTypeNames(pkgRoot: string): string[] {
  const names = new Set<string>()
  for (const text of sourceOf(pkgRoot).texts.values()) {
    for (const line of text.split('\n')) {
      const m = HEAD.exec(line)
      if (m !== null) names.add(m[3]!)
    }
  }
  return [...names].toSorted()
}

// ── Exports ──────────────────────────────────────────────────────────────────────────────────────

const RESOLVE = ['.ts', '.tsx', '/index.ts', '/index.tsx']

function resolveSpecifier(pkgRoot: string, from: string, spec: string): string | undefined {
  const base = join(from, '..', spec)
  return RESOLVE.map((ext) => `${base}${ext}`).find((f) => sourceOf(pkgRoot).texts.has(f))
}

/** The names a module's `export` statements publish, following relative re-exports; unreadable files add none. */
export function exportedNames(
  pkgRoot: string,
  file: string,
  seen: Set<string> = new Set(),
): Set<string> {
  const cache = sourceOf(pkgRoot).exports
  const done = cache.get(file)
  if (done !== undefined) return done
  const names = new Set<string>()
  if (seen.has(file)) return names
  seen.add(file)
  const text = sourceOf(pkgRoot).texts.get(file)
  if (text === undefined) return names
  for (const m of text.matchAll(
    /^export\s+(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:const|let|function\*?|interface|type|enum|class)\s+([A-Za-z_$][\w$]*)/gm,
  )) {
    names.add(m[1]!)
  }
  for (const m of text.matchAll(
    /^export\s+(?:type\s+)?\{([^}]*)\}(?:\s*from\s*['"]([^'"]+)['"])?/gm,
  )) {
    for (const item of m[1]!.split(',')) {
      const exported = item
        .replace(/^\s*type\s+/, '')
        .split(/\s+as\s+/)
        .pop()!
        .trim()
      if (exported !== '') names.add(exported)
    }
  }
  for (const m of text.matchAll(/^export\s+(?:type\s+)?\*\s+from\s*['"](\.[^'"]*)['"]/gm)) {
    const target = resolveSpecifier(pkgRoot, file, m[1]!)
    if (target !== undefined) for (const n of exportedNames(pkgRoot, target, seen)) names.add(n)
  }
  if (seen.size === 1) cache.set(file, names)
  return names
}

/** The package's import specifiers with their source entry: `basalt-ui/cards` → `src/cards/index.ts`; the root last. */
export function entries(pkgRoot: string): Array<{ subpath: string; file: string }> {
  const pkgPath = join(pkgRoot, 'package.json')
  if (!existsSync(pkgPath)) return []
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as {
    name: string
    exports?: Record<string, unknown>
  }
  const out: Array<{ subpath: string; file: string }> = []
  for (const [key, value] of Object.entries(pkg.exports ?? {})) {
    const types = (value as { types?: unknown } | null)?.types
    if (typeof types !== 'string') continue
    const spec = key === '.' ? pkg.name : `${pkg.name}${key.slice(1)}`
    const stem = types.replace(/^\.\/dist\//, 'src/').replace(/\.d\.ts$/, '')
    if (!stem.includes('*')) {
      const file = [`${stem}.ts`, `${stem}.tsx`].find((f) => existsSync(join(pkgRoot, f)))
      if (file !== undefined) out.push({ subpath: spec, file })
      continue
    }
    const dir = stem.slice(0, stem.indexOf('*'))
    const suffix = stem.slice(stem.indexOf('*') + 1)
    if (!existsSync(join(pkgRoot, dir))) continue
    for (const f of readdirSync(join(pkgRoot, dir))) {
      if (!SOURCE.test(f) || SKIPPED.test(f)) continue
      const base = f.replace(SOURCE, '')
      if (suffix === '' || f === `${base}${suffix}`) {
        out.push({ subpath: spec.replace('*', base), file: join(dir, f) })
      }
    }
  }
  // A part's own subpath before the root, and the root before the `core/*` and `ui/*` internals.
  const rank = (subpath: string): number =>
    subpath === pkg.name ? 1 : /\/(core|ui)\//.test(subpath) ? 2 : 0
  return out.toSorted(
    (x, y) => rank(x.subpath) - rank(y.subpath) || x.subpath.localeCompare(y.subpath),
  )
}

/** The first subpath whose entry publishes `name`, a named subpath before the root; null when none does. */
export function importSubpath(pkgRoot: string, name: string): string | null {
  for (const { subpath, file } of entries(pkgRoot)) {
    if (exportedNames(pkgRoot, file).has(name)) return subpath
  }
  return null
}

// ── Users ────────────────────────────────────────────────────────────────────────────────────────

/** The `## Signature` code block of a doc, '' when it has none. */
export function signatureOf(text: string): string {
  const m = /\n## Signature\n+```ts\n([\s\S]*?)\n```/.exec(text)
  return m?.[1] ?? ''
}

/** The parts whose signature names `name`, sorted. */
export function partsTaking(docs: readonly DocFile[], name: string): string[] {
  return docs
    .filter((d) => !d.recipe && d.name !== undefined && d.name !== name)
    .filter((d) => typeNamesIn(signatureOf(d.text)).includes(name))
    .map((d) => d.name!)
    .toSorted()
}

/** The package a source file imports `name` from, when it is a dependency and no relative module. */
function dependencyOf(pkgRoot: string, name: string): string | undefined {
  const pattern = new RegExp(
    `import\\s+(?:type\\s+)?\\{[^}]*\\b${name}\\b[^}]*\\}\\s+from\\s*['"]([^'".][^'"]*)['"]`,
  )
  for (const text of sourceOf(pkgRoot).texts.values()) {
    if (!text.includes(name)) continue
    const m = pattern.exec(text)
    if (m !== null) return m[1]
  }
  return undefined
}

/** The name `alias` stands for where a source file writes `Original as alias`. */
function aliasOf(pkgRoot: string, alias: string): string | undefined {
  const pattern = new RegExp(`\\b([A-Za-z_$][\\w$]*)\\s+as\\s+${alias}\\b`)
  for (const text of sourceOf(pkgRoot).texts.values()) {
    if (!text.includes(alias)) continue
    const m = pattern.exec(text)
    if (m !== null) return m[1]
  }
  return undefined
}

/** What `basalt-ui docs <Type>` prints for one type. */
export function describeType(
  pkgRoot: string,
  docs: readonly DocFile[],
  name: string,
): string | undefined {
  if (!/^[A-Za-z_$][\w$]*$/.test(name)) return undefined
  const all = findTypeDecls(pkgRoot, name)
  const decl = all.find((d) => d.exported) ?? all[0]
  if (decl === undefined) {
    const original = aliasOf(pkgRoot, name)
    if (original !== undefined && original !== name) {
      const base = describeType(pkgRoot, docs, original)
      return base === undefined ? undefined : `${name} is a local alias of ${original}.\n\n${base}`
    }
    const dependency = dependencyOf(pkgRoot, name)
    return dependency === undefined
      ? undefined
      : `# ${name}\n\nA type of the dependency \`${dependency}\`, not defined by basalt-ui: read it there.`
  }
  const subpath = importSubpath(pkgRoot, name)
  const value = decl.kind === 'enum' || decl.kind === 'class' || decl.kind === 'const'
  const where =
    subpath === null
      ? 'not exported: a signature names it, an app cannot import it'
      : `import ${value ? '' : 'type '}{ ${name} } from '${subpath}'`
  const takers = partsTaking(docs, name)
  const shown = takers.slice(0, 12).join(', ')
  const more = takers.length > 12 ? ` and ${takers.length - 12} more` : ''
  const others = all.filter((d) => d !== decl).map((d) => d.file)
  return [
    `# ${name}`,
    '',
    `${decl.kind}, ${where}. Declared in \`${decl.file}\`.`,
    ...(decl.doc === '' ? [] : ['', decl.doc]),
    '',
    '```ts',
    decl.def,
    '```',
    ...(takers.length === 0 ? [] : ['', `Taken by: ${shown}${more}.`]),
    ...(others.length === 0 ? [] : ['', `Also declared in: ${others.join(', ')}.`]),
  ].join('\n')
}
