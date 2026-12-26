/**
 * `liveQuery`: one freshness class per query, declared in the factory, never at the call site.
 * It sets `staleTime`, the focus flags, `meta.basalt.live` and `refetchInterval` as a function of
 * the class. There is no central poller: the P1 spike (docs/v3/spikes/live-poller.md) measured six
 * observers on one key at one fetch per interval on Query 5.104.1 and 5.107.1, because every fetch
 * re-arms every observer's timer in the same instant. Optional peer: @tanstack/react-query.
 */
import type { DataTag, MutationKey, Query, QueryKey } from '@tanstack/react-query'
import { statusOf } from '../query-client'
import {
  isLiveClient,
  isStreamLive,
  isWriteHeld,
  liveMetaOf,
  reconnectDefault,
} from './live-query-runtime'
import type { LiveClass, LiveMeta } from './live-query-runtime'

/** Staleness of an idle query (a cadence function returned `false`): 30 s. */
const IDLE_STALE_MS = 30_000
const STANDARD_STALE_MS = 30_000
/** The least active class wins when observers of one key disagree. */
const RANK: Record<LiveClass, number> = { static: 0, standard: 1, pushed: 2, ticker: 3 }

type AnyQuery = Query<unknown, Error, unknown, QueryKey>
type Cadence<TData = unknown> =
  | number
  | ((query: Query<TData, Error, TData, QueryKey>) => number | false)

/** The data type a `queryOptions()` result tags its key with; `unknown` for an untagged options object. */
type DataOf<T> = T extends { queryKey: DataTag<QueryKey, infer D, unknown> } ? D : unknown

/**
 * The freshness class of a query. `TData` types a cadence function's `query.state.data`; `liveQuery`
 * infers it from the options' tagged key, so an untagged options object keeps `unknown`.
 */
export type Freshness<TData = unknown> =
  | 'static'
  | 'standard'
  | {
      class: 'ticker'
      /** Milliseconds after the previous result; a function returns `false` when idle. */
      every: Cadence<TData>
      /** No tick while a mutation with this key is in flight. */
      pauseWhileMutating?: MutationKey
      /** Keep polling in a hidden tab (default: pause, then pull once on becoming visible). */
      background?: true
      /** A third-party source: its failures never count toward Offline. */
      external?: true
    }
  | {
      class: 'pushed'
      /** Poll while the stream is down; a function returns `false` when this query is idle. */
      fallback: Cadence<TData>
      /** Poll while the stream is live; `false` never does. A function decides per query. */
      safety: Cadence<TData> | false
      /** Keep that poll running in a hidden tab, for a query behind the title or a badge; frames still wait for the tab to show. */
      background?: true
    }

/** The shape `liveQuery` reads and returns: any `queryOptions()` result satisfies it. */
export type QueryOptionsLike = {
  queryKey: QueryKey
  queryFn?: unknown
  meta?: Record<string, unknown> | undefined
}

const resolveCadence = (cadence: Cadence | false, query: AnyQuery): number | false =>
  typeof cadence === 'function' ? cadence(query) : cadence

const isUnauthorized = (query: AnyQuery): boolean => {
  if (query.state.status !== 'error') return false
  const status = statusOf(query.state.error)
  return status === 401 || status === 403
}

const isEnabled = (enabled: unknown, query: AnyQuery): boolean =>
  (typeof enabled === 'function' ? enabled(query) : enabled) !== false

const warned = new WeakSet<object>()

/** True when an enabled observer of the query carries a less active class than `own`. */
const outranked = (query: AnyQuery, own: LiveClass): boolean => {
  let outranking = false
  for (const observer of query.observers) {
    if (!isEnabled(observer.options.enabled, query)) continue
    const other = liveMetaOf(observer.options.meta)?.class
    if (other === undefined || RANK[other] >= RANK[own]) continue
    outranking = true
  }
  if (outranking && process.env.NODE_ENV !== 'production' && !warned.has(query)) {
    warned.add(query)
    console.warn(
      `[basalt] observers of ${query.queryHash} disagree on freshness class; the least active wins`,
    )
  }
  return outranking
}

/** A tick is skipped (no timer until the next result) for these; hidden and offline are Query's. */
const skipsTimer = (query: AnyQuery, own: LiveClass): boolean =>
  isWriteHeld(query) || isUnauthorized(query) || outranked(query, own)

/** `refetchOnWindowFocus` and `refetchOnReconnect` of a polled class: what was set, unless a write is in flight. */
const unlessWriteHeld =
  (set: unknown, fallback?: (query: AnyQuery) => unknown) =>
  (query: AnyQuery): boolean | 'always' => {
    if (isWriteHeld(query)) return false
    const chosen = set ?? fallback?.(query)
    const value = typeof chosen === 'function' ? chosen(query) : chosen
    return value === undefined ? true : (value as boolean | 'always')
  }

type Plan = {
  staleTime: unknown
  refetchInterval: unknown
  refetchOnWindowFocus: unknown
  refetchIntervalInBackground?: boolean
  live: Omit<LiveMeta, 'owned'>
}

function planOf(freshness: Freshness): Plan {
  if (freshness === 'static') {
    return {
      staleTime: Infinity,
      refetchInterval: false,
      refetchOnWindowFocus: false,
      live: { class: 'static' },
    }
  }
  if (freshness === 'standard') {
    return {
      staleTime: STANDARD_STALE_MS,
      refetchInterval: false,
      refetchOnWindowFocus: true,
      live: { class: 'standard' },
    }
  }
  if (freshness.class === 'pushed') {
    const { fallback, safety, background } = freshness
    return {
      // `safety`, else `fallback`, else idle: Query reads a `false` staleTime as 0.
      staleTime: (query: AnyQuery) => {
        const live = resolveCadence(safety, query)
        if (live !== false) return live
        const down = resolveCadence(fallback, query)
        return down === false ? IDLE_STALE_MS : down
      },
      refetchInterval: (query: AnyQuery) =>
        skipsTimer(query, 'pushed')
          ? false
          : resolveCadence(isStreamLive(query) ? safety : fallback, query),
      refetchOnWindowFocus: unlessWriteHeld(true),
      refetchIntervalInBackground: background === true,
      live: { class: 'pushed' },
    }
  }
  const { every, pauseWhileMutating, background, external } = freshness
  return {
    // A `??` would let `false` through, and Query reads a `false` staleTime as 0.
    staleTime: (query: AnyQuery) => {
      const cadence = resolveCadence(every, query)
      return cadence === false ? IDLE_STALE_MS : cadence
    },
    refetchInterval: (query: AnyQuery) =>
      skipsTimer(query, 'ticker') ? false : resolveCadence(every, query),
    refetchOnWindowFocus: unlessWriteHeld(true),
    refetchIntervalInBackground: background === true,
    live: {
      class: 'ticker',
      ...(external && { external }),
      ...(pauseWhileMutating && { pauseWhileMutating }),
    },
  }
}

/** Dev only: a `liveQuery` fetched on a client `createQueryClient` did not build, or overridden. */
function withDevAsserts(options: QueryOptionsLike): unknown {
  const { queryFn } = options
  if (typeof queryFn !== 'function') return queryFn
  return (context: { client: Parameters<typeof isLiveClient>[0]; queryKey: QueryKey }) => {
    if (!isLiveClient(context.client)) {
      throw new Error(
        `[basalt] liveQuery ${JSON.stringify(context.queryKey)} needs a QueryClient from createQueryClient`,
      )
    }
    const query = context.client.getQueryCache().find({ queryKey: context.queryKey, exact: true })
    for (const observer of query?.observers ?? []) {
      const live = liveMetaOf(observer.options.meta)
      if (!live || warned.has(observer)) continue
      if (
        observer.options.staleTime !== live.owned.staleTime ||
        observer.options.refetchInterval !== live.owned.refetchInterval
      ) {
        warned.add(observer)
        console.warn(
          `[basalt] an observer of ${JSON.stringify(context.queryKey)} overrides staleTime or refetchInterval set by its liveQuery class`,
        )
      }
    }
    return queryFn(context)
  }
}

/**
 * Gives a query its freshness class: `staleTime`, focus refetch, `meta.basalt.live` and a
 * function-form `refetchInterval` follow the class, so no component sets a cadence. `'static'` is
 * `staleTime: Infinity`, never the string `'static'` (that makes the query immune to invalidation).
 * The class is one of four: `'static'`, `'standard'` (strings), `{ class: 'ticker', every }` and
 * `{ class: 'pushed', fallback, safety }` (objects).
 * A ticker runs `every` after the previous result, skips while hidden (unless `background`),
 * offline, mutating (`pauseWhileMutating`), under a pending `optimistic` write or after a 401/403, and a function `every` returning
 * `false` means idle (staleness 30 s, not 0). A `pushed` query polls at `fallback`
 * while the stream is down and at `safety` while it is live; `safety: false` never polls while live.
 * Either may be a function `(query) => number | false`, as a ticker's `every`: `false` sets no timer
 * for that query (frames still invalidate it), and with no number from either it is stale after 30 s,
 * like an idle ticker. In a hidden tab a `pushed` query pauses its poll and frames only mark it; it is
 * read once when the tab shows. A `ticker` or `pushed` query does not poll or refetch on window focus or
 * reconnect while its `pauseWhileMutating` mutation, or an `optimistic` write to its entry, is in flight. `background: true` keeps the poll running there. Needs a client from `createQueryClient`.
 *
 * @useWhen a query is polled, pushed, cross-device or static and its cadence belongs in the factory, not the component
 * @neverWhen an observer would set its own `staleTime` or `refetchInterval`; the class owns both
 * @instead createSyncedState, createQueryClient
 *
 * @example
 * ```ts
 * // src/queries/gym.ts
 * export const gymQuery = () =>
 *   liveQuery(queryOptions({ queryKey: ['gym'], queryFn }), { class: 'ticker', every: 5_000 })
 *
 * // a cadence function reads the query's data, typed from `queryFn`
 * export const deployQuery = () =>
 *   liveQuery(queryOptions({ queryKey: ['deploy'], queryFn: fetchDeploy }), {
 *     class: 'ticker',
 *     every: (q) => (q.state.data?.running ? 10_000 : 60_000),
 *   })
 * ```
 */
export function liveQuery<T extends QueryOptionsLike>(
  options: T,
  freshness: Freshness<DataOf<T>>,
): T
// Second, so an inline cadence is typed by the first: a class annotated `Freshness` and shared by queries.
export function liveQuery<T extends QueryOptionsLike>(options: T, freshness: Freshness): T
export function liveQuery<T extends QueryOptionsLike>(
  options: T,
  freshness: Freshness<DataOf<T>> | Freshness,
): T {
  const plan = planOf(freshness as Freshness)
  if (
    process.env.NODE_ENV !== 'production' &&
    ('staleTime' in options || 'refetchInterval' in options)
  ) {
    throw new Error(
      `[basalt] liveQuery ${JSON.stringify(options.queryKey)} already sets staleTime or refetchInterval; the freshness class owns both`,
    )
  }
  const owned = { staleTime: plan.staleTime, refetchInterval: plan.refetchInterval }
  const basalt = options.meta?.['basalt']
  const next = {
    ...options,
    staleTime: plan.staleTime,
    refetchInterval: plan.refetchInterval,
    refetchOnWindowFocus: plan.refetchOnWindowFocus,
    ...((plan.live.class === 'pushed' || plan.live.class === 'ticker') && {
      refetchOnReconnect: unlessWriteHeld(
        (options as { refetchOnReconnect?: unknown }).refetchOnReconnect,
        reconnectDefault,
      ),
    }),
    ...(plan.refetchIntervalInBackground !== undefined && {
      refetchIntervalInBackground: plan.refetchIntervalInBackground,
    }),
    meta: {
      ...options.meta,
      basalt: {
        ...(typeof basalt === 'object' ? basalt : undefined),
        live: { ...plan.live, owned },
      },
    },
    ...(process.env.NODE_ENV !== 'production' && { queryFn: withDevAsserts(options) }),
  }
  return next as T
}
