/**
 * Compile-time guard for the palette's record types at the root entry: a parts app, which cannot import
 * `basalt-ui/shell`, names `PaletteSource`, `PaletteResult` and the rest from `basalt-ui`. `tsc` checks the
 * types; the test only keeps the file in the unit suite.
 */
import { describe, expect, test } from 'bun:test'
import { externalHref } from './core/href'
import type { PaletteGroup, PaletteResult, PaletteRow, PaletteSource } from './index'

const result: PaletteResult = { id: 'acme', title: 'Acme', to: externalHref('https://example.com') }
const row: PaletteRow = { id: 'open', title: 'Open', run: () => {} }
const group: PaletteGroup = { label: 'Recent', rows: [row] }
const source: PaletteSource = {
  id: 'suppliers',
  label: 'Suppliers',
  search: async () => [result],
}

describe('palette record types (root entry)', () => {
  test('a source named from the root searches to its results', async () => {
    expect(await source.search('acme', new AbortController().signal)).toEqual([result])
    expect(group.rows).toEqual([row])
  })
})
