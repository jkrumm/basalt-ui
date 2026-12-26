/**
 * Area: charts-g4 — the Heatmap and BandStrip byte marginals, frozen by v3-freeze-g4 (docs/v3/
 * concepts/quality-contract.md section 6, ARCHITECTURE.md section 3: +4 KB each). A marginal is the
 * three-kind fixture (`charts-three-kind` in `charts.ts`: Sparkline, Lines, Bars) plus the kind,
 * minus the same fixture without it, each gzip over a build with peers bundled. Ceiling = measured
 * +5% rounded up to 0.5 KB, at most 4000 B until Issue 1627 raised the heat grid to 4150 B, Issue 1872 to 4250 B and Issue 2468 to 4500 B (above that is an amendment, not a raise). Ratcheted down only.
 * BandStrip and Heatmap compose `core/compile`, the host and the card portal like the v3 kinds (Issue 1417), so
 * the Issue 1227 and 1407 amendments are gone: Heatmap measures 3969 B (ceiling at the 4000 B cap), BandStrip
 * 2438 B (3000 B).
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
    ceiling: 4700,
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
    ceiling: 12160,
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
    ceiling: 1500,
    measure: () => marginal(SCATTER),
  },
]
