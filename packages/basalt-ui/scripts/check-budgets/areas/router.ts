/**
 * Area: router — the `./router` subpath's size (docs/v3/ARCHITECTURE.md section 3), G1 freeze, re-seeded at G2. Seed:
 * the first complete build plus 5 percent, rounded up to 0.5 KB (quality-contract section 6),
 * ratcheted down only; `../ui-bundle` measures it (gzip B minus `base0`, peers bundled, whole barrel).
 */
import type { Raises, RowDef } from '../lib'
import { measureSource, reExportAll } from '../ui-bundle'

export const rows: readonly RowDef[] = [
  {
    id: 'router-subpath',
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

export const raises: Raises = {
  'router-subpath': [
    {
      from: 15500,
      to: 16700,
      consumer:
        'Issue 3745 (reach-controls): `useUnsavedGuard` joins the barrel in place of the form-guard recipe, the route guard as one symbol',
      repo: 'basalt-ui',
    },
    {
      from: 15000,
      to: 15500,
      consumer:
        '`usePeek` from `./router`: the software-factory console, the `Peek` consumer (Issue 1819), pins a peeked record into a docked panel through `dockField` and `pin` (rung 3 of that ladder, Issue 1958)',
      repo: 'software-factory',
    },
    {
      from: 14000,
      to: 15000,
      consumer:
        '`usePeek` from `./router`: software-factory console components/peek/host.tsx hand-builds the `?peek=` address, the one click handler, the one-entry history and the Escape rule',
      repo: 'software-factory',
    },
    {
      from: 13500,
      to: 14000,
      consumer:
        "a page store whose field shares a global store's param: the playground `/overview` defined one at import and blanked every route (shell-1.17); the collision now raises when that page mounts, with the fix named",
      repo: 'basalt-ui',
    },
    {
      from: 13000,
      to: 13500,
      consumer:
        '`BasaltProvider` from `./router`: the entry `init --profile app` writes imports it beside `routerDefaults`',
      repo: 'shutterflow',
    },
    {
      from: 12500,
      to: 13000,
      consumer:
        '`defineNav`, `navTarget` and `routerDefaults` from `./router`, now landed: the G2 apps rb and obsidian build their nav and router options from them (docs/v3/concepts/shell-nav-router.md section 3.4); obsidian rides the same raise',
      repo: 'rb',
    },
    {
      from: 9500,
      to: 12500,
      consumer:
        '`routerDefaults` and `navTarget` from `./router`: linewatch builds its router from `createBasaltRouter` (web/src/lib/router.ts), which these replace; the link adapter opens a target through the router `Link` (docs/v3/concepts/shell-nav-router.md section 3.4)',
      repo: 'linewatch',
    },
  ],
}
