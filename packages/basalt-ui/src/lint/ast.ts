/** The small readers the lint rules share over an ESTree node, as oxlint and ESLint hand it over. */
import type { Node } from './factory'

export const isNode = (value: unknown): value is Node =>
  typeof value === 'object' && value !== null && typeof (value as Node).type === 'string'

export const child = (node: Node | undefined, key: string): Node | undefined => {
  const value = node?.[key]
  return isNode(value) ? value : undefined
}

export const children = (node: Node, key: string): Node[] => {
  const value = node[key]
  return Array.isArray(value) ? value.filter(isNode) : []
}

export const stringOf = (node: Node | undefined): string | undefined =>
  node?.type === 'Literal' && typeof node['value'] === 'string' ? node['value'] : undefined

export const nameOf = (node: Node | undefined): string | undefined =>
  node?.type === 'Identifier' || node?.type === 'JSXIdentifier'
    ? (node['name'] as string)
    : undefined

/** Depth-first walk of a subtree, skipping the `parent` back-reference. */
export function someDescendant(root: Node, test: (node: Node) => boolean): boolean {
  const stack: Node[] = [root]
  while (stack.length > 0) {
    const node = stack.pop() as Node
    if (test(node)) return true
    for (const [key, value] of Object.entries(node)) {
      if (key === 'parent' || key === 'loc' || key === 'range') continue
      if (Array.isArray(value)) stack.push(...value.filter(isNode))
      else if (isNode(value)) stack.push(value)
    }
  }
  return false
}

/** Type and grouping wrappers an expression is read through. */
export const WRAPPERS: ReadonlySet<string> = new Set([
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
  'TSInstantiationExpression',
  'ParenthesizedExpression',
])

export const unwrapped = (node: Node | undefined): Node | undefined => {
  let at = node
  while (at && WRAPPERS.has(at.type)) at = child(at, 'expression')
  return at
}

/** The text parts of a template literal; none for any other node. */
export function templateQuasis(node: Node): string[] {
  if (node.type !== 'TemplateLiteral') return []
  return children(node, 'quasis').map((quasi) => {
    const value = quasi['value'] as { cooked?: string | null; raw: string }
    return value.cooked ?? value.raw
  })
}

/** Two references to one node: oxlint hands out a fresh wrapper per read, so the span decides. */
export function sameNode(a: Node | undefined, b: Node): boolean {
  if (a === undefined) return false
  if (a === b) return true
  const [one, two] = [a['range'], b['range']] as ([number, number] | undefined)[]
  if (one && two) return a.type === b.type && one[0] === two[0] && one[1] === two[1]
  return false
}

/** `basalt-ui` itself or one of its subpaths. */
export const isBasaltSource = (source: string | undefined): boolean =>
  source === 'basalt-ui' || source?.startsWith('basalt-ui/') === true

/** The named imports an `ImportDeclaration` takes from basalt-ui: the exported name and its local one. */
export function basaltImports(node: Node): { name: string; local: string }[] {
  if (!isBasaltSource(stringOf(child(node, 'source')))) return []
  return children(node, 'specifiers').flatMap((spec) => {
    if (spec.type !== 'ImportSpecifier') return []
    const imported = child(spec, 'imported')
    const name = nameOf(imported) ?? stringOf(imported)
    const local = nameOf(child(spec, 'local'))
    return name !== undefined && local !== undefined ? [{ name, local }] : []
  })
}
