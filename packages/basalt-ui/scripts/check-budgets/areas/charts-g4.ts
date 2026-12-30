/**
 * Area: charts-g4 — the Heatmap and BandStrip byte marginals, frozen by v3-freeze-g4 (docs/v3/
 * concepts/quality-contract.md section 6, ARCHITECTURE.md section 3: +4 KB each). A marginal is the
 * three-kind fixture (`charts-three-kind` in `charts.ts`: Sparkline, Lines, Bars) plus the kind,
 * minus the same fixture without it, each gzip over a build with peers bundled. A new kind's ceiling is the
 * measured marginal plus 5 percent, rounded up to 0.5 KB; above the 4.0 KB kind cap is an amendment.
 */
import { reExportNamed, measureSource } from '../ui-bundle'
import type { RowDef } from '../lib'

const THREE_KIND = [
  reExportNamed('core/spark/sparkline', ['Sparkline']),
  reExportNamed('charts/parts/lines', ['Lines']),
  reExportNamed('charts/parts/bars', ['Bars']),
].join('\n')

const HEATMAP = reExportNamed('charts/parts/heatmap', ['Heatmap'])
const BAND_STRIP = reExportNamed('charts/parts/band-strip', ['BandStrip'])
const INTERVAL_TRACK = reExportNamed('charts/parts/interval-track', ['IntervalTrack'])
const TREEMAP = reExportNamed('charts/parts/treemap', ['Treemap'])
const SANKEY = reExportNamed('charts/parts/sankey', ['Sankey'])
const WAFFLE = reExportNamed('charts/parts/waffle', ['Waffle'])
const GAUGE = reExportNamed('charts/parts/gauge', ['Gauge'])
const SCATTER = reExportNamed('charts/parts/scatter', ['Scatter'])
const STRIPS = reExportNamed('charts/parts/strips', ['Strips'])

/** Gzip bytes the kind adds to the three-kind fixture. */
export async function marginal(kind: string): Promise<number> {
  const [withKind, without] = [
    await measureSource(`${THREE_KIND}\n${kind}`),
    await measureSource(THREE_KIND),
  ]
  return withKind - without
}

export const rows: readonly RowDef[] = [
  {
    id: 'charts-heatmap-marginal',
    unit: 'bytes',
    order: 24,
    label: 'charts Heatmap marginal (gzip B over Sparkline + Lines + Bars)',
    ceiling: 7660,
    measure: () => marginal(HEATMAP),
  },
  {
    id: 'charts-band-strip-marginal',
    unit: 'bytes',
    order: 25,
    label: 'charts BandStrip marginal (gzip B over Sparkline + Lines + Bars)',
    ceiling: 4700,
    measure: () => marginal(BAND_STRIP),
  },
  {
    id: 'charts-interval-track-marginal',
    unit: 'bytes',
    order: 26,
    label: 'charts IntervalTrack marginal (gzip B over Sparkline + Lines + Bars)',
    ceiling: 9000,
    measure: () => marginal(INTERVAL_TRACK),
  },
  {
    id: 'charts-treemap-marginal',
    unit: 'bytes',
    order: 27,
    label: 'charts Treemap marginal (gzip B over Sparkline + Lines + Bars)',
    ceiling: 15066,
    measure: () => marginal(TREEMAP),
  },
  {
    id: 'charts-sankey-marginal',
    unit: 'bytes',
    order: 28,
    label: 'charts Sankey marginal (gzip B over Sparkline + Lines + Bars)',
    ceiling: 13500,
    measure: () => marginal(SANKEY),
  },
  {
    id: 'charts-waffle-marginal',
    unit: 'bytes',
    order: 29,
    label: 'charts Waffle marginal (gzip B over Sparkline + Lines + Bars)',
    ceiling: 3500,
    measure: () => marginal(WAFFLE),
  },
  {
    id: 'charts-gauge-marginal',
    unit: 'bytes',
    order: 30,
    label: 'charts Gauge marginal (gzip B over Sparkline + Lines + Bars)',
    ceiling: 8500,
    measure: () => marginal(GAUGE),
  },
  {
    id: 'charts-scatter-marginal',
    unit: 'bytes',
    order: 31,
    label: 'charts Scatter marginal (gzip B over Sparkline + Lines + Bars)',
    ceiling: 2126,
    measure: () => marginal(SCATTER),
  },
  {
    id: 'charts-strips-marginal',
    unit: 'bytes',
    order: 32,
    label: 'charts Strips marginal (gzip B over Sparkline + Lines + Bars)',
    ceiling: 10801,
    measure: () => marginal(STRIPS),
  },
]
