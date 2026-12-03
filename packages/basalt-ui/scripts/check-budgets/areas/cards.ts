/**
 * Area: cards — the `./cards` subpath's size (docs/v3/ARCHITECTURE.md section 3), G1 freeze. The
 * ceiling is the first complete build plus 5 percent, rounded up to 0.5 KB (quality-contract section 6),
 * ratcheted down only; `../ui-bundle` measures it (gzip B minus `base0`, peers bundled).
 */
import type { Raises, RowDef } from '../lib'
import { measureSource, reExportNamed } from '../ui-bundle'

export const rows: readonly RowDef[] = [
  {
    id: 'cards-stat-card',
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

export const raises: Raises = {
  'cards-stat-card': [
    {
      from: 22300,
      to: 22400,
      consumer:
        "`basalt-ui/bridge.css` (Issue 4411): cn() merges the restored Tailwind steps and shadcn names in their own groups, so the software-factory console's `text-muted-foreground text-2xl` keeps its color",
      repo: 'software-factory',
    },
    {
      from: 22000,
      to: 22300,
      consumer:
        'trial 3 (plan row rc-t3-parts, Issue 4315): a failed frame whose Retry a sibling draws says where it is, so a reader of the dashboard is never left with an error and no way to retry; the string joins the shared `common` table every part reads',
      repo: 'basalt-ui',
    },
    {
      from: 21900,
      to: 22000,
      consumer:
        'a headline figure never truncates and its delta shrinks first; the stat cell error line draws its dot (Issue 4250)',
      repo: 'basalt-ui',
    },
    {
      from: 21300,
      to: 21900,
      consumer:
        'reach-fix-frames (Issue 4031): every frame reads empty by one rule, a one-line error arm and a failed pane name their frame, StatCard keys its chart in a footer legend, ChartCard sets its figure beside the chart and can be a link',
      repo: 'basalt-ui',
    },
    {
      from: 20400,
      to: 21300,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 21227 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 20150,
      to: 20400,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 19400,
      to: 20150,
      consumer:
        "plan row rc-fixes (Issue 3755, the owner's decision of 2026-11-30, one info glyph): a frame head draws InfoHint, which opens on hover, keyboard focus and tap as a column's does, titles its panel and names itself from the base message table",
      repo: 'basalt-ui',
    },
    {
      from: 17800,
      to: 19400,
      consumer:
        "plan row rc-context-menus (Issue 3649, the owner's voice note of 2026-11-29): right-click, long press and the menu key open our menu on every object of the app, with its actions and the standard items built by one helper",
      repo: 'basalt-ui',
    },
    {
      from: 15800,
      to: 17800,
      consumer:
        'plan row reach-frame (Issue 3650, Spec artifact_01a22956): one head and typed regions under StatCard, ChartCard, DataPanel and the hand-built CardBand (a badge, subtitle facts, up to three actions with a toggle and a check menu, counted tabs, a stat strip, a chart pane, a status footer that may carry the legend), so a dashboard card is built from the shipped frame instead of a hand-written header',
      repo: 'basalt-ui',
    },
    {
      from: 15600,
      to: 15800,
      consumer:
        'plan row rc-actions (Issue 3491, Spec artifact_01a2275f): one Action shape for the row menu, the card menu, the bulk bar, the palette and the chord; a table row action shows in its "..." and right-click menus with its chord and runs from the palette and the chord on the row the reader is on',
      repo: 'basalt-ui',
    },
    {
      from: 14250,
      to: 15600,
      consumer:
        'the owner review of 2026-11-25 (Issue 3295): a right click, a long press and Shift+F10 on a StatCard, DataPanel or ChartCard open the menu its "..." button opens, through the trigger logic the card menu shares with ui/context-menu',
      repo: 'basalt-ui',
    },
    {
      from: 14200,
      to: 14250,
      consumer:
        'the shipped parts raising design-check P1s on every page that uses them (Issue 3088): the default error line says a cause, "Could not load this. The request failed."',
      repo: 'basalt-ui',
    },
    {
      from: 14150,
      to: 14200,
      consumer:
        "n81's '2 of 3 scheduled' and n86's '53 % of all' (Issue 2716): a delta pill with an unsigned value drew an up arrow, so it draws none",
      repo: 'basalt-ui',
    },
    {
      from: 14100,
      to: 14150,
      consumer:
        'the Keeper rate card of n71 (Issue 2696, Spec artifact_01a1fbc2): a Meter in the chart slot left a 55 px empty band in the fixed 72 px box, so the box takes a height of its own',
      repo: 'basalt-ui',
    },
    {
      from: 14000,
      to: 14100,
      consumer:
        "the expression cycle 14 contract (Issue 2500, Spec artifact_01a1f6fb): n64's chart card ended 24 px above its table panel and n65's friction panel 7 px above its neighbour, so every card of a grid row takes the row's height",
      repo: 'basalt-ui',
    },
  ],
}
