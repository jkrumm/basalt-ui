/**
 * Area: form — the `./form` subpath's size (docs/v3/verdicts/tanstack-map.md, Issue 2525). Seed:
 * the first complete build plus 5 percent, rounded up to 0.5 KB (quality-contract section 6),
 * ratcheted down only; `../ui-bundle` measures it (gzip B minus `base0`, peers bundled, whole
 * barrel), so the TanStack Form engine an app already pays is counted in it.
 */
import type { Raises, RowDef } from '../lib'
import { measureSource, reExportAll } from '../ui-bundle'

export const rows: readonly RowDef[] = [
  {
    id: 'form-subpath',
    order: 425,
    label: 'form, whole barrel (gzip B minus base0, src/form, peers bundled)',
    // 37111 B measured at the first complete build (the TanStack Form engine is most of it), plus 5 percent.
    // 41200 for 41164 measured (Issue 3945).
    ceiling: 41200,
    measure: () => measureSource(reExportAll({ form: 'form/index' })),
  },
]

export const raises: Raises = {
  'form-subpath': [
    {
      from: 39000,
      to: 41200,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 41164 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
  ],
}
