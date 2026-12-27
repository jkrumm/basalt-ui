/** `basalt-ui/data` — v3 data layer. Peers: `@tanstack/react-query` (optional). */

export { createQueryClient, shouldRetryQuery } from './query-client'
export { optimistic } from './optimistic'
export { unwrap } from './unwrap'
// One phase for a part that several queries feed.
export { combineQueries } from '../core/phase'
export { keepShotState, shotState } from './shot-state'
export { liveQuery } from './live/live-query'
export type { Freshness } from './live/live-query'
export { createSyncedState } from './synced'
export type { SyncedTransport } from './synced'
export { createChannel } from '../core/channel'
export type { Transport, Wire } from '../core/channel'
export { bindInvalidation } from './live/bind-invalidation'
export { useConnection } from './live/connection'
export { useFreshness } from './live/freshness'
export type { FreshnessOptions } from './live/freshness'
export type { ChannelStatus, ConnectionView, FreshnessView } from '../core/ports'
