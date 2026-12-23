/**
 * Area: charts — the `./charts` subpath's size (docs/V2-SPEC.md § 9). Chart byte rows land here.
 */
import { CHART_SUBPATH } from '../../surface-gates'
import { readSurface } from '../lib'
import type { RowDef } from '../lib'
import { measureSource, reExportNamed } from '../ui-bundle'

/** The G1 byte fixtures (gzip B minus `base0`, peers bundled, `../ui-bundle`); seeds are the first build +5%, up to 0.5 KB, ratcheted down only. */
const SPARKLINE = reExportNamed('core/spark/sparkline', ['Sparkline'])
/** `charts-three-kind`: the fixture v3-freeze-g4's marginal rows (Heatmap, BandStrip) subtract against. */
const THREE_KIND = [
  SPARKLINE,
  reExportNamed('charts/parts/lines', ['Lines']),
  reExportNamed('charts/parts/bars', ['Bars']),
].join('\n')

export const rows: readonly RowDef[] = [
  {
    id: 'chart-symbols',
    order: 20,
    label: 'public value symbols, ./charts (export-surface shards)',
    // 2.0 target 48.
    // 15 -> 21 (Issue 3753): the mark constructors a custom series and `marks` return, so an own mark needs no engine import.
    ceiling: 21, // v3 teardown-views: the rung, five kinds, `ChartCard`, `chartCursor`, `useChartFocus`, `chartLabels`; Issue 2306: `IntervalTrack`; Issue 3300: `Waterfall`, `RangeNavigator`; Issue 3632: `useFocusScope`; Issue 3614: `MiniBars`
    measure: () => readSurface()[CHART_SUBPATH]?.length ?? 0,
  },
  {
    id: 'charts-sparkline',
    unit: 'bytes',
    order: 21,
    label: 'charts Sparkline (gzip B minus base0, src/charts, peers bundled)',
    // 63330 B measured. Informative target 32.5 KB (engine floor, gap-perf 6.1), not a pin: the 2.x
    // chart closure is still in src/charts; the seed is the measurement and only ratchets down.
    ceiling: 66500,
    measure: () => measureSource(SPARKLINE),
  },
  {
    id: 'charts-three-kind',
    unit: 'bytes',
    order: 22,
    label: 'charts Sparkline + Lines + Bars (gzip B minus base0, src/charts, peers bundled)',
    // 120524 B measured. Informative target 46.5 KB, and + 4 KB per further kind: not pins.
    // 121500 -> 121800 (Issue 2039): 121562 B measured, +~60 B gz over the cap for the edge slide, the rule
    // caption's step and leader and the clamped value label, the kit fixes of expression cycle 9.
    // 121800 -> 122300 (Issue 2281): 122159 B measured, +~360 B gz for the hover's axis-pinned x and y
    // labels, the card legend that toggles and isolates, and the list reveal that never scrolls the page.
    // 122300 -> 123600 (Issue 2336): 123517 B measured, +~1.2 KB gz for the answer labels kept at 390, the
    // end labels cleared off the lines, whole-band zones, the zero stack's tick, the clamped bar's value
    // and the held span's end, the kit fixes of expression cycle 10.
    // 123600 -> 124500 (Issue 2410): 124405 B measured, +~890 B gz for `Series.spread`, the dot series'
    // least-move layout of coincident dots that `core/compile` carries for every cartesian kind.
    // 124500 -> 125600 (Issue 2409): 124666 B measured, +~1.1 KB gz for the readout that clears the ticks, the
    // clamped value's side placement and fill-matched ink, the rule claims for captions, and the interval
    // track's whole-or-dropped labels and minimum width, the kit fixes of expression cycle 11.
    // 125600 -> 126000 (Issue 2445): 125652 B measured, +~50 B gz over the cap for the dense-cloud label
    // placement, the held-focus release and the rule-aware zone caption, the kit fixes of expression cycle 12.
    // 126000 -> 127500 (Issue 2468): 127202 B measured, +~1.2 KB gz over the cap for the zone captions that
    // give way to page labels and keep clear of lines, the end-label leaders and the shared value-label pass
    // with its one caret per clamped value, the kit fixes of expression cycle 13.
    // 127500 -> 127800 (Issue 2486): 127548 B measured, +~50 B gz over the cap for the corner blanking and the
    // follower's empty x chip that clear the hover chips off the ticks they covered.
    // 127800 -> 128600 (Issue 2499): 128425 B measured, +~625 B gz over the cap for the rule caption's slide along
    // its rule, the x chip's hand-over to the panes of its own stack, the clamped value's free-row search, the
    // stack fitted to the clamp and the held run revealed whole, the kit fixes of expression cycle 14.
    // 128600 -> 128800 (Issue 2500): 128646 B measured, +~46 B gz over the cap for `x.tickFormat`, the tick
    // text apart from the readout's (expression cycle 14 contract).
    // 128800 -> 129000 (Issue 2573): 128904 B measured, +~104 B gz over the cap for the single-series stack's
    // inside value and the captions placed again around a value label that landed on one, the kit fixes of
    // expression cycle 15.
    // 129000 -> 132100 (Issue 2602): 131978 B measured, +~3.1 KB gz for the label-width table the engine now
    // measures its text with on the server and in the browser alike, so the server picture's gutters are the
    // hydrated ones (Astro matrix) and a late webfont no longer re-lays the plot.
    // 132100 -> 134000 (Issue 2680): 133930 B measured, +~1.9 KB gz over the cap for the bar values kept at 390 and
    // the captions kept off bars and dots, the dots' sideways step, the chip dropped over a tick and the ink-step
    // bars' recede, the kit fixes of expression cycle 16.
    // 134000 -> 134200 (Issue 2696): 134090 B measured, +~90 B gz over the cap for the surface backing under an end
    // label another line runs through, a series the `endLabels` naming leaves no legend to name.
    // 134200 -> 134700 (Issue 2716): 134553 B measured, +~460 B gz over the cap for the card-colored backing under a value label a rule crosses, the clamp caret cut in the card's color on a bar, and the ink-step bars' stronger recede and rise, the kit fixes of expression cycle 17.
    // 134700 -> 135100 (Issue 2784): 135017 B measured, +~320 B gz over the cap for the stacked panes' shared y gutter, the tick rows a bar value keeps off and the focused band label that keeps its neighbours, the kit fixes of expression cycle 18.
    // 135100 -> 135300 (Issue 2784): 135262 B measured, +~160 B gz over the cap for the band label measured as the engine measures it (chip bold, tick regular) in place of a shrunk estimate that Linux Chrome's wider glyphs defeated.
    // 135300 -> 135400 (Issue 2889): 135349 B measured, +~90 B gz over master (135262) for the zone caption that slides along a zone full of bars (n96's aperture, ISO and shutter cards lost the caption their focal card kept).
    // 135400 -> 136800 (Issue 2828): 136702 B measured, +~1.25 KB gz over master (135349) for `y.scale: 'log'`: the log scale and decade ticks, the dev errors and the production skip, the decade-space label placement and the pixel maps in values.
    // 136800 -> 137600 (Issue 2882): 137464 B measured, +~760 B gz over master (136702) for the bar values raised over their bar with a leader or put beside an edge bar, the minimum height of a thin bar, the ink-step dim in the bar's own paint, the line value that names its series and the band chip's air, the kit fixes of expression cycle 19.
    // 137600 -> 139400 (Issue 2911): 139280 B measured, +~1.8 KB gz over master (137464) for the end-label gutter a
    // point scale keeps right of the last points (scale room, planner anchor, measured width), the ring and leader
    // of a page label in a crowded cloud with the plate under a label that lies over dots, and the Retry word read
    // from `home.retry` (the message table joins the chart closure).
    // 139400 -> 140400 (Issue 2883): 140242 B measured, +~1.0 KB gz over master (139280) for the segment value label (`valuesAt: 'segment'`)
    // placed inside its own segment of a stack, fitted like a clamped stack, and the stack-aware `y.domain` extent
    // (expression cycle 19 contract).
    // 140400 -> 140500 (trial 2 kit defects): 140476 B measured, +~80 B gz over master (140242) for the room under the longest negative bar that keeps its value label outside it (compile.ts roomForValues) and height 'fill' on Heatmap.
    // 140500 -> 141300 (Issue 3211): 141258 B measured, +~780 B gz over master (140476) for the phone's one inset: the y tick labels inside the plot, the edge anchor of an x label, `ChartCard bleed`, the end labels of the narrow class and the legend's coarse row gap.
    // 141300 -> 145600 (Issue 3300): 145508 B measured, +~3.9 KB gz over master (141258) for the rich tooltip (its
    // body, the change since the start or the day before, the reference reading, the status word, the followed
    // readout), the line colored by a second value with its gradient and ramp key, the log right axis, the dated
    // events with their rules, dots and tooltip rows (captions dropped on a phone), the named extremes kept inside the plot and the floating bar a waterfall stands on.
    // 145600 -> 146900 (Issue 3615, reach-series): 146814 B measured, +~1.2 KB gz over master (145508) for the band
    // series (its area, low edge in the domain, "low to high" row), the custom series' draw with its focus ink, the
    // per-datum paint of dots and bars with its state keys, the axes switch, the right y axis and the strong axis tick.
    // 146900 -> 148000 (Issue 3632): 147931 B measured, +~1.1 KB gz over master (146814) for the focus a host subscribes to itself
    // (`core/focus-handle`): the handle over the page's scope and its live region.
    // 148000 -> 149200 (Issue 3614): 149140 B measured, +~1.1 KB gz over master (147931): the sparkline's comparison line, threshold, breach dots, shared focus and the pool rule that keeps its last value.
    // 149200 -> 149400 (Issue 3921): 149307 B measured, +160 B gz over master (149147) for d3-scale 4.0.3. The engine pins 4.0.2
    // exactly, so the build now holds both copies: basalt's `scaleLog` from 4.0.3, the engine's `scaleBand` from 4.0.2.
    // 149400 -> 149600 (Issue 3946): 149424 B measured; the format door's `digits`, `signed` and `list` (Issue 3946).
    // 149600 -> 150200 (Issue 4032): +~580 B gz over master for the inside y labels' strike test and their caption
    // claims, the right axis' hover label (`core/right-pin`) and the pinned refLine spot.
    // 150200 -> 162400 (Issue 3788, reach-canvas): +~12 KB gz over master. 8.4 KB is the engine's canvas painter, a lazy
    // chunk loaded only when a chart takes the canvas path (this row sums every chunk); the rest is static: the loader
    // and mark wrapper (`charts/canvas.ts`), the line envelope (`thinLine`), the token read (`core/resolved-tokens`), the
    // tooltip note row and the engine's mark-state module, now a chunk the entry shares with the painter.
    // 163500 -> 163600 (Issue 4068): 163594 B measured, +~120 B gz over master (163470): the inside y labels handed to
    // the extremes captions, so a caption level with one starts right of it.
    // 163600 -> 163700 (Issue 4250): 163601 B measured in CI, +~7 B gz for the chart card printing its phase only when the
    // page passes one, the error dot and the range navigator's end handle room.
    // 163700 -> 164800 (Issue 4313): 164463 B measured, +~860 B gz over master (163601) for the series-file ramp, the
    // data-extent line domain, the backing under a caption forced over a mark, the shortened band names, the held-run
    // band of a sparkline and the end labels' minimum plot.
    // 164800 -> 165000 (Issue 4313): 164808 B measured in CI; the band names are measured as the engine measures a centred tick.
    // 165000 -> 165300 (Issue 4489): 165205 B measured; the tooltip's one spoken sentence (`core/tooltip-said`) and the
    // left-edge anchor of a category label.
    // 165300 -> 165400 (Issue 4531): 165302 B measured in CI; a chart with a focus enters at its oldest point on ArrowLeft, as the
    // engine's own keyboard does.
    ceiling: 165400,
    measure: () => measureSource(THREE_KIND),
  },
]
