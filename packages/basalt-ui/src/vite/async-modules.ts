/**
 * The modules that evaluate asynchronously: one with a top-level await, and every module that
 * imports one statically. A chunk that holds such a module finishes only after its await, so it must
 * hold nothing a lazy chunk imports: an entry that awaits a lazy load would wait for a chunk that
 * waits for the entry, and the page stays blank with no error.
 */

/** What the walk needs from the bundler's plugin context. */
type ModuleGraph = {
  getModuleIds: () => Iterable<string>
  getModuleInfo: (id: string) => { code: string | null; importers: readonly string[] } | null
  parse: (code: string, options?: { sourceType: 'commonjs' }) => unknown
}

type Node = { type?: unknown; kind?: unknown; await?: unknown }

const FUNCTIONS = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'])

function awaitsAtTopLevel(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false
  if (Array.isArray(value)) return value.some(awaitsAtTopLevel)
  const node = value as Node
  if (typeof node.type === 'string') {
    if (FUNCTIONS.has(node.type)) return false
    if (node.type === 'AwaitExpression') return true
    if (node.type === 'ForOfStatement' && node.await === true) return true
    if (node.type === 'VariableDeclaration' && node.kind === 'await using') return true
  }
  return Object.values(node).some(awaitsAtTopLevel)
}

function hasTopLevelAwait(graph: ModuleGraph, code: string): boolean {
  if (!/\bawait\b/.test(code)) return false
  try {
    return awaitsAtTopLevel(graph.parse(code))
  } catch {
    // A CommonJS module the ES parser rejects (a `return` outside a function). That grammar has no
    // top-level await, so passing it means there is none; anything else still fails the build.
    graph.parse(code, { sourceType: 'commonjs' })
    return false
  }
}

export function asyncModules(graph: ModuleGraph): Set<string> {
  const found = new Set<string>()
  for (const id of graph.getModuleIds()) {
    const code = graph.getModuleInfo(id)?.code
    if (code && hasTopLevelAwait(graph, code)) found.add(id)
  }
  // A Set visits what is added while it is walked, so this reaches every importer.
  for (const id of found) {
    for (const importer of graph.getModuleInfo(id)?.importers ?? []) found.add(importer)
  }
  return found
}
