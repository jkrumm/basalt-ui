/**
 * `basalt/query-home`: an app's queries live in one place, `src/queries/`, as named
 * `queryOptions` or `liveQuery` definitions a component imports, so what the app fetches, under which
 * key and in which freshness class reads in one directory. A type already holds the class
 * (`liveQuery` without one does not compile); the place is what no type can hold. Two forms, both
 * off under `src/queries/` and in test files:
 *
 * - `inline-query`: a TanStack Query hook (`useQuery`, `useSuspenseQuery`, the infinite and
 *   prefetch twins, `useQueries`, `useSuspenseQueries`) given an object literal that writes a
 *   `queryKey`, in place or, for the single-query hooks, through a same-file name bound to one. A spread of a definition with
 *   call-site options (`useQuery({ ...runsQuery, select })`) writes no key and passes.
 * - `query-definition`: a call of `queryOptions` or `infiniteQueryOptions` from TanStack Query, or of
 *   `liveQuery` from `basalt-ui/data`, aliased or through a namespace import. Read by import source,
 *   so another library's `liveQuery` and a generated client's `api.runs.queryOptions()` pass.
 *
 * Syntactic and one file deep. Known limits: a `useQueries` list or options object held in a name
 * (`useQueries({ queries })`) is not followed, nor is a list chained past its `map`
 * (`ids.map(…).filter(Boolean)`) or built by `Array.from`; a definition re-exported through the app's own module
 * and called under that import is not read; a `queryClient.query({ queryKey, … })` literal in a
 * loader or a handler is not read; a key built by a same-file function is not followed.
 */
import type { FormContext, Node, Visitor } from '../../factory'
import { isTestFile } from '../../factory'
import type { AstForm } from '../../rule-table'
import { defineRules } from '../../rule-table'

type HostContext = FormContext['context'] & {
  readonly filename?: string
  readonly physicalFilename?: string
}

const isNode = (value: unknown): value is Node =>
  typeof value === 'object' && value !== null && typeof (value as Node).type === 'string'
const child = (node: Node | undefined, key: string): Node | undefined => {
  const value = node?.[key]
  return isNode(value) ? value : undefined
}
const children = (node: Node, key: string): Node[] => {
  const value = node[key]
  return Array.isArray(value) ? value.filter(isNode) : []
}
const text = (node: Node | undefined): string | undefined =>
  node?.type === 'Literal' && typeof node['value'] === 'string' ? node['value'] : undefined
const nameOf = (node: Node | undefined): string | undefined =>
  node?.type === 'Identifier' ? (node['name'] as string) : undefined

const QUERY_DIRECTORY = /(?:^|\/)src\/queries\//

/** The query directory and test files, where a definition belongs or is only exercised. */
const isExempt = (context: FormContext['context']): boolean => {
  const host = context as HostContext
  const file = (host.physicalFilename ?? host.filename ?? '').replaceAll('\\', '/')
  return QUERY_DIRECTORY.test(file) || isTestFile(context)
}

const WRAPPERS: ReadonlySet<string> = new Set([
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
  'ParenthesizedExpression',
])
const unwrapped = (node: Node | undefined): Node | undefined => {
  let at = node
  while (at && WRAPPERS.has(at.type)) at = child(at, 'expression')
  return at
}

const keyName = (property: Node): string | undefined => {
  if (property.type !== 'Property' || property['computed'] === true) return undefined
  const key = child(property, 'key')
  return nameOf(key) ?? text(key)
}

const writesQueryKey = (node: Node | undefined): boolean =>
  node?.type === 'ObjectExpression' &&
  children(node, 'properties').some((property) => keyName(property) === 'queryKey')

/** What a function returns: its expression body, or every `return` of its block. */
const returnsOf = (fn: Node | undefined): Node[] => {
  if (fn?.type !== 'ArrowFunctionExpression' && fn?.type !== 'FunctionExpression') return []
  const body = child(fn, 'body')
  if (body?.type !== 'BlockStatement') return body ? [body] : []
  return children(body, 'body').flatMap((statement) => {
    const value = statement.type === 'ReturnStatement' ? child(statement, 'argument') : undefined
    return value ? [value] : []
  })
}

const MAPPERS: ReadonlySet<string> = new Set(['map', 'flatMap'])

/**
 * The object literals a `useQueries` list holds in query-options position that write a `queryKey`:
 * array elements and spreads, what a `map` callback returns and both arms of a condition. A
 * property value or another call's argument (`client.isFetching({ queryKey })`) is no query.
 */
function keyedEntries(node: Node | undefined): Node[] {
  const at = unwrapped(node)
  if (!at) return []
  if (writesQueryKey(at)) return [at]
  if (at.type === 'ArrayExpression') return children(at, 'elements').flatMap(keyedEntries)
  if (at.type === 'SpreadElement') return keyedEntries(child(at, 'argument'))
  if (at.type === 'ConditionalExpression') {
    return [child(at, 'consequent'), child(at, 'alternate')].flatMap(keyedEntries)
  }
  if (at.type === 'LogicalExpression') {
    return [child(at, 'left'), child(at, 'right')].flatMap(keyedEntries)
  }
  const callee = at.type === 'CallExpression' ? child(at, 'callee') : undefined
  if (callee?.type !== 'MemberExpression') return []
  if (!MAPPERS.has(nameOf(child(callee, 'property')) ?? '')) return []
  return returnsOf(children(at, 'arguments')[0]).flatMap(keyedEntries)
}

const SINGLE_HOOKS: ReadonlySet<string> = new Set([
  'useQuery',
  'useSuspenseQuery',
  'useInfiniteQuery',
  'useSuspenseInfiniteQuery',
  'usePrefetchQuery',
  'usePrefetchInfiniteQuery',
])
const LIST_HOOKS: ReadonlySet<string> = new Set(['useQueries', 'useSuspenseQueries'])

const FIX =
  'Define the query in src/queries/ as a named queryOptions() or liveQuery() definition and import it here'
const NEXT =
  'Make what varies an argument of the definition; call-site options spread it: useQuery({ ...runsQuery(id), select })'

export const inlineQuery: AstForm = {
  id: 'inline-query',
  detect: ({ context, report }): Visitor => {
    if (isExempt(context)) return {}
    // `const options = { queryKey, queryFn }`, then `useQuery(options)`: matched by spelling.
    const keyed = new Set<string>()
    const passed: { node: Node; hook: string; name: string }[] = []
    return {
      VariableDeclarator(node) {
        const name = nameOf(child(node, 'id'))
        if (name !== undefined && writesQueryKey(unwrapped(child(node, 'init')))) keyed.add(name)
      },
      CallExpression(node) {
        const hook = nameOf(child(node, 'callee'))
        if (hook === undefined) return
        const options = unwrapped(children(node, 'arguments')[0])
        if (!options) return
        if (SINGLE_HOOKS.has(hook)) {
          if (writesQueryKey(options)) report(options, `${hook}({ queryKey })`)
          const name = nameOf(options)
          if (name !== undefined) passed.push({ node: options, hook, name })
          return
        }
        if (!LIST_HOOKS.has(hook) || options.type !== 'ObjectExpression') return
        const queries = children(options, 'properties').find((p) => keyName(p) === 'queries')
        for (const found of keyedEntries(child(queries, 'value'))) {
          report(found, `${hook}({ queries: [{ queryKey }] })`)
        }
      },
      'Program:exit'() {
        for (const { node, hook, name } of passed) {
          if (keyed.has(name)) report(node, `${hook}(${name})`)
        }
      },
    }
  },
  fix: FIX,
  next: NEXT,
  fixture: 'query-home/inline-query.tsx',
}

const TANSTACK_QUERY = /^@tanstack\/(?:react-query|query-core)$/
const TANSTACK_DEFINERS: ReadonlySet<string> = new Set(['queryOptions', 'infiniteQueryOptions'])
const BASALT_DEFINERS: ReadonlySet<string> = new Set(['liveQuery'])

const definersOf = (source: string): ReadonlySet<string> | undefined => {
  if (source === 'basalt-ui/data') return BASALT_DEFINERS
  return TANSTACK_QUERY.test(source) ? TANSTACK_DEFINERS : undefined
}

export const queryDefinition: AstForm = {
  id: 'query-definition',
  detect: ({ context, report }): Visitor => {
    if (isExempt(context)) return {}
    /** Local name to the imported definer, and namespace name to the definers it carries. */
    const locals = new Map<string, string>()
    const namespaces = new Map<string, ReadonlySet<string>>()
    const definerOf = (callee: Node | undefined): string | undefined => {
      const local = nameOf(callee)
      if (local !== undefined) return locals.get(local)
      if (callee?.type !== 'MemberExpression' || callee['computed'] === true) return undefined
      const definers = namespaces.get(nameOf(child(callee, 'object')) ?? '')
      const member = nameOf(child(callee, 'property'))
      return member !== undefined && definers?.has(member) ? member : undefined
    }
    return {
      ImportDeclaration(node) {
        const definers = definersOf(text(child(node, 'source')) ?? '')
        if (!definers) return
        for (const specifier of children(node, 'specifiers')) {
          const local = nameOf(child(specifier, 'local'))
          if (local === undefined) continue
          if (specifier.type === 'ImportNamespaceSpecifier') namespaces.set(local, definers)
          if (specifier.type !== 'ImportSpecifier') continue
          const imported = child(specifier, 'imported')
          const name = nameOf(imported) ?? text(imported)
          if (name !== undefined && definers.has(name)) locals.set(local, name)
        }
      },
      CallExpression(node) {
        const definer = definerOf(child(node, 'callee'))
        if (definer !== undefined) report(node, `${definer}()`)
      },
    }
  },
  fix: FIX,
  next: NEXT,
  fixture: 'query-home/query-definition.tsx',
}

export const queryHomeRules = defineRules({
  'query-home': {
    family: 'structure',
    profiles: ['parts', 'app'],
    defect:
      'the pre-release review of 2026-11-29 found no place, name or check for an app query list; keys and fetches sat inline in component files, the playground and its shot-state recipe included',
    forms: [inlineQuery, queryDefinition],
  },
})
