/**
 * The Viz family of tokens-visual 3.2 (`line dim-bar grid crosshair chart-1..5 seq-1..5`), derived
 * from the same config as the rest of `tokens.css`, and the gates that stop a retune from shipping an
 * unreadable ramp. `deriveV3` calls {@link deriveChartVars} with its seed; `gates.ts` runs
 * {@link chartPairs} with every other pair, so the emitter refuses a failing config with the gate,
 * the scheme and the ratio.
 *
 * - `chart-1` is the brand fill. `chart-2..5` take orange, red, teal and green as their first choice,
 *   each from a literal muted pair (Tableau 10, calmer in dark) while that pair clears 3:1 on this
 *   config's canvas and inset and sits {@link CHART_CVD_ADJACENT_MIN} from the series before it.
 *   Otherwise the family is re-lit off the fill band, per scheme, until it clears 3:1 and sits
 *   {@link CHART_CVD_MIN} apart from every earlier series under protanopia and deuteranopia. A family
 *   within {@link CHART_HUE_GAP} degrees of the seed or of an earlier series is skipped, so an orange
 *   accent never gets an orange `chart-2` told apart by lightness alone. The gate tests neighbours
 *   only ({@link CHART_CVD_ADJACENT_MIN}).
 * - `seq-1..5` share the seed hue and run pale-to-strong: falling lightness in light, rising in dark.
 * - `dim-bar` sits under the "now" mark: quieter than the line, >= 2.0 on inset (tokens-visual 3.2;
 *   the highlighted bar is the 3:1 mark).
 * - `grid` and `crosshair` are ink alphas (`INK_MIX_PCT` in `derive.ts`, mixed by `table.ts`), so
 *   they carry no hex and need no gate here.
 *
 * Pure and leaf: values from `hct`/`oklab` only, so `derive.ts` and `gates.ts` can both import it.
 * `derive.ts` keeps `COLOR_NAMES_V3` a literal (a computed module constant survives tree-shaking);
 * `chart-vars.test.ts` pins {@link VIZ_COLOR_NAMES} against it.
 */
import type { ColorPair } from './core'
import type { ColorNameV3, DerivedV3, FillFamily } from './derive'
import type { GateScheme, PairRow } from './gates'
import { contrastRatio, hctToHex } from './hct'
import { deltaEOkCvd, hexToOklab } from './oklab'

type Side = 'light' | 'dark'
const SIDES: readonly Side[] = ['light', 'dark']

/** The opaque Viz roles, in table order: each is a `{ light, dark }` hex pair. */
export const VIZ_COLOR_NAMES = [
  'line',
  'dim-bar',
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4',
  'chart-5',
  'seq-1',
  'seq-2',
  'seq-3',
  'seq-4',
  'seq-5',
] as const
export type VizColorName = (typeof VIZ_COLOR_NAMES)[number]

/** Floor for every data mark (`line`, `chart-N`, `seq-5`): WCAG 1.4.11 non-text. */
export const CHART_MARK_MIN = 3
/** A dim bar is context, not the mark: tokens-visual 3.2 sets it at 2.0 on inset. */
export const DIM_BAR_MIN = 2
/** seq-1 on the dark inset (static-framework-free F-S5): the pale end must still read. */
export const SEQ_PALE_MIN = 1.3
/** Lightness step between adjacent seq steps, OKLab L (static-framework-free row 10). */
export const SEQ_STEP_MIN = 0.05
/** Worst-of-protan/deutan OKLab ΔE×100 the tone search of a derived family aims for against every
 * earlier series: 2.x `series-palette`'s `CVD_ADJACENT_MIN` (the token layer imports nothing from
 * `guard`, so the value is restated). */
export const CHART_CVD_MIN = 8
/** Worst-of-protan/deutan OKLab ΔE×100 the gate holds between neighbouring series (chart-N and
 * chart-N+1): the picked muted pairs sit 5.5 and up apart, so charts keep direct labels and the
 * legend. */
export const CHART_CVD_ADJACENT_MIN = 5
/** Minimum HCT hue distance between two chart series, and between a series and the seed. */
export const CHART_HUE_GAP = 30

/** Preference order for `chart-2..5`: the four picked families first, then the other chromatic
 * fills. Gray is not a series color and violet repeats grape's hue. */
const CHART_FAMILY_ORDER = [
  'orange',
  'red',
  'teal',
  'green',
  'grape',
  'yellow',
  'cyan',
  'indigo',
  'pink',
  'lime',
] as const satisfies readonly FillFamily[]
/** The owner's series colors (Tableau 10, muted, dark calmer than light): a family listed here
 * takes its pair verbatim where it passes, whatever the vibrancy. Light orange and teal sit one tone
 * under Tableau's so they clear 3:1 on the inset. Dark teal is Tableau's own, a lightness step over
 * dark green: at one lightness a 6 px dot did not tell the two apart. */
const SERIES_PICK: Partial<Record<FillFamily, ColorPair>> = {
  orange: { light: '#ca6e00', dark: '#ca864d' },
  red: { light: '#e15759', dark: '#cb6c69' },
  teal: { light: '#50918c', dark: '#76b7b2' },
  green: { light: '#509846', dark: '#6b9c64' },
}
// Tone offsets off the fill band, nearest first: a series moves only as far as separation needs.
const CHART_TONE_OFFSETS: readonly number[] = [
  0, 2, -2, 4, -4, 6, -6, 8, -8, 10, -10, 12, -12, 14, -14, 16, -16, 18, -18, 20, -20, 22, -22, 24,
  -24, 26, -26, 28, -28,
]

const SEQ_TONE: Record<Side, readonly number[]> = {
  light: [90, 78, 66, 54, 42],
  dark: [28, 38, 50, 64, 78],
}
const SEQ_CHROMA_SHARE = [0.3, 0.5, 0.7, 0.85, 1] as const
const LINE_TONE: Record<Side, number> = { light: 50, dark: 62 }
const DIM_BAR_TONE: Record<Side, number> = { light: 68, dark: 38 }

/** What the Viz roles are derived from: `deriveV3`'s seed, already resolved. */
export type ChartSeed = {
  /** HCT hue of the accent seed. */
  hue: number
  /** The brand fill's chroma at this vibrancy; seq-5 carries all of it. */
  fillChroma: number
  /** The fill band tone (white label at 4.5:1). */
  bandTone: number
  /** The 2.x vibrancy chroma multiplier (`0.72 x 1.2^vibrancy`): chart-2..5 are the 2.x fills. */
  mult: number
  /** The 2.x neutral preset's hue and chroma: `line` and `dim-bar` are neutral. */
  neutral: { hue: number; chroma: number }
  /** `chart-1`. */
  brandFill: ColorPair
  /** Floor of every data mark on canvas and inset: {@link CHART_MARK_MIN}, more under increased contrast. */
  markMin: number
  /** The surfaces a mark is gated on. */
  surfaces: Record<Side, { canvas: string; inset: string }>
  /** A 2.x categorical fill: its baked hue and band-clamped chroma. */
  fill: (family: FillFamily) => { hue: number; chroma: number }
}

const hueGap = (a: number, b: number): number => {
  const d = Math.abs(a - b) % 360
  return Math.min(d, 360 - d)
}

/** Worst of the two dichromacies; the separation every chart pair is gated on. */
export function cvdSeparation(a: string, b: string): number {
  return Math.min(deltaEOkCvd(a, b, 'protan'), deltaEOkCvd(a, b, 'deutan'))
}

type Candidate = { family: FillFamily; hue: number; pair: ColorPair; score: number }

const clearsMark = (seed: ChartSeed, side: Side, hex: string): boolean => {
  const { canvas, inset } = seed.surfaces[side]
  return Math.min(contrastRatio(hex, canvas), contrastRatio(hex, inset)) >= seed.markMin
}

/** Whether a literal pair holds on this config: the mark floor, and apart from the last series. */
function pickHolds(seed: ChartSeed, pair: ColorPair, last: ColorPair): boolean {
  return SIDES.every(
    (side) =>
      clearsMark(seed, side, pair[side]) &&
      cvdSeparation(pair[side], last[side]) >= CHART_CVD_ADJACENT_MIN,
  )
}

/** One family for both schemes: its picked pair where it holds, else re-lit to the nearest legal
 * tone that separates from `placed`. */
function relight(
  seed: ChartSeed,
  family: FillFamily,
  placed: readonly ColorPair[],
): Candidate | null {
  const { hue, chroma } = seed.fill(family)
  const picked = SERIES_PICK[family]
  if (picked && pickHolds(seed, picked, placed[placed.length - 1]!))
    return { family, hue, pair: picked, score: CHART_CVD_MIN }
  const pair = {} as ColorPair
  let score = Infinity
  for (const side of SIDES) {
    let best: { hex: string; sep: number } | null = null
    for (const offset of CHART_TONE_OFFSETS) {
      const hex = hctToHex({
        hue,
        chroma: chroma * seed.mult,
        tone: seed.bandTone + offset,
      })
      if (!clearsMark(seed, side, hex)) continue
      const sep = Math.min(...placed.map((p) => cvdSeparation(hex, p[side])))
      if (best === null || sep > best.sep) best = { hex, sep }
      if (sep >= CHART_CVD_MIN) break
    }
    if (best === null) return null
    pair[side] = best.hex
    score = Math.min(score, best.sep)
  }
  return { family, hue, pair, score }
}

/** chart-1..5: the brand fill, then four families placed in order (module doc). */
function deriveCategorical(seed: ChartSeed): ColorPair[] {
  const placed: ColorPair[] = [seed.brandFill]
  const hues: number[] = [seed.hue]
  const used = new Set<FillFamily>()
  for (let slot = 0; slot < 4; slot++) {
    const first = CHART_FAMILY_ORDER[slot]!
    let best: Candidate | null = null
    for (const family of [first, ...CHART_FAMILY_ORDER.filter((f) => f !== first)]) {
      if (used.has(family)) continue
      if (hues.some((h) => hueGap(h, seed.fill(family).hue) < CHART_HUE_GAP)) continue
      const candidate = relight(seed, family, placed)
      if (candidate === null) continue
      if (best === null || candidate.score > best.score) best = candidate
      if (candidate.score >= CHART_CVD_MIN) break
    }
    // Every family excluded or out of contrast: unreachable for a seed that passes the brand gates.
    if (best === null) throw new Error(`chart-${slot + 2}: no fill family clears the mark floor`)
    used.add(best.family)
    placed.push(best.pair)
    hues.push(best.hue)
  }
  return placed
}

/** Whether neighbours of `chart-1..5` stay {@link CHART_CVD_ADJACENT_MIN} apart in one scheme. */
export function separates(vars: Record<VizColorName, ColorPair>, side: Side): boolean {
  const series = ([1, 2, 3, 4, 5] as const).map((n) => vars[`chart-${n}`][side])
  return series.slice(1).every((b, i) => cvdSeparation(series[i]!, b) >= CHART_CVD_ADJACENT_MIN)
}

/**
 * The opaque Viz roles for one seed. Pure and deterministic; it never validates (that is
 * {@link chartPairs}), so a failing seed still derives and the emitter names the gate.
 */
export function deriveChartVars(seed: ChartSeed): Record<VizColorName, ColorPair> {
  const pair = (make: (side: Side) => string): ColorPair => ({
    light: make('light'),
    dark: make('dark'),
  })
  const neutral = (tone: number): string =>
    hctToHex({ hue: seed.neutral.hue, chroma: seed.neutral.chroma, tone })

  const out = {} as Record<VizColorName, ColorPair>
  out.line = pair((side) => {
    const step = side === 'light' ? -1 : 1
    let tone = LINE_TONE[side]
    while (tone > 0 && tone < 100 && !clearsMark(seed, side, neutral(tone))) tone += step
    return neutral(tone)
  })
  out['dim-bar'] = pair((side) => neutral(DIM_BAR_TONE[side]))
  deriveCategorical(seed).forEach((p, i) => {
    out[`chart-${i + 1}` as VizColorName] = p
  })
  SEQ_CHROMA_SHARE.forEach((share, i) => {
    out[`seq-${i + 1}` as VizColorName] = pair((side) =>
      hctToHex({ hue: seed.hue, chroma: seed.fillChroma * share, tone: SEQ_TONE[side][i]! }),
    )
  })
  return out
}

/** The Viz pairs of a derived palette: the read seam for the JSON emit and the tests. */
export function chartVars(derived: DerivedV3): Record<VizColorName, ColorPair> {
  return Object.fromEntries(VIZ_COLOR_NAMES.map((n) => [n, derived.colors[n]])) as Record<
    VizColorName,
    ColorPair
  >
}

// ── Gates ──────────────────────────────────────────────────────────────────────────────────────

const FIX_FILL = 'Raise --vibrancy or pick another hue.'
const FIX_HUE = 'Pick another hue.'
const FIX_RAMP = 'The ramp is table data: edit the tone or share in chart-vars.ts.'

const hex = (d: DerivedV3, name: ColorNameV3, s: GateScheme): string => d.colors[name][s]

function mark(fg: VizColorName, bg: 'canvas' | 'inset', min: number, fix: string): PairRow {
  return {
    gate: `${fg}-on-${bg}`,
    surface: bg,
    min,
    digits: 2,
    fix,
    measure: (d, s) => contrastRatio(hex(d, fg, s), hex(d, bg, s)),
  }
}

/** Every Viz gate; `gates.ts` appends them to PAIRS. A function, not a module constant, so the
 * rows are built only where gates run, never in a bundle that only derives. */
export function chartPairs(markMin: number = CHART_MARK_MIN): PairRow[] {
  const rows: PairRow[] = []
  const charts = [1, 2, 3, 4, 5].map((n) => `chart-${n}` as VizColorName)
  for (const bg of ['canvas', 'inset'] as const) {
    rows.push(mark('line', bg, markMin, FIX_RAMP))
    for (const c of charts) rows.push(mark(c, bg, markMin, FIX_FILL))
    rows.push(mark('seq-5', bg, markMin, FIX_RAMP))
  }
  rows.push(mark('dim-bar', 'inset', DIM_BAR_MIN, FIX_RAMP))
  // Light seq-1 is the pale end of the ramp by design and is not a pair.
  rows.push({ ...mark('seq-1', 'inset', SEQ_PALE_MIN, FIX_RAMP), only: 'dark' })

  // Lightness falls with value in light and rises in dark, by at least a step.
  for (let n = 1; n < 5; n++) {
    const lo = `seq-${n}` as VizColorName
    const hi = `seq-${n + 1}` as VizColorName
    rows.push({
      gate: `${hi}-step`,
      surface: lo,
      min: SEQ_STEP_MIN,
      digits: 3,
      fix: FIX_RAMP,
      measure: (d, s) =>
        (s === 'light' ? -1 : 1) * (hexToOklab(hex(d, hi, s)).L - hexToOklab(hex(d, lo, s)).L),
    })
  }

  for (let i = 1; i < charts.length; i++) {
    const a = charts[i - 1]!
    const b = charts[i]!
    rows.push({
      gate: `${a}-cvd-${b}`,
      surface: b,
      min: CHART_CVD_ADJACENT_MIN,
      digits: 2,
      fix: FIX_HUE,
      measure: (d, s) => cvdSeparation(hex(d, a, s), hex(d, b, s)),
    })
  }
  return rows
}
