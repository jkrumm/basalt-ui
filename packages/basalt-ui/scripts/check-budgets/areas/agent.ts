/**
 * Area: agent — the shipped agent layer: rule lines in `agent/rules/*.md`.
 */
import { join } from 'node:path'

import { PKG_ROOT, totalLines, walkFiles } from '../lib'
import type { Raises, RowDef } from '../lib'

export const rows: readonly RowDef[] = [
  {
    id: 'rule-lines',
    order: 50,
    label: 'shipped rule lines (agent/rules/*.md)',
    // 2.0 target 450.
    ceiling: 274, // 272 -> 274 (Issue 3946): the format-home and label-literal bullets, less the raw Intl line they replace; landed (W9): the shipped rules, 450 is the spec target; -5 (W31): +1 (ViewTabs law), -6 (one `paths:` glob per rule)
    measure: () => totalLines(walkFiles(join(PKG_ROOT, 'agent/rules'), /\.md$/)),
  },
]

export const raises: Raises = {
  'rule-lines': [
    {
      from: 272,
      to: 274,
      consumer:
        'an agent in a basalt-ui app (plan row reach-i18n-guards, Issue 3946): the shipped rules say that figures go through the format door and, with two or more locales, words come from the catalogue, so it writes both right before lint refuses them',
      repo: 'basalt-ui',
    },
  ],
}
