/**
 * Area: charts-api — the `./charts` value-export list, frozen by v3-freeze-g4 (docs/v3/
 * ARCHITECTURE.md section 3: 12 symbols), amended to 13 by Issue 2306 for `IntervalTrack` (the owner
 * review's interval track, Spec verdict looks good on 2026-11-18), and to 15 by Issue 3300 for `Waterfall` and
 * `RangeNavigator` (the owner's decision on the Issue: a waterfall and a range navigator with zoom presets
 * as kinds; its helpers ride on the kinds, `RangeNavigator.window`), and by Issue 3632 for `useFocusScope` (plan row
 * reach-focus, the owner's go on the reach rows of 2026-11-29: the focus on a store the page holds without
 * subscribing, docs/v3/issues/reach), and to 22 by Issue 3753 (plan row rc-escapes, whose brief orders the
 * mark constructors an app needs for a custom series on this barrel: `areaY`, `dot`, `lineY`, `link`,
 * `rect`, `text`, each the engine's own function), and to 23 by plan row v3-bu-treemap for `Treemap` (the
 * owner's answer on gate 46, 2026-12-16) to 24 by plan row cl-bu-sankey for `Sankey`, to 25 by plan row loop-lib-waffle for `Waffle`, to 26 by plan row loop-lib-gauge for `Gauge`, and to 27 by plan row sites-lib-dots for `Scatter`; a twenty-eighth is red. `ALLOWED` is the frozen set (the
 * geometry seam's `useChartFocus` and `chartLabels` included). `LEGACY` is the 2.x kinds still in
 * `src/charts` until v3-teardown-views deletes them: tolerated, never added to, never new. A name in
 * neither list is a violation, so a new value export fails the row on the day it lands.
 */
import { CHART_SUBPATH } from '../../surface-gates'
import { gate, readSurface } from '../lib'
import type { RowDef } from '../lib'

export const ALLOWED: readonly string[] = [
  'CartesianChart',
  'Lines',
  'Bars',
  'Sparkline',
  'MiniBars',
  'Heatmap',
  'BandStrip',
  'IntervalTrack',
  'Treemap',
  'Sankey',
  'Waffle',
  'Gauge',
  'Scatter',
  'Waterfall',
  'RangeNavigator',
  'ChartCard',
  'defineSeries',
  'chartCursor',
  'useChartFocus',
  'useFocusScope',
  'chartLabels',
  'areaY',
  'dot',
  'lineY',
  'link',
  'rect',
  'text',
]

/** 2.x value exports the teardown removed: none remain, and none may return. */
export const LEGACY: readonly string[] = []

/** One line per value export in neither the frozen set nor the legacy list. */
export function chartsApiViolations(names: readonly string[]): string[] {
  return names
    .filter((name) => !ALLOWED.includes(name) && !LEGACY.includes(name))
    .map((name) => `./charts exports \`${name}\`, outside the ${ALLOWED.length} frozen symbols`)
}

export const rows: readonly RowDef[] = [
  {
    id: 'charts-api',
    order: 23,
    label: 'charts value exports outside the frozen 27 (and the 2.x legacy list)',
    ceiling: 0,
    measure: () => gate(chartsApiViolations(readSurface()[CHART_SUBPATH] ?? [])),
  },
]
