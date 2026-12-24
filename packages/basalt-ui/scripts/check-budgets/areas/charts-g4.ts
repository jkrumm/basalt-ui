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
    // 3969 B measured on the v3 three-kind fixture; at the cap.
    // 4000 -> 4150 (Issue 1627): 4063 B measured, +~65 B gz over master (3998) for x-order arrow stepping and the
    // band scale that answers between bands, which the heat grid's closure carries. Master had 2 B of headroom, so
    // no chart change fits the old cap.
    // 4150 -> 4250 (Issue 1872): 4193 B measured, +45 B gz over master (4148) for the zone caption's line and mark
    // obstacles and the line-hue dim, which the heat grid's closure carries through `core/compile`.
    // 4250 -> 4500 (Issue 2468): 4405 B measured, +~155 B gz over the cap for the cell label ink chosen on the
    // fill the cell draws and the caption and label placement of `core/compile`, which the heat grid's closure carries.
    // 4500 -> 4600 (Issue 3760): 4560 B measured; the cell's default format is the provider's formatter, where it
    // was `String`.
    // 4600 -> 4700 (Issue 4032): 4631 B measured, +~70 B gz over master for the axis fixes the heat grid's closure
    // carries through `core/compile`.
    ceiling: 4700,
    measure: () => marginal(HEATMAP),
  },
  {
    id: 'charts-band-strip-marginal',
    unit: 'bytes',
    order: 25,
    label: 'charts BandStrip marginal (gzip B over Sparkline + Lines + Bars)',
    // 2438 B measured on the v3 three-kind fixture (+5%, rounded up to 0.5 KB).
    ceiling: 3000,
    measure: () => marginal(BAND_STRIP),
  },
  {
    id: 'charts-interval-track-marginal',
    unit: 'bytes',
    order: 26,
    label: 'charts IntervalTrack marginal (gzip B over Sparkline + Lines + Bars)',
    // Seeded by Issue 2306 (the Spec's open choice 2, verdict looks good): 8249 B measured (+5%, rounded up to
    // 0.5 KB). About 4.1 KB of it is the label width table `chartLabels` measures with, which an app already
    // drawing `chartLabels` pays once; the kind alone is about 4 KB. Above the 4.0 KB kind cap by amendment.
    ceiling: 9000,
    measure: () => marginal(INTERVAL_TRACK),
  },
  {
    id: 'charts-treemap-marginal',
    unit: 'bytes',
    order: 27,
    label: 'charts Treemap marginal (gzip B over Sparkline + Lines + Bars)',
    // Seeded by plan row v3-bu-treemap: 11296 B measured (+5%, rounded up to 0.5 KB): the engine's treemap
    // mark with d3-hierarchy's stratify and squarify, the label width table (about 4.1 KB, shared with
    // `chartLabels`) and the kind. Above the 4.0 KB kind cap, as IntervalTrack is.
    ceiling: 12000,
    measure: () => marginal(TREEMAP),
  },
  {
    id: 'charts-sankey-marginal',
    unit: 'bytes',
    order: 28,
    label: 'charts Sankey marginal (gzip B over Sparkline + Lines + Bars)',
    // Seeded by plan row cl-bu-sankey: 12667 B measured (+5%, rounded up to 0.5 KB): the engine's sankey
    // mark with d3-sankey's layout, the label width table (about 4.1 KB, shared with `chartLabels`) and
    // the kind. Above the 4.0 KB kind cap, as IntervalTrack and Treemap are.
    ceiling: 13500,
    measure: () => marginal(SANKEY),
  },
  {
    id: 'charts-waffle-marginal',
    unit: 'bytes',
    order: 29,
    label: 'charts Waffle marginal (gzip B over Sparkline + Lines + Bars)',
    // Seeded by plan row loop-lib-waffle: 3111 B measured (+5%, rounded up to 0.5 KB): the engine's waffle
    // mark, the kind and its MIT notice.
    ceiling: 3500,
    measure: () => marginal(WAFFLE),
  },
  {
    id: 'charts-gauge-marginal',
    unit: 'bytes',
    order: 30,
    label: 'charts Gauge marginal (gzip B over Sparkline + Lines + Bars)',
    // Seeded by plan row loop-lib-gauge: 7761 B measured (+5%, rounded up to 0.5 KB): the engine's polar
    // entry with d3-shape's arc, the kind and its MIT notice. Above the 4.0 KB kind cap, as Sankey is.
    ceiling: 8500,
    measure: () => marginal(GAUGE),
  },
  {
    id: 'charts-scatter-marginal',
    unit: 'bytes',
    order: 31,
    label: 'charts Scatter marginal (gzip B over Sparkline + Lines + Bars)',
    // Seeded by plan row sites-lib-dots: 1078 B measured (+5%, rounded up to 0.5 KB): the kind over the
    // cartesian plot and the label pass the three-kind fixture already carries.
    ceiling: 1500,
    measure: () => marginal(SCATTER),
  },
]
