/**
 * The fold: every row's raise files move into the literal they raised, and the files are deleted. The one edit of a
 * ceiling's number that is not a change of the ceiling; it runs before a release (`docs/release.md`), so the raise
 * files stay the few of one release. A literal is an object's `ceiling`, the constant that property names, or the
 * entry of a map a row per key is built from. A row whose literal is none of these keeps its files and is reported.
 */
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

import { REPO_ROOT } from './lib'
import type { AreaModule } from './lib'
import { RAISES_DIR, parseRaise, readRaiseFiles, sumBy, validRaises } from './raises'
import type { RaiseFiles } from './raises'
import { loadBase } from './ratchet'

/** A row id built as `<prefix>${name}`, its ceiling read from the entry `name` of the map constant `map`. */
type Family = { readonly prefix: string; readonly map: string }

/** The numeric literals of one area file, by the row id or the family that reads them. */
function literalsOf(source: ts.SourceFile) {
  const constants = new Map<string, ts.Expression>()
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue
    for (const { name, initializer } of statement.declarationList.declarations) {
      if (ts.isIdentifier(name) && initializer) constants.set(name.text, initializer)
    }
  }

  const property = (object: ts.ObjectLiteralExpression, key: string) =>
    object.properties.find(
      (p) =>
        p.name !== undefined &&
        (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) &&
        p.name.text === key,
    )

  /** The map a `.map()` row reads: `Object.entries(MAP).map(([name, ceiling]) => ...)`. */
  const entriesOf = (node: ts.Node): string | undefined => {
    for (let at: ts.Node | undefined = node; at; at = at.parent) {
      if (!ts.isCallExpression(at) || !ts.isPropertyAccessExpression(at.expression)) continue
      const from = at.expression.expression
      if (!ts.isCallExpression(from) || from.expression.getText(source) !== 'Object.entries')
        continue
      const [map] = from.arguments
      if (map && ts.isIdentifier(map)) return map.text
    }
    return undefined
  }

  const rows = new Map<string, ts.NumericLiteral>()
  const families: Family[] = []
  const visit = (node: ts.Node): void => {
    ts.forEachChild(node, visit)
    if (!ts.isObjectLiteralExpression(node)) return
    const id = property(node, 'id')
    const ceiling = property(node, 'ceiling')
    if (!id || !ts.isPropertyAssignment(id) || !ceiling) return
    const value = ts.isPropertyAssignment(ceiling) ? ceiling.initializer : undefined

    if (ts.isStringLiteral(id.initializer)) {
      const literal = value && ts.isIdentifier(value) ? constants.get(value.text) : value
      if (literal && ts.isNumericLiteral(literal)) rows.set(id.initializer.text, literal)
      return
    }
    const template = id.initializer
    if (!ts.isTemplateExpression(template) || template.templateSpans.length !== 1) return
    if (template.templateSpans[0]?.literal.text !== '') return
    const map =
      value && ts.isElementAccessExpression(value) && ts.isIdentifier(value.expression)
        ? value.expression.text
        : ts.isShorthandPropertyAssignment(ceiling)
          ? entriesOf(node)
          : undefined
    if (map !== undefined) families.push({ prefix: template.head.text, map })
  }
  visit(source)

  return (id: string): ts.NumericLiteral | undefined => {
    const own = rows.get(id)
    if (own) return own
    for (const { prefix, map } of families) {
      const object = constants.get(map)
      if (!id.startsWith(prefix) || !object || !ts.isObjectLiteralExpression(object)) continue
      const entry = property(object, id.slice(prefix.length))
      if (entry && ts.isPropertyAssignment(entry) && ts.isNumericLiteral(entry.initializer))
        return entry.initializer
    }
    return undefined
  }
}

export type FoldPlan = {
  /** The new source of every area file that changes, by path. */
  readonly sources: ReadonlyMap<string, string>
  /** The rows whose literal took their raises: their files can go. */
  readonly folded: ReadonlyMap<string, number>
  /** One line per raise directory that stays, with why. */
  readonly kept: readonly string[]
}

/**
 * What a fold of `raises` would write, checked before anything is: every rewritten file is evaluated, and each of
 * its rows has to hold the ceiling it had, literal plus raises. A mismatch throws.
 */
export async function planFold(files: readonly string[], raises: RaiseFiles): Promise<FoldPlan> {
  const sources = new Map<string, string>()
  const folded = new Map<string, number>()
  const kept: string[] = []
  const invalid = new Set<string>()
  for (const [id, named] of raises) {
    for (const [name, text] of named) {
      const raise = parseRaise(text)
      if (typeof raise === 'string') {
        invalid.add(id)
        kept.push(`raises/${id}/${name}: ${raise}`)
      }
    }
  }

  const found = new Set<string>()
  for (const file of files) {
    const { rows } = (await import(pathToFileURL(file).href)) as AreaModule
    const text = readFileSync(file, 'utf8')
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
    const literalOf = literalsOf(source)
    const edits = new Map<ts.NumericLiteral, { id: string; value: number }>()
    const expected = new Map(rows.map((row) => [row.id, row.ceiling]))

    for (const { id, ceiling } of rows) {
      found.add(id)
      const by = sumBy(validRaises(raises.get(id)))
      if (by === 0 || invalid.has(id)) continue
      const literal = literalOf(id)
      if (!literal) {
        kept.push(`raises/${id}: no literal found for this row in ${relative(REPO_ROOT, file)}`)
        continue
      }
      const shared = edits.get(literal)
      if (shared) throw new Error(`fold: rows ${shared.id} and ${id} share one literal`)
      edits.set(literal, { id, value: ceiling + by })
      expected.set(id, ceiling + by)
      folded.set(id, ceiling + by)
    }
    if (edits.size === 0) continue

    let next = text
    for (const [literal, { value }] of [...edits].toSorted(([a], [b]) => b.pos - a.pos)) {
      next = next.slice(0, literal.getStart(source)) + value + next.slice(literal.end)
    }
    const after = await loadBase(file, next)
    for (const row of after?.rows ?? []) {
      if (row.ceiling !== expected.get(row.id))
        throw new Error(
          `fold: ${row.id} would read ${row.ceiling}, not ${expected.get(row.id)}; nothing written`,
        )
    }
    if (after?.rows.length !== rows.length) throw new Error(`fold: ${file} would lose rows`)
    sources.set(file, next)
  }

  for (const id of raises.keys()) {
    if (!found.has(id)) kept.push(`raises/${id}: no row has this id`)
  }
  return { sources, folded, kept }
}

/** Write the plan of the raise files under `raisesDir` and delete the files it folded; 1 when any stay. */
export async function runFold({
  files,
  raisesDir = RAISES_DIR,
  log = console.log,
}: {
  files: readonly string[]
  raisesDir?: string
  log?: (line: string) => void
}): Promise<0 | 1> {
  const { sources, folded, kept } = await planFold(files, readRaiseFiles(raisesDir))
  for (const [file, text] of sources) writeFileSync(file, text)
  let deleted = 0
  for (const id of folded.keys()) {
    const group = join(raisesDir, id)
    for (const name of readdirSync(group).filter((n) => n.endsWith('.json'))) {
      rmSync(join(group, name))
      deleted++
    }
    if (readdirSync(group).length === 0) rmSync(group, { recursive: true })
  }
  log(`check-budgets: folded ${deleted} raise files into ${folded.size} ceilings`)
  for (const line of kept) log(`✖ kept ${line}`)
  return kept.length === 0 ? 0 : 1
}
