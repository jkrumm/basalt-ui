/**
 * How many lines a row's second line may take: it wraps onto that many and ends in an ellipsis past
 * them, or onto as many as it needs (`'all'`). Absent, it is one line that truncates.
 */
export type DetailLines = 2 | 3 | 4 | 5 | 6 | 'all'

const CLAMP: Readonly<Record<Exclude<DetailLines, 'all'>, string>> = {
  2: 'line-clamp-2',
  3: 'line-clamp-3',
  4: 'line-clamp-4',
  5: 'line-clamp-5',
  6: 'line-clamp-6',
}

/** The classes of a second line: one truncating line, `n` clamped lines, or all of it wrapped. */
export const detailClass = (lines: DetailLines | undefined): string =>
  lines === undefined ? 'truncate' : lines === 'all' ? 'wrap-break-word' : CLAMP[lines]
