/**
 * A byte ceiling measured with peers bundled is a ratchet on the locked tree: a newer peer moves the
 * bytes with no basalt change. The newest-peers job reports breaks, so it sets this variable and the
 * assertions that compare such bytes skip there; the pull request's CI holds them on the lockfile.
 */
export const NEWEST_PEERS = process.env['BASALT_NEWEST_PEERS'] === '1'
