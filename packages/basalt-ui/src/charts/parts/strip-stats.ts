/**
 * What a row of `Strips` says about its values: the median and the middle half. Pure.
 */

/** A row with fewer values than this shows its dots alone: a quartile of three is a value. */
export const STATS_FROM = 5

export type StripStats = { q1: number; median: number; q3: number }

/** The `p` quantile of ascending values, linear between the two neighbours (d3's and R's default). */
function quantile(sorted: readonly number[], p: number): number {
  const at = (sorted.length - 1) * p
  const lo = Math.floor(at)
  const low = sorted[lo] ?? 0
  return low + ((sorted[lo + 1] ?? low) - low) * (at - lo)
}

/** The median and quartiles of a row, or `null` under {@link STATS_FROM} values. */
export function stripStats(values: readonly number[]): StripStats | null {
  if (values.length < STATS_FROM) return null
  const sorted = values.toSorted((a, b) => a - b)
  return {
    q1: quantile(sorted, 0.25),
    median: quantile(sorted, 0.5),
    q3: quantile(sorted, 0.75),
  }
}
