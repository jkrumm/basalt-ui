/**
 * Area: cards — the `./cards` subpath's size (docs/v3/ARCHITECTURE.md section 3), G1 freeze. The
 * ceiling is the first complete build plus 5 percent, rounded up to 0.5 KB (quality-contract section 6),
 * ratcheted down only; `../ui-bundle` measures it (gzip B minus `base0`, peers bundled).
 */
import type { RowDef } from '../lib'
import { measureSource, reExportNamed } from '../ui-bundle'

export const rows: readonly RowDef[] = [
  {
    id: 'cards-stat-card',
    unit: 'bytes',
    order: 400,
    label: 'cards StatCard, no chart (gzip B minus base0, src/cards, peers bundled)',
    // 12928 B measured. Informative target 16 KB (J); the seed is the measurement.
    // 14000 -> 14100 (Issue 2500): 14011 B measured, +~11 B gz for the card taking its grid row's height.
    // 14100 -> 14150 (Issue 2696): 14117 B measured, +~17 B gz for `chartHeight`, the chart box's own height.
    // 14150 -> 14200 (Issue 2716): 14157 B measured, +~40 B gz for the delta pill that draws no arrow for an unsigned value.
    // 14200 -> 14250 (Issue 3088): 14202 B measured, +~2 B gz for the default error line that says a cause.
    // 14250 -> 15600 (Issue 3295): ~15520 B measured, +~1270 B gz for the shared context-menu trigger (right click, long press, Shift+F10) the card menu now binds.
    // 15600 -> 15800 (Issue 3491): 15718 B measured; the card menu draws the one `Action` (icon, destructive ink, enabled and loading read through `actionEnabled`).
    // 15800 -> 17800 (Issue 3650): 17634 B measured; the one frame head (badge, subtitle facts, actions with a toggle and a check menu) and the footer that takes a status line.
    // 17800 -> 19400 (Issue 3649): 19276 B measured; a linked card with no "..." menu opens the standard items.
    // 19400 -> 20150 (Issue 3755): 20006 B measured; the head draws the one InfoHint (hover and focus intent) and its name from the base messages.
    // 20150 -> 20400 (Issue 3946): 20252 B measured; the format door's `digits`, `signed` and `list` (Issue 3946).
    // 21300 -> 21900 (Issue 4031): 21851 B measured; the one empty rule, the named error arm, the footer legend and the plot height.
    // 22000 with the final review's fixes (21965 measured, Issue 4250).
    ceiling: 22400, // 22300 -> 22400 (Issue 4411): cn() groups the names bridge.css restores; 22000 -> 22300 (Issue 4315): the retry hint of a frame whose Retry a sibling draws (`common.retryOn`)
    measure: () => measureSource(reExportNamed('cards/stat-card', ['StatCard'])),
  },
]
