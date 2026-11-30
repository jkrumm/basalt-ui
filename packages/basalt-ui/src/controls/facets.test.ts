import { describe, expect, test } from 'bun:test'
import { facetCounts } from './facets'

type Lead = { stage: 'new' | 'won' | 'lost' | undefined; tags: readonly ('a' | 'b')[] }

const rows: Lead[] = [
  { stage: 'new', tags: ['a'] },
  { stage: 'new', tags: ['a', 'b'] },
  { stage: 'won', tags: [] },
  { stage: undefined, tags: ['b', 'b'] },
]

describe('facetCounts', () => {
  test('counts the rows per value in the order first seen, skipping rows without one', () => {
    expect(facetCounts(rows, (row) => row.stage)).toEqual([
      { value: 'new', count: 2 },
      { value: 'won', count: 1 },
    ])
  })

  test('a row with several values counts once for each, and once for a repeated value', () => {
    expect(facetCounts(rows, (row) => row.tags)).toEqual([
      { value: 'a', count: 2 },
      { value: 'b', count: 2 },
    ])
  })

  test('no rows, no facets', () => {
    expect(facetCounts<Lead, string>([], (row) => row.stage)).toEqual([])
  })

  test('counts the rows it is given: the page passes the rows its other filters keep', () => {
    const kept = rows.filter((row) => row.tags.includes('a'))
    expect(facetCounts(kept, (row) => row.stage)).toEqual([{ value: 'new', count: 2 }])
  })
})
