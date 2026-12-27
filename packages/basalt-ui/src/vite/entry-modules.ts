/**
 * The entry modules and, for an HTML entry, the scripts it names. No group may take them: the
 * catch-all first-load group would otherwise hold the whole entry, and the build manifest then has no
 * entry chunk for a host to read.
 */

/** What the walk needs from the bundler's plugin context. */
type ModuleGraph = {
  getModuleIds: () => Iterable<string>
  getModuleInfo: (id: string) => { isEntry: boolean; importedIds: readonly string[] } | null
}

export function entryModules(graph: ModuleGraph): Set<string> {
  const found = new Set<string>()
  for (const id of graph.getModuleIds()) {
    const info = graph.getModuleInfo(id)
    if (!info?.isEntry) continue
    found.add(id)
    if (id.endsWith('.html')) for (const script of info.importedIds) found.add(script)
  }
  return found
}
