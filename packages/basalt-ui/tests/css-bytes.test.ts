/**
 * The byte budget of the four entry sheets a static page imports (tokens + typography + prose + fonts).
 * Contract: docs/v3/concepts/static-framework-free.md section 8. A unit test, not part of
 * tests/layout/one-look/tokens-install: every branch runs this one, while a pull request runs a layout
 * test only when its selection reaches it, so growth turned master red after the merge. That layout test
 * holds the installed sheets equal to these sources.
 */
import { statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'bun:test'

/**
 * 17705 bytes at 3.0.0, 19332 with the motion scale (Issue 2529: two spring curves, the reduced-motion
 * zeros, the enter keyframes), 20349 with the prose surface reset (Issue 3488), 21462 with the
 * data-motion="reduced" subtree selector (Issue 4835), 22722 with the card face and lit edge tokens and
 * the stilled-subtree rules in typography.css (Issue 5436), 27757 with the increased-contrast palette, once
 * per trigger and scheme block (Issue 9028; 0.5 kB gzipped).
 */
const CSS_BYTES_MEASURED = 27_757
const CSS_BYTES_CEILING = Math.ceil(CSS_BYTES_MEASURED * 1.05)

const ENTRIES = ['tokens.css', 'typography.css', 'prose.css', 'fonts.css'] as const

describe('the entry sheets', () => {
  test(`CSS bytes stay under ${CSS_BYTES_CEILING} (measured ${CSS_BYTES_MEASURED} + 5%)`, () => {
    const total = ENTRIES.reduce(
      (sum, name) => sum + statSync(join(import.meta.dir, '../src/css', name)).size,
      0,
    )
    expect(total).toBeLessThanOrEqual(CSS_BYTES_CEILING)
  })
})
