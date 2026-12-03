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
    // 41600 for 41514 measured (Issue 3945).
    ceiling: 41650, // 41600 -> 41650 (Issue 4411): cn() groups the names bridge.css restores.
    measure: () => measureSource(reExportAll({ form: 'form/index' })),
  },
]

export const raises: Raises = {
  'form-subpath': [
    {
      from: 41600,
      to: 41650,
      consumer:
        "`basalt-ui/bridge.css` (Issue 4411): cn() merges the restored Tailwind steps and shadcn names in their own groups, so the software-factory console's `text-muted-foreground text-2xl` keeps its color",
      repo: 'software-factory',
    },
    {
      from: 39000,
      to: 41600,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 41514 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
  ],
}
