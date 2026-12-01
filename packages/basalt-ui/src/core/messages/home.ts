import type { BasaltMessages } from './index'

/**
 * The page kit's strings (`QueryState` and `EmptyState`). Keys keep the `home.` prefix:
 *
 * - `home.offline`: a query with no data that is paused because the device is offline;
 * - `home.refreshFailed`: the banner over cached data after a failed refetch.
 *
 * The retry button, the three load errors, the filter words and the override cue are `common.*`.
 */
export type HomeMessages = Record<'home.refreshFailed', string>

export const home = {
  'home.refreshFailed': 'Showing saved data. The last refresh failed.',
} satisfies Partial<BasaltMessages>
