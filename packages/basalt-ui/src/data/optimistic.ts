/**
 * `optimistic`: the handlers an optimistic `useMutation` needs, as one spread. Mutations sharing a
 * `scope` run serially, every handler reads the client from the mutation context (nothing is
 * closed over), and the final settle is the only one that invalidates, so two overlapping writes
 * cannot refetch one another's optimistic state away.
 */
import { hashKey } from '@tanstack/react-query'
import type {
  MutationFunctionContext,
  MutationKey,
  QueryClient,
  QueryKey,
} from '@tanstack/react-query'

type OptimisticTarget<V, T> = {
  /** The cache entry to update, matched exactly. */
  queryKey: QueryKey
  /** The next cached value from the current one and the mutation variables. */
  apply(prev: T, variables: V): T
}

type OptimisticOptions<V, T> = {
  /** Identifies this resource's mutations: `isMutating` counts only mutations carrying it. */
  key: MutationKey
  /** Serial-execution group. Defaults to the hashed `key`. */
  scope?: string
  /** The cache entries written ahead of the server. An entry with no cached data is skipped. */
  targets: readonly OptimisticTarget<V, T>[]
}

type Snapshot = { queryKey: QueryKey; previous: unknown; written: unknown }

/** Every `onMutate` result of these handlers: how a pending mutation says which entries it wrote. */
const written = new WeakSet<object>()

/** Targets of mutations that settled while another with their key was pending: the last settle's to refetch. */
const owed = new WeakMap<QueryClient, Map<string, Map<string, QueryKey>>>()

/** The hashed keys a pending mutation has written ahead of the server. A refetch now would undo them. */
export function optimisticPendingKeys(client: QueryClient): ReadonlySet<string> {
  const keys = new Set<string>()
  for (const { state } of client.getMutationCache().findAll({ status: 'pending' })) {
    const context = state.context
    if (typeof context !== 'object' || context === null || !written.has(context)) continue
    for (const { queryKey } of context as readonly Snapshot[]) keys.add(hashKey(queryKey))
  }
  return keys
}

type OptimisticHandlers<V> = {
  mutationKey: MutationKey
  scope: { id: string }
  onMutate: (variables: V, context: MutationFunctionContext) => Promise<readonly Snapshot[]>
  onError: (
    error: unknown,
    variables: V,
    snapshots: readonly Snapshot[] | undefined,
    context: MutationFunctionContext,
  ) => void
  onSettled: (
    data: unknown,
    error: unknown,
    variables: V,
    snapshots: readonly Snapshot[] | undefined,
    context: MutationFunctionContext,
  ) => Promise<void>
}

/**
 * Optimistic cache writes for one mutation: cancel, snapshot, write; restore on error; invalidate
 * the targets when the last mutation with this key settles.
 *
 * `T` types the cached value of the targets, so `apply` reads `prev` without a cast. It defaults to
 * `unknown`, which is what a mix of cache shapes needs; name it when the targets share one
 * (`optimistic<string, Run>`), because naming `V` alone leaves `T` at its default.
 *
 * Spread it into `useMutation` so the returned `mutationKey` and `scope` come with the handlers:
 * without the key, `isMutating()` counts every pending mutation in the app and the invalidate never
 * runs. A restore is skipped when a later optimistic write has since replaced the value, and the
 * final settle's invalidate corrects it.
 *
 * @useWhen a mutation should show its result in the cache before the server answers
 * @neverWhen the server response is the first honest state (use a plain mutation and invalidate)
 * @instead createSyncedState, bindInvalidation
 *
 * @example
 * ```ts
 * const rename = useMutation({
 *   mutationFn: (title: string) => unwrap(api.runs({ id }).patch({ title })),
 *   ...optimistic<string, Run>({
 *     key: ['run', id],
 *     targets: [{ queryKey: ['run', id], apply: (prev, title) => ({ ...prev, title }) }],
 *   }),
 * })
 * ```
 */
export function optimistic<V, T = unknown>(
  options: OptimisticOptions<V, T>,
): OptimisticHandlers<V> {
  const { key, targets } = options
  const scope = { id: options.scope ?? hashKey(key) }

  return {
    mutationKey: key,
    scope,
    async onMutate(variables, { client }) {
      const snapshots: Snapshot[] = []
      written.add(snapshots)
      for (const { queryKey, apply } of targets) {
        await client.cancelQueries({ queryKey, exact: true })
        const previous = client.getQueryData<T>(queryKey)
        if (previous === undefined) continue
        client.setQueryData(queryKey, apply(previous, variables))
        // Read back: structural sharing may store a different reference than the one passed in.
        snapshots.push({ queryKey, previous, written: client.getQueryData(queryKey) })
      }
      return snapshots
    },
    onError(_error, _variables, snapshots, { client }) {
      for (const { queryKey, previous, written } of snapshots ?? []) {
        if (client.getQueryData(queryKey) === written) client.setQueryData(queryKey, previous)
      }
    },
    async onSettled(_data, _error, _variables, snapshots, { client }) {
      // The current mutation still counts while its own onSettled runs, so 1 means the last one.
      const groups = owed.get(client) ?? new Map<string, Map<string, QueryKey>>()
      const group = groups.get(hashKey(key)) ?? new Map<string, QueryKey>()
      for (const { queryKey } of targets) group.set(hashKey(queryKey), queryKey)
      if (client.isMutating({ mutationKey: key }) !== 1) {
        owed.set(client, groups.set(hashKey(key), group))
        return
      }
      groups.delete(hashKey(key))
      // The settle refetch answers what this mutation wrote, so its hold ends here: a frame that flushes
      // meanwhile joins that refetch, and is fetched again when it ends, while this mutation still runs.
      if (snapshots) written.delete(snapshots)
      await Promise.all(
        [...group.values()].map((queryKey) => client.invalidateQueries({ queryKey, exact: true })),
      )
    },
  }
}
