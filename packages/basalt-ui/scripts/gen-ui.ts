/**
 * The primitives generator: reads every `src/ui/<module>.tsx` cva table and part list statically
 * (TypeScript compiler API, never by executing the module) and writes what must not drift from them:
 *
 * - `src/ui/slots.ts`: `SLOTS`, every module's `<module>Parts` as plain literal data.
 * - `src/ui/no-restyle.generated.json`: one `no-restyle` contract per cva table.
 * - `docs/<module>.md`: the six frontmatter keys of `docs-format.ts`, each component's props (read
 *   through the type checker, as `gen-docs` prints a composite's), the axes and the slots. A module
 *   without a JSDoc `@useWhen` and `@neverWhen` on its primary export fails the check.
 *
 * A module is every `src/ui/*.tsx` that is not a test or a guard; it must export `<module>Parts`: a list
 * where basalt writes each part's `data-slot`, or, for a module on UI SDK, an object from the part's name
 * (its `data-name`) to the `data-slot` UI SDK gives it. `UI_SDK_PARTS` in `slots.ts` holds the objects,
 * and each exported `<x>Variants` cva table pairs with the part `kebab(x)`, which must be listed in
 * it. A table that cannot be read statically (spread, computed key, non-literal) is a hard error.
 *
 * Usage: bun packages/basalt-ui/scripts/gen-ui.ts            write the outputs
 *        bun packages/basalt-ui/scripts/gen-ui.ts --check    exit 1 on drift
 *        --root <dir>   treat <dir> as the package (fixtures): package.json, src/ui, docs in it
 */
import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { SURFACES } from '../src/surfaces'
import { checkExport, formatExportDoc } from './docs-format'
import type { ExportJsdoc } from './docs-format'
import { compilerOptions, kebab, signatureOf } from './gen-docs'
import { createProgram } from './source-program'
import { SUBPATH_REQUIRED_PEERS } from './surface-gates'

const REAL_PKG = join(import.meta.dirname, '..')
const UI_KEY = './ui/*'
const HINT = 'run: bun packages/basalt-ui/scripts/gen-ui.ts'
const PRINT_WIDTH = 100

export type UiRoots = {
  /** The package directory: `package.json`, `src/ui`, `docs`. */
  pkgRoot: string
  /** Peer package names one `./ui/<module>` needs. */
  peers: (module: string) => readonly string[]
}

/**
 * The `./ui/*` peers one module reaches: its source graph through relative imports, the bare
 * packages it names (lazy `import()` included), kept to the subpath's own list. `./ui/*` states the
 * union for llms.txt; a module's doc names only what that module loads.
 */
function modulePeers(pkgRoot: string, module: string, allowed: ReadonlySet<string>): string[] {
  const found = new Set<string>()
  const seen = new Set<string>()
  const stack = [join(pkgRoot, 'src/ui', `${module}.tsx`)]
  const SPEC = /(?:\bfrom\s*|^\s*import\s*|\bimport\(\s*)['"]([^'"]+)['"]/gm
  while (stack.length > 0) {
    const file = stack.pop() as string
    if (seen.has(file) || !existsSync(file)) continue
    seen.add(file)
    for (const [, spec = ''] of readFileSync(file, 'utf8').matchAll(SPEC)) {
      if (spec.startsWith('.')) {
        const base = join(file, '..', spec)
        const next = [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].find(existsSync)
        if (next !== undefined) stack.push(next)
        continue
      }
      const [first = '', second] = spec.split('/')
      const name = first.startsWith('@') && second !== undefined ? `${first}/${second}` : first
      if (allowed.has(name)) found.add(name)
    }
  }
  return [...found].toSorted()
}

const realPeers = (module: string): string[] => {
  const spec = (SURFACES as Record<string, { optionalPeers?: readonly string[] }>)[UI_KEY]
  const allowed = new Set([
    ...(SUBPATH_REQUIRED_PEERS[UI_KEY] ?? []),
    ...(spec?.optionalPeers ?? []),
  ])
  return modulePeers(REAL_PKG, module, allowed)
}

export const REAL_ROOTS: UiRoots = { pkgRoot: REAL_PKG, peers: realPeers }

/** The layout of a fixture package under `--root`. */
export const fixtureRoots = (dir: string): UiRoots => ({ pkgRoot: dir, peers: () => [] })

/** The generated files, relative to the package root. */
export const SLOTS_FILE = 'src/ui/slots.ts'
export const CONTRACTS_FILE = 'src/ui/no-restyle.generated.json'

/**
 * Classes no primitive accepts through `className`: height and display belong to the table. `display`
 * is the bought rule's class group of that name (`flex`, `block`, `grid`, `hidden`, `inline-flex`...), not an
 * entry per class: a bare `flex` entry also names the `flex` group (`flex-1`, `flex-none`), which the
 * docs call layout, so it refused what `className` is for.
 */
export const DENY = ['h-*', 'min-h-*', 'size-*', 'display']

/**
 * What a part's `className` takes beyond layout. `Pressable` carries no look of its own, so a caller
 * that makes it a card face states the face's radius: the two token radii, never another. Each is a
 * glob matching only its radius: `@shadcn/lint` warns on a bare entry in a project whose theme it
 * cannot read, and checks no glob.
 */
export const ALLOW_EXTRA: Readonly<Record<string, readonly string[]>> = {
  pressable: ['rounded-ctr*', 'rounded-chi*'],
}

/** Parts whose size is the caller's, so `size-*` is not denied: the bare `Ring` arc is sized in place. */
const SIZED_BY_CALLER: ReadonlySet<string> = new Set(['ring'])

// ── Names ────────────────────────────────────────────────────────────────────────────────────────

/** `toggle-group` → `ToggleGroup`. */
const pascal = (name: string): string =>
  name
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('')

/** `toggle-group` → `toggleGroup`. */
const camel = (name: string): string => {
  const p = pascal(name)
  return p.charAt(0).toLowerCase() + p.slice(1)
}

// ── Extraction ───────────────────────────────────────────────────────────────────────────────────

type Axis = { name: string; values: string[]; default: string | undefined }
/** A part's name (the kebab-case of its export) and the `data-slot` its element carries. */
type Part = { name: string; slot: string }
type Table = { exportName: string; part: string; axes: Axis[] }
type UiModule = {
  name: string
  parts: Part[]
  /** The parts are UI SDK's: each keeps its own `data-slot`, and `data-name` is basalt's mark on it. */
  uiSdk: boolean
  tables: Table[]
  jsdoc: ExportJsdoc | null
}

/** One exported component: its JSDoc summary, its printed signature and the names of its props. */
type Component = {
  name: string
  summary: string
  jsdoc: ExportJsdoc | null
  signature: string
  props: ReadonlySet<string>
}

/** Modules on disk: `src/ui/*.tsx`, tests and guards left out, sorted. */
export function moduleFiles(pkgRoot: string): string[] {
  const dir = join(pkgRoot, 'src', 'ui')
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx') && !f.includes('.guard.'))
    .toSorted()
}

function fail(file: string, source: ts.SourceFile, node: ts.Node, message: string): never {
  const { line } = source.getLineAndCharacterOfPosition(node.getStart(source))
  throw new Error(`src/ui/${file}:${line + 1}: ${message}`)
}

const unwrap = (node: ts.Expression): ts.Expression =>
  ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)
    ? unwrap(node.expression)
    : node

/** A literal property name, or undefined when it is computed or private. */
function keyName(name: ts.PropertyName): string | undefined {
  if (ts.isIdentifier(name) || ts.isStringLiteralLike(name) || ts.isNumericLiteral(name)) {
    return name.text
  }
  return undefined
}

type Reader = { file: string; source: ts.SourceFile; where: string }

/** The `key: value` pairs of an object literal; anything else (spread, computed, shorthand) fails. */
function entries(r: Reader, node: ts.Expression): Array<[string, ts.Expression]> {
  const obj = unwrap(node)
  if (!ts.isObjectLiteralExpression(obj)) {
    return fail(r.file, r.source, node, `${r.where} is not an object literal`)
  }
  return obj.properties.map((prop) => {
    const key = ts.isPropertyAssignment(prop) ? keyName(prop.name) : undefined
    if (!ts.isPropertyAssignment(prop) || key === undefined) {
      return fail(r.file, r.source, prop, `${r.where} has a spread, computed or shorthand member`)
    }
    return [key, prop.initializer]
  })
}

function literalValue(r: Reader, node: ts.Expression): string {
  const n = unwrap(node)
  if (ts.isStringLiteralLike(n) || ts.isNumericLiteral(n)) return n.text
  if (n.kind === ts.SyntaxKind.TrueKeyword) return 'true'
  if (n.kind === ts.SyntaxKind.FalseKeyword) return 'false'
  return fail(r.file, r.source, node, `${r.where} is not a literal`)
}

function readTable(r: Reader, exportName: string, call: ts.CallExpression): Table {
  const part = kebab(exportName.replace(/Variants$/, ''))
  const config = call.arguments[1]
  if (config === undefined) return { exportName, part, axes: [] }
  const members = new Map(entries({ ...r, where: `${exportName} config` }, config))
  const variants = members.get('variants')
  const defaults = new Map(
    members.has('defaultVariants')
      ? entries({ ...r, where: `${exportName} defaultVariants` }, members.get('defaultVariants')!)
      : [],
  )
  const axes = (
    variants === undefined ? [] : entries({ ...r, where: `${exportName} variants` }, variants)
  ).map(([axis, values]): Axis => {
    const names = entries({ ...r, where: `${exportName} variants.${axis}` }, values).map(([v]) => v)
    const fallback = defaults.get(axis)
    const value =
      fallback === undefined
        ? undefined
        : literalValue({ ...r, where: `${exportName} defaultVariants.${axis}` }, fallback)
    if (value !== undefined && !names.includes(value)) {
      return fail(
        r.file,
        r.source,
        fallback!,
        `${exportName} default ${axis}="${value}" is no value`,
      )
    }
    return { name: axis, values: names, default: value }
  })
  for (const [axis, node] of defaults) {
    if (!axes.some((a) => a.name === axis)) {
      fail(r.file, r.source, node, `${exportName} defaultVariants names unknown axis ${axis}`)
    }
  }
  return { exportName, part, axes }
}

function readParts(r: Reader, node: ts.Expression): Pick<UiModule, 'parts' | 'uiSdk'> {
  const list = unwrap(node)
  if (ts.isObjectLiteralExpression(list)) {
    const parts = entries(r, list).map(([name, slot]) => ({ name, slot: literalValue(r, slot) }))
    return { parts, uiSdk: true }
  }
  if (!ts.isArrayLiteralExpression(list)) {
    return fail(r.file, r.source, node, `${r.where} is not an array or object literal`)
  }
  const parts = list.elements.map((el) => {
    if (!ts.isStringLiteralLike(el))
      return fail(r.file, r.source, el, `${r.where} has a non-string`)
    return { name: el.text, slot: el.text }
  })
  return { parts, uiSdk: false }
}

/** Every `data-slot` a module's parts carry, once each: two parts may share one of UI SDK's. */
const slotsOf = (m: UiModule): string[] => [...new Set(m.parts.map((p) => p.slot))]

const firstParagraph = (text: string): string =>
  text
    .trim()
    .split(/\n\s*\n/)[0]!
    .trim()

/** The summary and routing tags of the module's primary export, or null without a JSDoc. */
function jsdocOf(node: ts.Node): ExportJsdoc | null {
  const doc = ts.getJSDocCommentsAndTags(node).find(ts.isJSDoc)
  if (doc === undefined) return null
  const tag = (name: string): string =>
    ts.getTextOfJSDocComment(doc.tags?.find((t) => t.tagName.text === name)?.comment)?.trim() ?? ''
  return {
    summary: firstParagraph(ts.getTextOfJSDocComment(doc.comment) ?? ''),
    useWhen: tag('useWhen'),
    neverWhen: tag('neverWhen'),
    instead: tag('instead'),
  }
}

const isExported = (node: ts.Node): boolean =>
  ts.canHaveModifiers(node) &&
  (ts.getModifiers(node) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)

/** One module: its parts, its cva tables in source order, the primary export's JSDoc. */
function readModule(pkgRoot: string, file: string): UiModule {
  const name = file.replace(/\.tsx$/, '')
  const text = readFileSync(join(pkgRoot, 'src', 'ui', file), 'utf8')
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const partsName = `${camel(name)}Parts`
  const primary = pascal(name)
  let read: ReturnType<typeof readParts> | undefined
  let jsdoc: ExportJsdoc | null = null
  // A module with no component named after it (`entity`) speaks
  // through its first documented component.
  let fallback: ExportJsdoc | null = null
  const tables: Table[] = []

  for (const statement of source.statements.filter(isExported)) {
    if (ts.isFunctionDeclaration(statement) && statement.name?.text === primary) {
      jsdoc = jsdocOf(statement)
    }
    if (ts.isFunctionDeclaration(statement) && fallback === null) fallback = jsdocOf(statement)
    if (!ts.isVariableStatement(statement)) continue
    for (const decl of statement.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || decl.initializer === undefined) continue
      const id = decl.name.text
      const r: Reader = { file, source, where: id }
      if (id === primary) jsdoc = jsdocOf(statement)
      if (id === partsName) read = readParts(r, decl.initializer)
      if (!id.endsWith('Variants')) continue
      const init = unwrap(decl.initializer)
      const isCva =
        ts.isCallExpression(init) &&
        ts.isIdentifier(init.expression) &&
        init.expression.text === 'cva'
      if (!isCva) fail(file, source, decl, `${id} is not a cva(base, config) call`)
      tables.push(readTable(r, id, init))
    }
  }

  if (read === undefined) {
    throw new Error(`src/ui/${file}: module ${name} exports no ${partsName}`)
  }
  for (const table of tables) {
    if (!read.parts.some((p) => p.name === table.part)) {
      throw new Error(
        `src/ui/${file}: ${table.exportName} pairs with part "${table.part}", which ${partsName} does not list`,
      )
    }
  }
  return { name, ...read, tables, jsdoc: jsdoc ?? fallback }
}

// ── Props ────────────────────────────────────────────────────────────────────────────────────────

type Exported = { symbol: ts.Symbol; declaration: ts.FunctionDeclaration; name: string }

/**
 * The functions a module exports, its own first, then those it re-exports from a module of their own
 * (`RichTooltip` sits in `core/` so a bundler can load it without `Tooltip`).
 */
function exportedFunctions(checker: ts.TypeChecker, source: ts.SourceFile): Exported[] {
  const own: Exported[] = []
  const forwarded: Exported[] = []
  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement) && isExported(statement)) {
      const symbol = statement.name && checker.getSymbolAtLocation(statement.name)
      if (symbol !== undefined && statement.name !== undefined) {
        own.push({ symbol, declaration: statement, name: statement.name.text })
      }
      continue
    }
    if (!ts.isExportDeclaration(statement) || statement.isTypeOnly) continue
    // Only a `core/` module: a re-exported sibling primitive is documented in its own file.
    const from = statement.moduleSpecifier
    if (!from || !ts.isStringLiteral(from) || !from.text.startsWith('../core/')) continue
    const clause = statement.exportClause
    if (clause === undefined || !ts.isNamedExports(clause)) continue
    for (const element of clause.elements) {
      const alias = checker.getSymbolAtLocation(element.name)
      if (alias === undefined || !(alias.flags & ts.SymbolFlags.Alias)) continue
      const symbol = checker.getAliasedSymbol(alias)
      const declaration = symbol.valueDeclaration
      if (declaration !== undefined && ts.isFunctionDeclaration(declaration)) {
        forwarded.push({ symbol, declaration, name: element.name.text })
      }
    }
  }
  return [...own, ...forwarded]
}

/** Every PascalCase exported function of each module, read through one type-checker program. */
function readComponents(
  pkgRoot: string,
  files: readonly string[],
): ReadonlyMap<string, readonly Component[]> {
  const paths = files.map((f) => join(pkgRoot, 'src', 'ui', f))
  const program = createProgram(paths, compilerOptions(pkgRoot))
  const checker = program.getTypeChecker()
  const out = new Map<string, Component[]>()
  for (const file of files) {
    const source = program.getSourceFile(join(pkgRoot, 'src', 'ui', file))
    const components: Component[] = []
    for (const { symbol, declaration: statement, name } of source
      ? exportedFunctions(checker, source)
      : []) {
      if (!/^[A-Z]/.test(name)) continue
      const first = checker.getTypeOfSymbolAtLocation(symbol, statement).getCallSignatures()[0]
        ?.parameters[0]
      const type =
        first === undefined ? undefined : checker.getTypeOfSymbolAtLocation(first, statement)
      const members = type === undefined ? [] : type.isUnion() ? type.types : [type]
      components.push({
        name,
        summary: jsdocOf(statement)?.summary ?? '',
        jsdoc: jsdocOf(statement),
        signature: signatureOf(checker, name, symbol, statement),
        props: new Set(members.flatMap((m) => checker.getPropertiesOfType(m).map((p) => p.name))),
      })
    }
    out.set(file, components)
  }
  return out
}

// ── Rendering ────────────────────────────────────────────────────────────────────────────────────

/** An inline array when the line fits, one element per line otherwise (both are oxfmt fixed points). */
function array(
  items: readonly string[],
  quote: (s: string) => string,
  lead: string,
  trail: string,
): string {
  const inline = `${lead}[${items.map(quote).join(', ')}]${trail}`
  if (inline.length <= PRINT_WIDTH) return inline
  const indent = /^\s*/.exec(lead)![0]
  return `${lead}[\n${items.map((i) => `${indent}  ${quote(i)},`).join('\n')}\n${indent}]${trail}`
}

const tsString = (s: string): string => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
const tsKey = (s: string): string => (/^[A-Za-z_$][\w$]*$/.test(s) ? s : tsString(s))

function renderSlots(modules: readonly UiModule[]): string {
  const lines = modules.map((m) => array(slotsOf(m), tsString, `  ${tsKey(m.name)}: `, ','))
  const moved = modules
    .filter((m) => m.uiSdk)
    .map((m) =>
      [
        `  ${tsKey(m.name)}: {`,
        ...m.parts.map((p) => `    ${tsKey(p.name)}: ${tsString(p.slot)},`),
        '  },',
      ].join('\n'),
    )
  return [
    '// Generated by scripts/gen-ui.ts; do not edit. Regenerate: bun packages/basalt-ui/scripts/gen-ui.ts',
    "// The owner of a `data-slot` is the part; SLOTS mirrors each module's `<name>Parts`.",
    '',
    '/** Every `data-slot` each `basalt-ui/ui/*` module renders, keyed by module name. */',
    modules.length === 0
      ? 'export const SLOTS = {} as const'
      : `export const SLOTS = {\n${lines.join('\n')}\n} as const`,
    '',
    '/**',
    ' * The modules on UI SDK: each part by its name, which its element carries as `data-name`, to the',
    " * `data-slot` UI SDK gives it. A module that is not here writes its parts' slots itself.",
    ' */',
    'export const UI_SDK_PARTS: Readonly<Record<string, Readonly<Record<string, string>>>> =' +
      (moved.length === 0 ? ' {}' : ` {\n${moved.join('\n')}\n}`),
    '',
    '/** A `basalt-ui/ui/*` module name. */',
    'export type SlotModule = keyof typeof SLOTS',
    '',
  ].join('\n')
}

/**
 * The class or prop fix a primitive's own doc gives for a denied height or display, by part: named
 * before "eject" so the message never skips the doc's answer (docs/card.md, docs/skeleton.md,
 * docs/scroll-area.md).
 */
const CLASS_FIX: Readonly<Record<string, string>> = {
  card: 'pass fill={false} to keep its content height',
  skeleton: 'match the text style it stands in for (text-sm, text-lg) on it or its parent',
  'scroll-area': 'bound it with max-h-*',
  ring: 'size the bare arc (label={false}) with size-*',
}

/** The deny message: one fixed phrasing, `size` first when the table has a `size` axis. */
function contractMessage(module: string, table: Table): string {
  const name = pascal(table.part)
  const size = table.axes.find((a) => a.name === 'size')
  const fix = CLASS_FIX[table.part]
  const lead = `${name} owns its height and display:`
  if (size === undefined) {
    return fix === undefined
      ? `${lead} eject it (basalt-ui eject ${module}) to change them.`
      : `${lead} ${fix}, or eject it (basalt-ui eject ${module}).`
  }
  const shape = table.axes.find((a) => a.name === 'shape')
  const sizes =
    shape === undefined
      ? `use size (${size.values.join(', ')})`
      : `use size (${size.values.join(', ')}) and shape (${shape.values.join(', ')})`
  return fix === undefined
    ? `${lead} ${sizes}, or eject it (basalt-ui eject ${module}).`
    : `${lead} ${sizes}, ${fix}, or eject it (basalt-ui eject ${module}).`
}

function renderContracts(modules: readonly UiModule[]): string {
  const json = JSON.stringify
  const contracts = modules.flatMap((m) =>
    m.tables.map((t) =>
      [
        '    {',
        `      "module": ${json(m.name)},`,
        `      "part": ${json(t.part)},`,
        `      "pattern": ${json(`^${pascal(t.part)}$`)},`,
        array(['layout', ...(ALLOW_EXTRA[t.part] ?? [])], json, '      "allow": ', ','),
        array(
          SIZED_BY_CALLER.has(t.part) ? DENY.filter((d) => d !== 'size-*') : DENY,
          json,
          '      "deny": ',
          ',',
        ),
        `      "message": ${json(contractMessage(m.name, t))}`,
        '    }',
      ].join('\n'),
    ),
  )
  if (contracts.length === 0) return '{ "contracts": [] }\n'
  return `{\n  "contracts": [\n${contracts.join(',\n')}\n  ]\n}\n`
}

const code = (s: string): string => `\`${s}\``

/** One part under a doc's `## Slots`: its `data-slot`, and basalt's own mark on a UI SDK part. */
const slotLine = (m: UiModule, part: Part): string =>
  m.uiSdk ? `- ${code(part.slot)}, ${code(`data-name="${part.name}"`)}` : `- ${code(part.slot)}`

function renderDoc(
  m: UiModule,
  components: readonly Component[],
  subpath: string,
  peers: readonly string[],
): string {
  const head = formatExportDoc({
    name: pascal(m.name),
    subpath,
    peers,
    slots: slotsOf(m),
    jsdoc: m.jsdoc,
  }).markdown
  // The primary export's summary is the module intro the head already prints.
  const summaryOf = (c: Component): string =>
    c.summary === '' || c.summary === m.jsdoc?.summary ? '' : `${c.summary}\n\n`
  const props =
    components.length === 0
      ? []
      : [
          `\n## Props\n`,
          ...components.map(
            (c) => `\n### ${code(c.name)}\n\n${summaryOf(c)}\`\`\`ts\n${c.signature}\n\`\`\`\n`,
          ),
        ]
  const tables = m.tables.map((t) => {
    // An axis the part's component does not take as a prop is the component's own to resolve
    // (`DeltaBadge`'s `tone` follows `value` and `polarity`); printing it bare reads as a prop.
    const owner = components.find((c) => kebab(c.name) === t.part)
    const axes =
      t.axes.length === 0
        ? ['No variant axes.']
        : t.axes.map((a) => {
            const line = `- ${code(a.name)}: ${a.values.map(code).join(', ')} (default ${a.default === undefined ? 'none' : code(a.default)})`
            return owner === undefined || owner.props.has(a.name)
              ? line
              : `${line}; not a prop of ${code(owner.name)}, which resolves it itself`
          })
    return `\n## ${code(t.exportName)}\n\nPart ${code(t.part)}.\n\n${axes.join('\n')}\n`
  })
  const slots = `\n## Slots\n\n${m.parts.map((p) => slotLine(m, p)).join('\n')}\n`
  return [head, ...props, ...tables, slots].join('')
}

/**
 * Modules whose components each get their own doc, besides the module's. Opt-in: `entity` and
 * `resizable` have documented components too, and their docs stay under the module's name.
 */
const COMPONENT_DOCS: ReadonlySet<string> = new Set(['document-list'])

/** One component of a module that has none named after it: its own head, its props and its slot. */
function renderComponentDoc(
  m: UiModule,
  c: Component,
  subpath: string,
  peers: readonly string[],
): string {
  const own = m.parts.filter((p) => p.name === kebab(c.name))
  const parts = own.length > 0 ? own : m.parts
  const slots = [...new Set(parts.map((p) => p.slot))]
  const head = formatExportDoc({ name: c.name, subpath, peers, slots, jsdoc: c.jsdoc }).markdown
  const props = `\n## Props\n\n\`\`\`ts\n${c.signature}\n\`\`\`\n`
  return [head, props, `\n## Slots\n\n${parts.map((p) => slotLine(m, p)).join('\n')}\n`].join('')
}

// ── The run ──────────────────────────────────────────────────────────────────────────────────────

/** Every generated file, path relative to the package root → text. Throws on an unreadable module. */
export function generate(roots: UiRoots): Map<string, string> {
  const pkgName = (
    JSON.parse(readFileSync(join(roots.pkgRoot, 'package.json'), 'utf8')) as { name: string }
  ).name
  const files = moduleFiles(roots.pkgRoot)
  const modules = files.map((f) => readModule(roots.pkgRoot, f))
  const components = readComponents(roots.pkgRoot, files)
  const out = new Map<string, string>([
    [SLOTS_FILE, renderSlots(modules)],
    [CONTRACTS_FILE, renderContracts(modules)],
  ])
  for (const [i, m] of modules.entries()) {
    const own = components.get(files[i]!) ?? []
    const subpath = `${pkgName}/ui/${m.name}`
    out.set(`docs/${m.name}.md`, renderDoc(m, own, subpath, roots.peers(m.name)))
    // A listed module (`COMPONENT_DOCS`) with no component named after it has one doc per component
    // that carries its own routing tags, so `basalt-ui docs <Component>` finds it.
    if (COMPONENT_DOCS.has(m.name) && !own.some((c) => c.name === pascal(m.name))) {
      for (const c of own) {
        if (c.jsdoc === null || c.jsdoc.useWhen === '' || c.jsdoc.neverWhen === '') continue
        out.set(`docs/${kebab(c.name)}.md`, renderComponentDoc(m, c, subpath, roots.peers(m.name)))
      }
    }
  }
  return out
}

/** The JSDoc gap of every module's primary export: the docs would print an empty `use when`. */
function jsdocGaps(roots: UiRoots): string[] {
  return moduleFiles(roots.pkgRoot).flatMap((file) => {
    const m = readModule(roots.pkgRoot, file)
    return checkExport({
      name: pascal(m.name),
      subpath: '',
      peers: [],
      slots: slotsOf(m),
      jsdoc: m.jsdoc,
    }).map((p) => `src/ui/${file}: ${p.message}`)
  })
}

/** The subpath in a generated doc's frontmatter, or undefined for a hand-written file. */
const generatedSubpath = (text: string): string | undefined =>
  /^---\nname: .*\n(?:.*\n)*?subpath: (\S+)\n/.exec(text)?.[1]?.replace(/^"|"$/g, '')

/** Generated `ui/*` docs on disk that no module produces any more. */
function orphans(roots: UiRoots, files: ReadonlyMap<string, string>): string[] {
  const dir = join(roots.pkgRoot, 'docs')
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md') && !files.has(`docs/${f}`))
    .filter((f) => generatedSubpath(readFileSync(join(dir, f), 'utf8'))?.includes('/ui/') === true)
    .map((f) => `docs/${f}`)
    .toSorted()
}

/** A doc path that a hand-written file already holds: never overwritten. */
function clashes(roots: UiRoots, files: ReadonlyMap<string, string>): string[] {
  return [...files.keys()].filter((rel) => {
    const path = join(roots.pkgRoot, rel)
    return (
      rel.startsWith('docs/') &&
      existsSync(path) &&
      generatedSubpath(readFileSync(path, 'utf8')) === undefined
    )
  })
}

/** Everything `--check` fails on; empty when the tree is clean. */
export function checkUi(roots: UiRoots, files = generate(roots)): string[] {
  const clash = new Set(clashes(roots, files))
  const failures = [
    ...jsdocGaps(roots),
    ...[...clash].map((rel) => `${rel} exists and is not generated; rename it`),
  ]
  for (const [rel, text] of files) {
    if (clash.has(rel)) continue
    const path = join(roots.pkgRoot, rel)
    if (!existsSync(path)) failures.push(`${rel} is missing; ${HINT}`)
    else if (readFileSync(path, 'utf8') !== text) failures.push(`${rel} is out of sync; ${HINT}`)
  }
  for (const rel of orphans(roots, files)) {
    failures.push(`${rel} is generated for a module that is gone; ${HINT}`)
  }
  return failures
}

/** Writes every changed file and removes orphans; returns the paths it touched. */
export function writeUi(roots: UiRoots, files = generate(roots)): string[] {
  const clash = new Set(clashes(roots, files))
  const written: string[] = []
  for (const [rel, text] of files) {
    const path = join(roots.pkgRoot, rel)
    if (clash.has(rel) || (existsSync(path) && readFileSync(path, 'utf8') === text)) continue
    writeFileSync(path, text, 'utf8')
    written.push(rel)
  }
  for (const rel of orphans(roots, files)) {
    unlinkSync(join(roots.pkgRoot, rel))
    written.push(rel)
  }
  return written
}

// ── CLI ──────────────────────────────────────────────────────────────────────────────────────────

function run(args: readonly string[]): number {
  const rootAt = args.indexOf('--root')
  const roots = rootAt === -1 ? REAL_ROOTS : fixtureRoots(args[rootAt + 1]!)
  if (args.includes('--check')) {
    const failures = checkUi(roots)
    for (const f of failures) console.error(`✖ gen-ui --check: ${f}`)
    if (failures.length > 0) return 1
    console.log('gen-ui: 0 drift')
    return 0
  }
  const files = generate(roots)
  const written = writeUi(roots, files)
  const failures = checkUi(roots, files)
  for (const f of failures) console.error(`✖ gen-ui: ${f}`)
  if (failures.length > 0) return 1
  console.log(`gen-ui: wrote ${written.length} files`)
  return 0
}

if (import.meta.path === Bun.main) {
  try {
    process.exit(run(process.argv.slice(2)))
  } catch (error) {
    console.error(`✖ gen-ui: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
