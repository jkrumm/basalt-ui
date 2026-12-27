/**
 * `facetCounts`: the counts a spec's `facets` carry, read off rows. A tab or a tile that filters a table
 * shows how many rows each of its options would keep, and that number comes from the rows every OTHER filter
 * keeps, so the facet never counts its own selection away.
 */

/**
 * The rows per value: one `{ value, count }` per value seen, in the order first seen. `value` reads one
 * value, several (a row in many tags counts once for each) or none (`undefined`, a row without one). A
 * value the rows never name is absent; a spec with `facets` reads an absent option as 0.
 *
 * Pass the rows the page's other filters keep, never the rows this facet's own filter keeps: counts that
 * follow their own selection collapse every other option to 0 the moment one is pressed. Recompute them
 * from the filtered rows each render.
 *
 * @useWhen a counted tab or tile (`frameTabs`, `frameTiles`) or a filter's option list shows how many rows each option keeps
 * @neverWhen the count comes from the server (pass its `facets` as they are)
 * @instead frameTabs, frameTiles
 * @example
 * const facets = facetCounts(rowsWithout('status'), (row) => row.status)
 * tabs={frameTabs(filter(store.field.status, 'Status', { facets }))}
 */
export function facetCounts<Row, V extends string>(
  rows: readonly Row[],
  value: (row: Row) => V | readonly V[] | undefined,
): { value: V; count: number }[] {
  const counts = new Map<V, number>()
  for (const row of rows) {
    const read = value(row)
    if (read === undefined) continue
    const seen = typeof read === 'string' ? [read] : [...new Set(read)]
    for (const item of seen) counts.set(item, (counts.get(item) ?? 0) + 1)
  }
  return [...counts].map(([item, count]) => ({ value: item, count }))
}
