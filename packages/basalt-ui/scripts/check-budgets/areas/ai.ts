/**
 * Area: ai — the generative catalog engine (`src/ai/catalog`: `defineBlock`, `defineCatalog`,
 * `validate`, `Block`). docs/v3/concepts/ai-mdx.md P6 holds the engine to 250 lines; this row
 * counts every line, doc comments included, so it is gated at the landed value and ratchets down.
 */
import { join } from 'node:path'

import { PKG_ROOT, totalLines, walkFiles } from '../lib'
import type { Raises, RowDef } from '../lib'

export const rows: readonly RowDef[] = [
  {
    id: 'ai-catalog-lines',
    order: 170,
    label: 'catalog engine lines (src/ai/catalog, tests excluded)',
    // 344 -> 346 (reach-guidance): the `@instead` doc line of defineBlock and defineCatalog, which `parts --json` serves.
    ceiling: 346, // landed (Issue 1161): 240 lines of code against the P6 target of 250
    measure: () =>
      totalLines(
        walkFiles(join(PKG_ROOT, 'src/ai/catalog'), /\.tsx?$/).filter(
          (path) => !/\.test\.tsx?$/.test(path),
        ),
      ),
  },
]

export const raises: Raises = {
  'ai-catalog-lines': [
    {
      from: 344,
      to: 346,
      consumer:
        'the same agent: `parts --json` serves the instead line of defineBlock and defineCatalog (reach-guidance)',
      repo: 'basalt-ui',
    },
  ],
}
