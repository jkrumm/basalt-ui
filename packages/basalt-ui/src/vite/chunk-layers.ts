/**
 * Which first-load chunk a module may sit in: a layer imports its own and lower ones only, so the
 * chunks never import each other in a circle. That lets the groups take just what they match, without
 * their dependencies: the bundler follows every static import there, also one tree-shaking drops from
 * the first load, so a lazy part's modules ended up in it. Only what an entry reaches through static
 * imports counts: a lazy chart page must not move a shared module into a chart chunk of the first load.
 */

/** What the walk needs from the bundler's plugin context. */
type ModuleGraph = {
  getModuleIds: () => Iterable<string>
  getModuleInfo: (id: string) => { isEntry: boolean; importedIds: readonly string[] } | null
}

/** Adds to `found` what its modules import statically, past those `skip` names. */
function reachStatic(graph: ModuleGraph, found: Set<string>, skip: (id: string) => boolean): void {
  // A Set visits what is added while it is walked, so this reaches every dependency.
  for (const id of found) {
    for (const dep of graph.getModuleInfo(id)?.importedIds ?? []) {
      if (!skip(dep)) found.add(dep)
    }
  }
}

/**
 * The layer of each module below the catch-all one: that of the lowest pattern which matches it or
 * reaches it. `patterns` are the layers, lowest first.
 */
export function chunkLayers(
  graph: ModuleGraph,
  patterns: readonly RegExp[],
): ReadonlyMap<string, number> {
  const layers = new Map<string, number>()
  const eager = new Set([...graph.getModuleIds()].filter((id) => graph.getModuleInfo(id)?.isEntry))
  reachStatic(graph, eager, () => false)
  for (const [layer, pattern] of patterns.entries()) {
    const found = new Set([...eager].filter((id) => pattern.test(id) && !layers.has(id)))
    reachStatic(graph, found, (id) => layers.has(id))
    for (const id of found) layers.set(id, layer)
  }
  return layers
}
