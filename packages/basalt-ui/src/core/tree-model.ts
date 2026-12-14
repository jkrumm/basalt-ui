/**
 * The pure half of `Tree` (`ui/tree`): the index of the app's nodes and the view the engine walks
 * (hidden nodes out, a filter that keeps the parents of a match, siblings sorted). No React, no
 * engine: `ui/tree` feeds `kids` to the engine's data loader and nothing else reads the index.
 */

/** The engine's root id: never an app id, since an id holds no NUL. */
export const TREE_ROOT = '\u0000root'

/** The id of the loading row under a folder whose children are still on their way. */
export const loadingId = (id: string): string => `${id}\u0000loading`
export const isLoadingId = (id: string): boolean => id.endsWith('\u0000loading')

/** What `itemChildren` answers: the children, `'load'` for children `loadChildren` fetches, or `undefined` for a leaf. */
export type TreeChildren<T> = readonly T[] | 'load' | undefined

export type TreeIndex<T> = {
  readonly byId: ReadonlyMap<string, T>
  /** Child ids per folder, roots under `TREE_ROOT`, in the order the app gave. */
  readonly kids: ReadonlyMap<string, readonly string[]>
  readonly parent: ReadonlyMap<string, string>
  /** Folders whose children load and have not arrived. */
  readonly lazy: ReadonlySet<string>
}

/** Every node reachable from `roots`, loaded children included. */
export function indexTree<T extends { id: string }>(
  roots: readonly T[],
  childrenOf: (item: T) => TreeChildren<T>,
  loaded: ReadonlyMap<string, readonly T[]>,
): TreeIndex<T> {
  const byId = new Map<string, T>()
  const kids = new Map<string, readonly string[]>()
  const parent = new Map<string, string>()
  const lazy = new Set<string>()
  const walk = (parentId: string, items: readonly T[]): void => {
    kids.set(
      parentId,
      items.map((item) => item.id),
    )
    for (const item of items) {
      if (byId.has(item.id)) continue
      byId.set(item.id, item)
      parent.set(item.id, parentId)
      const own = childrenOf(item)
      if (own === undefined) continue
      if (own !== 'load') {
        walk(item.id, own)
        continue
      }
      const got = loaded.get(item.id)
      if (got === undefined) lazy.add(item.id)
      else walk(item.id, got)
    }
  }
  walk(TREE_ROOT, roots)
  return { byId, kids, parent, lazy }
}

/** The ids from the root down to `id`, `id` last; empty for an unknown id. */
export function pathOf<T>(index: TreeIndex<T>, id: string): string[] {
  const out: string[] = []
  for (
    let at: string | undefined = id;
    at !== undefined && at !== TREE_ROOT;
    at = index.parent.get(at)
  ) {
    if (!index.byId.has(at)) return []
    out.push(at)
  }
  return out.toReversed()
}

/** Every id below `id` that the index holds, in depth-first order. */
export function descendantsOf<T>(index: TreeIndex<T>, id: string): string[] {
  const out: string[] = []
  const stack = [...(index.kids.get(id) ?? [])].toReversed()
  while (stack.length > 0) {
    const next = stack.pop()
    if (next === undefined) break
    out.push(next)
    stack.push(...[...(index.kids.get(next) ?? [])].toReversed())
  }
  return out
}

export type ViewOptions<T> = {
  label: (item: T) => string
  /** Hidden ids: each takes its subtree with it. */
  hidden: ReadonlySet<string>
  showHidden: boolean
  /** The filter text; blank shows everything. */
  query: string
  /** Sibling order; `undefined` keeps the app's order. Folders always come first under a compare. */
  compare?: ((a: T, b: T) => number) | undefined
  /** Folders whose children are loading: they show one loading row. */
  loading: ReadonlySet<string>
}

export type TreeView = {
  /** The children the engine shows under `id`. */
  kids(id: string): readonly string[]
  /** Ids that match the filter; `null` with no filter. */
  readonly matches: ReadonlySet<string> | null
  /** Folders a filter opens so every match shows. */
  readonly opened: readonly string[]
}

const normal = (text: string): string => text.normalize('NFKD').toLocaleLowerCase()

/** A name as typeahead reads it: case and Latin accents folded, so `a` reaches `Ärzte`. */
export const foldAccents = (text: string): string => normal(text).replace(/[\u0300-\u036f]/g, '')

/** The view of `index` the engine walks. */
export function viewOf<T>(index: TreeIndex<T>, o: ViewOptions<T>): TreeView {
  const isFolder = (id: string): boolean => index.kids.has(id) || index.lazy.has(id)
  const shown = (id: string): boolean => o.showHidden || !o.hidden.has(id)
  const needle = normal(o.query.trim())
  let keep: Set<string> | null = null
  let matches: Set<string> | null = null
  const opened: string[] = []
  if (needle !== '') {
    const kept = new Set<string>()
    const hits = new Set<string>()
    keep = kept
    matches = hits
    const visit = (id: string): boolean => {
      if (!shown(id)) return false
      const item = index.byId.get(id)
      const self = item !== undefined && normal(o.label(item)).includes(needle)
      let below = false
      for (const kid of index.kids.get(id) ?? []) below = visit(kid) || below
      if (self) hits.add(id)
      if (below) opened.push(id)
      if (self || below) kept.add(id)
      return self || below
    }
    for (const root of index.kids.get(TREE_ROOT) ?? []) visit(root)
  }
  const compare = o.compare
  const order = (ids: readonly string[]): readonly string[] => {
    if (compare === undefined) return ids
    return ids.toSorted((a, b) => {
      const fa = isFolder(a)
      if (fa !== isFolder(b)) return fa ? -1 : 1
      const ia = index.byId.get(a)
      const ib = index.byId.get(b)
      return ia === undefined || ib === undefined ? 0 : compare(ia, ib)
    })
  }
  const cache = new Map<string, readonly string[]>()
  return {
    matches,
    opened,
    kids(id) {
      const hit = cache.get(id)
      if (hit !== undefined) return hit
      const own = o.loading.has(id) ? [loadingId(id)] : (index.kids.get(id) ?? [])
      const next = order(
        own.filter((kid) => isLoadingId(kid) || (shown(kid) && (keep === null || keep.has(kid)))),
      )
      cache.set(id, next)
      return next
    },
  }
}

/** Natural order of labels: `file-2` before `file-10`, case folded. */
export function byLabel<T>(label: (item: T) => string): (a: T, b: T) => number {
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
  return (a, b) => collator.compare(label(a), label(b))
}
