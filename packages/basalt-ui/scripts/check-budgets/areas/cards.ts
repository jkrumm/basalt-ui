/**
 * Area: cards — the `./cards` subpath's size (docs/v3/ARCHITECTURE.md section 3), G1 freeze. The
 * ceiling is the first complete build plus 5 percent, rounded up to 0.5 KB (quality-contract section 6),
 * ratcheted down only; `../ui-bundle` measures it (gzip B minus `base0`, peers bundled).
 */
import type { RowDef } from '../lib'
import { measureFirstLoad, measureSource, reExportNamed } from '../ui-bundle'

export const rows: readonly RowDef[] = [
  {
    id: 'cards-stat-card',
    unit: 'bytes',
    order: 400,
    label: 'cards StatCard, no chart (gzip B minus base0, src/cards, peers bundled)',
    ceiling: 92173,
    measure: () => measureSource(reExportNamed('cards/stat-card', ['StatCard'])),
  },
  {
    id: 'cards-stat-group',
    unit: 'bytes',
    order: 401,
    label: 'cards StatGroup, first load (gzip B minus base0, src/cards, peers bundled)',
    ceiling: 13500,
    measure: () => measureFirstLoad(reExportNamed('cards/stat-group', ['StatGroup'])),
  },
  {
    id: 'cards-stat-cell',
    unit: 'bytes',
    order: 402,
    label: 'cards StatCell, first load (gzip B minus base0, src/cards, peers bundled)',
    ceiling: 50500,
    measure: () => measureFirstLoad(reExportNamed('cards/stat-cell', ['StatCell'])),
  },
  {
    id: 'cards-row-list',
    unit: 'bytes',
    order: 403,
    label: 'cards RowList, first load (gzip B minus base0, src/cards, peers bundled)',
    ceiling: 60833,
    measure: () => measureFirstLoad(reExportNamed('cards/row-list', ['RowList'])),
  },
  {
    id: 'cards-bar-list',
    unit: 'bytes',
    order: 404,
    label: 'cards BarList, first load (gzip B minus base0, src/cards, peers bundled)',
    ceiling: 32756,
    measure: () => measureFirstLoad(reExportNamed('cards/bar-list', ['BarList'])),
  },
]
