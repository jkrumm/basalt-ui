/**
 * Area: router — the `./router` subpath's size (docs/v3/ARCHITECTURE.md section 3), G1 freeze, re-seeded at G2. Seed:
 * the first complete build plus 5 percent, rounded up to 0.5 KB (quality-contract section 6),
 * ratcheted down only; `../ui-bundle` measures it (gzip B minus `base0`, peers bundled, whole barrel).
 */
import type { RowDef } from '../lib'
import { measureSource, reExportAll } from '../ui-bundle'

export const rows: readonly RowDef[] = [
  {
    id: 'router-subpath',
    unit: 'bytes',
    order: 420,
    label: 'router, whole barrel (gzip B minus base0, src/router, peers bundled)',
    // 8852 B measured before v3 shell-i9; 11904 B with `routerDefaults` + `navTarget`: the link adapter
    // opens a target through the router's own `Link` (peers bundled), which is the cost of one cast
    // instead of a hand-rolled click, preload and href path.
    // 12045 B measured at the G2 freeze, re-seeded plus 5 percent.
    // 13000 -> 13500 (v3-wiring-1-wiring): `BasaltProvider` joins the barrel (13113 B measured with it).
    // 13500 -> 14000 (v3-shell-1-shell): a page store taking a global's param raises at mount, naming the fix (+143 B: the per-store message and the first-claimant rule in `ownership.ts`).
    // 14000 -> 15000 (v3 peek): `usePeek` joins the barrel (14503 B measured with it).
    // 15000 -> 15500 (v3 dock): `usePeek` gains `dockField`, `pin` and the docked state (15038 B measured with them).
    // 15500 -> 16700 (Issue 3745): 16282 B measured, 16595 B in the uncached test build; `useUnsavedGuard` joins the barrel in place of the form-guard recipe, the route guard as one symbol.
    ceiling: 16700,
    measure: () => measureSource(reExportAll({ router: 'router/index' })),
  },
]
