/**
 * Who uses a public part, read from code: `bun scripts/part-users.ts [--json]` (repo only).
 *
 * Per public value name it lists the files of the consumer checkouts beside this repo that import it
 * (static, re-exported or lazy `import()`), the files of this repo's apps and blocks that do, and the
 * public parts whose source draws or calls it. A checkout that is not there is named, so a count of
 * zero is never read as "unused" for it. `consumers.json` is corrected from this output.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

import ts from 'typescript'

import { isEjectPath } from './export-keys'
import { readShards } from './export-surface-shards.mjs'

/** The sibling repos that install basalt-ui; a new dependant beside them is picked up on its own. */
export const CHECKOUTS: readonly string[] = [
  'agent-workflows',
  'argo',
  'basalt-native-lab',
  'basalt-ui-draw',
  'basalt-ui-mail',
  'basalt-ui-obsidian',
  'email-gateway',
  'free-planning-poker',
  'home',
  'image-gateway',
  'iris',
  'jkrumm.com',
  'linewatch',
  'rb',
  'rollhook',
  'shutterflow',
  'software-factory',
  'weatherorb',
]

const CODE = /\.(?:tsx?|jsx?|mts|mjs|astro|mdx)$/
const PACKAGE = /^basalt-ui(?:\/|$)/
/** An Astro part with its own file is a default import (as `scripts/shown.ts` reads it). */
const ASTRO_PART = /^basalt-ui\/astro\/(?:[\w-]+\/)*(\w+)\.astro$/

// ── One file ────────────────────────────────────────────────────────────────────────────────────

/** The script parts of an `.astro` or `.mdx` file; any other file as it is. */
function scriptOf(file: string, text: string): string {
  if (file.endsWith('.mdx')) {
    const prose = text.replace(/^(```|~~~)[\s\S]*?^\1/gm, '')
    return [...prose.matchAll(/^(?:import|export)\s[^'"]*?['"][^'"\n]+['"]/gm)]
      .map((m) => m[0])
      .join('\n')
  }
  if (!file.endsWith('.astro')) return text
  const front = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? ''
  const scripts = [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1])
  return [front, ...scripts].join('\n')
}

function parse(file: string, text: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    scriptOf(file, text),
    ts.ScriptTarget.Latest,
    true,
    // A plain `.ts` read as TSX loses the statements after a generic arrow (`<T>(x) => x`).
    /\.[mc]?ts$/.test(file) ? ts.ScriptKind.TS : ts.ScriptKind.TSX,
  )
}

/** The specifier of a lazy `import('…')` call. */
function lazySpecifier(node: ts.Node): string | undefined {
  if (!ts.isCallExpression(node) || node.expression.kind !== ts.SyntaxKind.ImportKeyword) return
  const [arg] = node.arguments
  return arg && ts.isStringLiteralLike(arg) ? arg.text : undefined
}

function bindingNames(pattern: ts.ObjectBindingPattern): string[] {
  return pattern.elements.flatMap((e) => {
    const key = e.propertyName ?? e.name
    return ts.isIdentifier(key) ? [key.text] : []
  })
}

/** Every `<name>.x` read and `const { x } = <name>` under `scope`. */
function membersOf(scope: ts.Node, name: string): string[] {
  const out: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isPropertyAccessExpression(node) || ts.isQualifiedName(node)) {
      const left = ts.isQualifiedName(node) ? node.left : node.expression
      const right = ts.isQualifiedName(node) ? node.right : node.name
      if (ts.isIdentifier(left) && left.text === name) out.push(right.text)
    }
    if (
      ts.isVariableDeclaration(node) &&
      ts.isObjectBindingPattern(node.name) &&
      node.initializer &&
      ts.isIdentifier(node.initializer) &&
      node.initializer.text === name
    )
      out.push(...bindingNames(node.name))
    ts.forEachChild(node, visit)
  }
  visit(scope)
  return out
}

/** The names a lazy `import()` call takes from its module: `.then(…)`, `await` and `.x` forms. */
function lazyNames(call: ts.Node): string[] {
  let node = call
  while (ts.isParenthesizedExpression(node.parent) || ts.isAwaitExpression(node.parent))
    node = node.parent
  const parent = node.parent
  if (ts.isPropertyAccessExpression(parent) && parent.expression === node) {
    if (parent.name.text !== 'then') return [parent.name.text]
    const outer = parent.parent
    const fn = ts.isCallExpression(outer) ? outer.arguments[0] : undefined
    if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) return []
    const param = fn.parameters[0]?.name
    if (!param) return []
    if (ts.isObjectBindingPattern(param)) return bindingNames(param)
    return ts.isIdentifier(param) ? membersOf(fn.body, param.text) : []
  }
  if (ts.isVariableDeclaration(parent)) {
    if (ts.isObjectBindingPattern(parent.name)) return bindingNames(parent.name)
    if (ts.isIdentifier(parent.name)) return membersOf(call.getSourceFile(), parent.name.text)
  }
  return []
}

/** The value names a file takes from `basalt-ui` or one of its subpaths. Type-only imports do not count. */
export function importedNames(file: string, text: string): Set<string> {
  const source = parse(file, text)
  const names = new Set<string>()
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = node.importClause
      const astroPart = ASTRO_PART.exec(node.moduleSpecifier.text)?.[1]
      if (astroPart) names.add(astroPart)
      else if (PACKAGE.test(node.moduleSpecifier.text) && clause && !clause.isTypeOnly) {
        const bindings = clause.namedBindings
        if (bindings && ts.isNamespaceImport(bindings)) {
          for (const name of membersOf(source, bindings.name.text)) names.add(name)
        } else {
          for (const el of bindings?.elements ?? [])
            if (!el.isTypeOnly) names.add((el.propertyName ?? el.name).text)
        }
      }
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier && !node.isTypeOnly) {
      const spec = node.moduleSpecifier
      if (ts.isStringLiteral(spec) && PACKAGE.test(spec.text) && node.exportClause) {
        if (ts.isNamedExports(node.exportClause))
          for (const el of node.exportClause.elements)
            if (!el.isTypeOnly) names.add((el.propertyName ?? el.name).text)
      }
    } else {
      const spec = lazySpecifier(node)
      if (spec && PACKAGE.test(spec)) for (const name of lazyNames(node)) names.add(name)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return names
}

// ── Checkouts ───────────────────────────────────────────────────────────────────────────────────

function trackedFiles(root: string): string[] {
  try {
    return execFileSync('git', ['-C', root, 'ls-files', '-z'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .split('\0')
      .filter(Boolean)
  } catch {
    return readdirSync(root, { recursive: true, encoding: 'utf8' })
  }
}

/** Name → the code files under `root` (relative to it) that import it. */
export function scanCheckout(
  root: string,
  keep: (file: string) => boolean = () => true,
): Map<string, string[]> {
  const out = new Map<string, string[]>()
  for (const file of trackedFiles(root).toSorted()) {
    if (!CODE.test(file) || /(?:^|\/)(?:node_modules|dist|\.claude)\//.test(file) || !keep(file))
      continue
    const path = join(root, file)
    if (!existsSync(path)) continue
    const text = readFileSync(path, 'utf8')
    if (!text.includes('basalt-ui')) continue
    for (const name of importedNames(file, text)) out.set(name, [...(out.get(name) ?? []), file])
  }
  return out
}

/** Sibling directories of `dir` whose package.json files name basalt-ui as a dependency. */
export function discoverDependants(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name !== 'basalt-ui')
    .map((e) => e.name)
    .filter((repo) =>
      trackedFiles(join(dir, repo)).some(
        (f) =>
          /(?:^|\/)package\.json$/.test(f) &&
          !f.includes('node_modules/') &&
          existsSync(join(dir, repo, f)) &&
          /"basalt-ui"\s*:/.test(readFileSync(join(dir, repo, f), 'utf8')),
      ),
    )
}

// ── The package's own draw graph ────────────────────────────────────────────────────────────────

type Module = {
  readonly decls: Map<string, ts.Node[]>
  readonly imports: Map<string, { readonly from: string; readonly name: string }>
  readonly reexports: Map<string, { readonly from: string; readonly name: string }>
  readonly stars: string[]
}

function resolveModule(from: string, spec: string): string | undefined {
  if (!spec.startsWith('.')) return
  const base = resolve(dirname(from), spec).replace(/\.js$/, '')
  return [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')].find(
    (c) => /\.tsx?$/.test(c) && existsSync(c),
  )
}

function loadModule(file: string): Module {
  const source = parse(file, readFileSync(file, 'utf8'))
  const mod: Module = { decls: new Map(), imports: new Map(), reexports: new Map(), stars: [] }
  const add = (name: string, node: ts.Node) =>
    mod.decls.set(name, [...(mod.decls.get(name) ?? []), node])
  for (const node of source.statements) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const from = resolveModule(file, node.moduleSpecifier.text)
      const clause = node.importClause
      if (!from || !clause || clause.isTypeOnly || !clause.namedBindings) continue
      if (ts.isNamespaceImport(clause.namedBindings)) {
        mod.imports.set(clause.namedBindings.name.text, { from, name: '*' })
      } else {
        for (const el of clause.namedBindings.elements)
          if (!el.isTypeOnly)
            mod.imports.set(el.name.text, { from, name: (el.propertyName ?? el.name).text })
      }
    } else if (ts.isExportDeclaration(node)) {
      if (node.isTypeOnly) continue
      const spec = node.moduleSpecifier
      const from = spec && ts.isStringLiteral(spec) ? resolveModule(file, spec.text) : undefined
      if (!node.exportClause) {
        if (from) mod.stars.push(from)
      } else if (ts.isNamedExports(node.exportClause)) {
        for (const el of node.exportClause.elements) {
          const name = (el.propertyName ?? el.name).text
          if (el.isTypeOnly) continue
          if (from) mod.reexports.set(el.name.text, { from, name })
          else if (el.name.text !== name) mod.reexports.set(el.name.text, { from: file, name })
        }
      }
    } else if (ts.isVariableStatement(node)) {
      for (const d of node.declarationList.declarations) {
        if (ts.isIdentifier(d.name)) add(d.name.text, d)
        else
          for (const el of d.name.elements)
            if (!ts.isOmittedExpression(el)) add(el.name.getText(), d)
      }
    } else if (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) {
      if (node.name) add(node.name.text, node)
    } else if (
      // `Card.Footer = CardFooter` belongs to `Card`.
      ts.isExpressionStatement(node) &&
      ts.isBinaryExpression(node.expression) &&
      ts.isPropertyAccessExpression(node.expression.left) &&
      ts.isIdentifier(node.expression.left.expression)
    ) {
      add(node.expression.left.expression.text, node)
    }
  }
  return mod
}

export type Part = {
  /** The source file that declares it. */
  readonly file: string
  /** The public parts whose source reaches this one, directly or through private helpers. */
  readonly drawnBy: string[]
  /** Per part of `drawnBy`, the source file on its way that names this one. */
  readonly drawnIn: Record<string, string>
  /** Source lines that only this name reaches: its own declaration and the helpers nothing else uses. */
  readonly lines: number
}

/**
 * For every public name, which other public names draw or call it. `entries` is
 * `[entry source file, the public names it exports]` per subpath.
 */
export function drawGraph(entries: readonly (readonly [string, readonly string[]])[]) {
  const modules = new Map<string, Module>()
  const moduleOf = (file: string) => {
    let mod = modules.get(file)
    if (!mod) modules.set(file, (mod = loadModule(file)))
    return mod
  }
  /** The `file#name` that declares what `file` exports or binds as `name`. */
  const declarationOf = (
    file: string,
    name: string,
    seen = new Set<string>(),
  ): string | undefined => {
    const key = `${file}#${name}`
    if (seen.has(key)) return
    seen.add(key)
    const mod = moduleOf(file)
    const renamed = mod.reexports.get(name)
    if (renamed) return declarationOf(renamed.from, renamed.name, seen)
    if (mod.decls.has(name)) return key
    const imported = mod.imports.get(name)
    if (imported) return declarationOf(imported.from, imported.name, seen)
    for (const star of mod.stars) {
      const found = declarationOf(star, name, seen)
      if (found) return found
    }
    return
  }

  /** The declarations behind every name `file` has, its `export *` modules included. */
  const everythingIn = (file: string, seen = new Set<string>()): string[] => {
    if (seen.has(file)) return []
    seen.add(file)
    const mod = moduleOf(file)
    const own = [...mod.decls.keys(), ...mod.reexports.keys()]
    return [
      ...own.flatMap((name) => declarationOf(file, name) ?? []),
      ...mod.stars.flatMap((star) => everythingIn(star, seen)),
    ]
  }

  const publicNodes = new Map<string, string>()
  for (const [entry, names] of entries) {
    for (const name of names) {
      const node = declarationOf(entry, name)
      if (node) publicNodes.set(node, name)
    }
  }

  const edgeCache = new Map<string, Set<string>>()
  const edgesOf = (key: string) => {
    let edges = edgeCache.get(key)
    if (edges) return edges
    edges = new Set<string>()
    const [file = '', name = ''] = key.split('#')
    const mod = moduleOf(file)
    const link = (target: string | undefined) => {
      if (target && target !== key) edges.add(target)
    }
    const visit = (node: ts.Node) => {
      if (ts.isTypeNode(node) || ts.isInterfaceDeclaration(node)) return
      const spec = lazySpecifier(node)
      const lazy = spec ? resolveModule(file, spec) : undefined
      if (lazy) {
        const taken = lazyNames(node)
        // A bare loader (`chunk(() => import('./x'))`) names nothing: take all the module has.
        if (taken.length > 0) for (const n of taken) link(declarationOf(lazy, n))
        else for (const target of everythingIn(lazy)) link(target)
      }
      if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)) {
        const ns = mod.imports.get(node.expression.text)
        if (ns?.name === '*') link(declarationOf(ns.from, node.name.text))
      }
      if (ts.isIdentifier(node)) {
        const parent = node.parent
        const isMemberName =
          (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
          (ts.isPropertyAssignment(parent) && parent.name === node) ||
          (ts.isJsxAttribute(parent) && parent.name === node)
        if (!isMemberName && (mod.decls.has(node.text) || mod.imports.has(node.text)))
          link(declarationOf(file, node.text))
      }
      ts.forEachChild(node, visit)
    }
    for (const decl of mod.decls.get(name) ?? []) visit(decl)
    edgeCache.set(key, edges)
    return edges
  }

  const drawnBy = new Map<string, Map<string, string>>()
  const reachedBy = new Map<string, Set<string>>()
  for (const [start, part] of publicNodes) {
    const stack = [start]
    const seen = new Set(stack)
    while (stack.length > 0) {
      const key = stack.pop() as string
      reachedBy.set(key, (reachedBy.get(key) ?? new Set()).add(part))
      for (const next of edgesOf(key)) {
        const other = publicNodes.get(next)
        if (other !== undefined && other !== part) {
          const by = drawnBy.get(other) ?? new Map<string, string>()
          drawnBy.set(other, by.set(part, by.get(part) ?? key.split('#')[0] ?? ''))
        } else if (!seen.has(next)) {
          seen.add(next)
          stack.push(next)
        }
      }
    }
  }

  const lines = new Map<string, number>()
  for (const [key, parts] of reachedBy) {
    const [only] = parts
    if (parts.size !== 1 || only === undefined) continue
    const [file = '', name = ''] = key.split('#')
    for (const decl of moduleOf(file).decls.get(name) ?? []) {
      const source = decl.getSourceFile()
      const from = source.getLineAndCharacterOfPosition(decl.getStart()).line
      const to = source.getLineAndCharacterOfPosition(decl.getEnd()).line
      lines.set(only, (lines.get(only) ?? 0) + to - from + 1)
    }
  }

  return new Map<string, Part>(
    [...publicNodes].map(([node, name]) => [
      name,
      {
        file: node.split('#')[0] ?? '',
        drawnBy: [...(drawnBy.get(name)?.keys() ?? [])].toSorted(),
        drawnIn: Object.fromEntries(drawnBy.get(name) ?? []),
        lines: lines.get(name) ?? 0,
      },
    ]),
  )
}

/** Each subpath of the export-surface shards with its source entry and public names. */
export function surfaceEntries(pkgRoot: string): [string, string[]][] {
  const surface = readShards(join(pkgRoot, 'scripts/export-surface'))
  const manifest = JSON.parse(readFileSync(join(pkgRoot, 'package.json'), 'utf8')) as {
    exports: Record<string, { import?: string } | string | null>
  }
  const out: [string, string[]][] = []
  for (const [subpath, names] of Object.entries(surface)) {
    if (isEjectPath(subpath)) continue
    let target = manifest.exports[subpath]
    let stem = ''
    if (!target && subpath.startsWith('./ui/')) {
      target = manifest.exports['./ui/*']
      stem = subpath.slice('./ui/'.length)
    }
    if (typeof target !== 'object' || !target?.import) continue
    const js = target.import.replace('*', stem).replace('/dist/', '/src/')
    const entry = resolveModule(join(pkgRoot, 'package.json'), js)
    if (entry) out.push([entry, [...names]])
  }
  return out
}

// ── The report ──────────────────────────────────────────────────────────────────────────────────

export type Users = Part & {
  /** `repo:path` in a sibling checkout. */
  readonly apps: string[]
  /** `basalt-ui:path` in this repo's apps and blocks. */
  readonly here: string[]
}

export function partUsers(options: {
  readonly names: readonly string[]
  readonly checkoutsDir: string
  readonly checkouts: readonly string[]
  readonly parts: ReadonlyMap<string, Part>
  readonly repoRoot?: string
}): { missing: string[]; users: Record<string, Users> } {
  const { names, checkoutsDir, checkouts, parts, repoRoot } = options
  const missing: string[] = []
  const apps = new Map<string, string[]>()
  for (const repo of [...new Set(checkouts)].toSorted()) {
    const root = join(checkoutsDir, repo)
    if (!existsSync(root)) {
      missing.push(repo)
      continue
    }
    for (const [name, files] of scanCheckout(root))
      apps.set(name, [...(apps.get(name) ?? []), ...files.map((f) => `${repo}:${f}`)])
  }
  const here = repoRoot
    ? scanCheckout(repoRoot, (f) => /^(?:apps\/|packages\/basalt-ui\/blocks\/)/.test(f))
    : new Map<string, string[]>()
  const users = Object.fromEntries(
    [...names].toSorted().map((name) => [
      name,
      {
        apps: apps.get(name) ?? [],
        here: (here.get(name) ?? []).map((f) => `basalt-ui:${f}`),
        file: repoRoot ? relative(repoRoot, parts.get(name)?.file ?? repoRoot) : '',
        drawnBy: parts.get(name)?.drawnBy ?? [],
        drawnIn: Object.fromEntries(
          Object.entries(parts.get(name)?.drawnIn ?? {}).map(([part, f]) => [
            part,
            repoRoot ? relative(repoRoot, f) : f,
          ]),
        ),
        lines: parts.get(name)?.lines ?? 0,
      },
    ]),
  )
  return { missing, users }
}

if (import.meta.main) {
  const pkgRoot = resolve(import.meta.dirname, '..')
  const repoRoot = resolve(pkgRoot, '../..')
  // A linked worktree sits inside the main checkout: the siblings are beside the main one.
  const common = execFileSync(
    'git',
    ['-C', pkgRoot, 'rev-parse', '--path-format=absolute', '--git-common-dir'],
    { encoding: 'utf8' },
  ).trim()
  const checkoutsDir = resolve(dirname(common), '..')
  const entries = surfaceEntries(pkgRoot)
  const report = partUsers({
    names: entries.flatMap(([, names]) => names),
    checkoutsDir,
    checkouts: [...CHECKOUTS, ...discoverDependants(checkoutsDir)],
    parts: drawGraph(entries),
    repoRoot,
  })
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(report, null, 2))
  } else {
    for (const repo of report.missing)
      console.log(`missing checkout: ${relative(repoRoot, join(checkoutsDir, repo))}`)
    for (const [name, u] of Object.entries(report.users)) {
      console.log(`${name}: ${u.apps.length} app file(s), ${u.here.length} in this repo`)
      for (const file of [...u.apps, ...u.here]) console.log(`  ${file}`)
      for (const part of u.drawnBy) console.log(`  drawn by ${part} (${u.drawnIn[part]})`)
    }
  }
}
