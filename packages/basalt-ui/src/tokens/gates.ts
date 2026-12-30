/**
 * The v3 contrast gates (docs/v3/ARCHITECTURE.md section 5 "Gates", tokens-visual 3.3-3.5): PAIRS is
 * the table of foreground-on-background rows, `checkGates` measures every row in both schemes, and a
 * failure names the gate, the scheme, the ratio and the fix. `emit.ts` refuses a failing config
 * rather than shipping a silent bad accent.
 *
 * Gates read the derived hex, not the CSS: an alpha role is composited over its surface with the
 * same per-channel mix `color-mix(in srgb, ink N%, transparent)` paints.
 */
import { chartPairs } from './chart-vars'
import {
  contrastFloors,
  INK_MIX_PCT,
  mixHex,
  STATUS_BACKGROUND_LABELS,
  statusBackgrounds,
} from './derive'
import type { ColorNameV3, ContrastV3, DerivedV3, SurfacesV3 } from './derive'
import { contrastRatio, hexToHct } from './hct'
import { hexToOklab } from './oklab'

export type GateScheme = 'light' | 'dark'
const SCHEMES: readonly GateScheme[] = ['light', 'dark']

type Surface = 'canvas' | 'inset' | 'field' | 'card' | 'card-face' | 'raised'

export type PairRow = {
  /** `<role>-on-<surface>`, the word a failure leads with. */
  readonly gate: string
  /** What the gate is measured against: a surface or composite name. */
  readonly surface: string
  readonly min: number
  /** Decimals when printing the measured value (the floor prints with one, or three for a step). */
  readonly digits: number
  readonly fix: string
  /** A `*-foreground` role painted on its fill (d33). */
  readonly foreground?: true
  /** Gated in this scheme only; both when absent. */
  readonly only?: GateScheme
  readonly measure: (derived: DerivedV3, scheme: GateScheme) => number
}

export type GateFailure = {
  readonly gate: string
  readonly scheme: GateScheme
  readonly surface: string
  readonly value: number
  readonly min: number
  readonly message: string
}

const FIX_FILL = 'Raise --vibrancy or pick another hue.'
const FIX_NEUTRAL = 'Pick another --neutral.'

const SHORT: Partial<Record<ColorNameV3, string>> = {
  'brand-fill': 'fill',
  'ink-muted': 'muted',
  'ink-faint': 'faint',
}
const short = (name: ColorNameV3): string => SHORT[name] ?? name

const hex = (derived: DerivedV3, name: ColorNameV3, scheme: GateScheme): string =>
  derived.colors[name][scheme]

const surfaces = (derived: DerivedV3, scheme: GateScheme): Record<Surface, string> => ({
  canvas: hex(derived, 'canvas', scheme),
  inset: hex(derived, 'inset', scheme),
  field: hex(derived, 'field', scheme),
  card: hex(derived, 'card', scheme),
  'card-face': hex(derived, 'card-face', scheme),
  raised: hex(derived, 'raised', scheme),
})

function contrast(fg: ColorNameV3, bg: Surface | ColorNameV3, min: number, fix: string): PairRow {
  return {
    gate: `${short(fg)}-on-${short(bg)}`,
    surface: bg,
    min,
    digits: 2,
    fix,
    measure: (d, s) => contrastRatio(hex(d, fg, s), hex(d, bg, s)),
  }
}

/** A dark step: `over` is lighter than `under` by at least 1.04 to 1; a darker one reads under 1. */
function lift(gate: string, over: ColorNameV3, under: Surface): PairRow {
  return {
    gate,
    surface: under,
    min: 1.04,
    digits: 3,
    fix: FIX_NEUTRAL,
    only: 'dark',
    measure: (d, s) => {
      const [a, b] = [hex(d, over, s), hex(d, under, s)]
      const ratio = contrastRatio(a, b)
      return hexToOklab(a).L > hexToOklab(b).L ? ratio : 1 / ratio
    },
  }
}

/** An alpha line on a surface: the ink at its share, composited, against what it sits on. */
function line(role: 'hairline' | 'input', bg: Surface, min: number): PairRow {
  return {
    gate: `${role}-on-${bg}`,
    surface: bg,
    min,
    digits: 2,
    fix: `Raise INK_MIX_PCT.${role} in derive.ts.`,
    measure: (d, s) => {
      const base = hex(d, bg, s)
      return contrastRatio(mixHex(base, hex(d, 'ink', s), d.mix[role][s] / 100), base)
    },
  }
}

/** Every gate of a contrast level, once, the Viz rows from `chart-vars.ts` last. A row applies to both schemes. */
export function buildPairs(level: ContrastV3, surfaceSet: SurfacesV3 = 'default'): PairRow[] {
  const floors = contrastFloors(level)
  const rows: PairRow[] = []
  const text: readonly Surface[] = ['canvas', 'inset', 'field', 'card', 'card-face']

  // Inks and brand ink >= the text floor on canvas, inset, field, card, card face; faint is not gated on raised (a control
  // surface, not a text one).
  for (const fg of ['ink', 'ink-muted', 'ink-faint', 'brand'] as const)
    for (const bg of text) rows.push(contrast(fg, bg, floors.text, FIX_NEUTRAL))
  for (const fg of ['ink', 'ink-muted'] as const)
    rows.push(contrast(fg, 'raised', floors.text, FIX_NEUTRAL))

  // Increased contrast holds the tertiary and the brand ink on the control surface too.
  if (level === 'more')
    for (const fg of ['ink-faint', 'brand'] as const)
      rows.push(contrast(fg, 'raised', floors.text, FIX_NEUTRAL))

  // The brand ink also paints the selected wash (an accent Badge, an active row), over canvas, inset
  // and card: the ink at INK_MIX_PCT.selected over the surface, composited as the CSS paints it. The
  // neutral inks are gated on it in increased contrast only.
  const washed: readonly ColorNameV3[] =
    level === 'more' ? ['brand', 'ink', 'ink-muted', 'ink-faint'] : ['brand']
  for (const fg of washed)
    for (const bg of ['canvas', 'inset', 'card', 'card-face'] as const)
      rows.push({
        gate: `${short(fg)}-on-selected-${bg}`,
        surface: `selected-${bg}`,
        min: floors.text,
        digits: 2,
        fix: FIX_FILL,
        measure: (d, s) =>
          contrastRatio(
            hex(d, fg, s),
            mixHex(surfaces(d, s)[bg], hex(d, 'ink', s), INK_MIX_PCT.selected[s] / 100),
          ),
      })

  // The fill is legal on canvas and inset only: on the dark card it is 2.61 by design, so it is not a pair.
  for (const bg of ['canvas', 'inset'] as const)
    rows.push(contrast('brand-fill', bg, floors.mark, FIX_FILL))

  // Foreground is a paired token (d33): the label is measured against the fill it sits on.
  rows.push({ ...contrast('on-brand', 'brand-fill', floors.text, FIX_FILL), foreground: true })
  rows.push({
    gate: 'primary-foreground-on-primary',
    surface: 'ink',
    min: floors.text,
    digits: 2,
    fix: FIX_NEUTRAL,
    foreground: true,
    measure: (d, s) => contrastRatio(hex(d, 'canvas', s), hex(d, 'ink', s)),
  })

  // Status inks on every surface, the row mixes and their own tint.
  for (const tone of ['good', 'warn', 'bad', 'info'] as const)
    for (const label of STATUS_BACKGROUND_LABELS)
      rows.push({
        gate: `${tone}-on-${label}`,
        surface: label,
        min: floors.text,
        digits: 2,
        fix: FIX_NEUTRAL,
        measure: (d, s) => {
          const ink = hex(d, tone, s)
          const bg = statusBackgrounds({
            side: s,
            surfaces: surfaces(d, s),
            ink: hex(d, 'ink', s),
            tone: ink,
            tint: d.tint[s],
          }).find((b) => b.surface === label)
          return contrastRatio(ink, bg!.hex)
        },
      })

  // Muted reads as secondary only a clear step below ink. Increased contrast solves muted up to 7:1,
  // toward ink, so the step holds at the standard level.
  if (level === 'standard')
    rows.push({
      gate: 'ink-step',
      surface: 'ink',
      min: 12,
      digits: 2,
      fix: 'Move muted away from ink in INK_TONE (derive.ts).',
      measure: (d, s) =>
        Math.abs(hexToHct(hex(d, 'ink', s)).tone - hexToHct(hex(d, 'ink-muted', s)).tone),
    })

  // The input boundary is waived from the 3:1 gate by the owner (2026-12-16, Issue 7364): ink at 20%
  // in both schemes, the softer line he picked on /lab/palette. It measures 1.46 to 1.48:1 light and
  // 1.72 to 1.77:1 dark on the six surfaces (the S3 spike's 3:1 bar, docs/v3/spikes/token-surfaces.md).
  // No field fill carries it. The focus ring is not waived. The waiver is for the standard level only.
  const { input } = floors
  if (input !== null)
    for (const bg of [...text, 'raised'] as const) rows.push(line('input', bg, input))

  // The surface ladder in OKLCH L, signed so the order holds too: the shell surface (card), then the
  // card face on it, then the inset in the card (Issue 5016). Light has 2.5 tones from the surface to
  // the canvas, so its steps are the smaller ones.
  for (const [gate, over, under, scheme, min] of [
    ['face-step', 'card', 'card-face', 'dark', 0.018],
    ['face-step', 'card', 'card-face', 'light', 0.0085],
    ['card-step', 'card-face', 'inset', 'dark', 0.028],
    // The light floor covers the inset held at the canvas (`deriveV3`, the lowest vibrancies).
    ['card-step', 'card-face', 'inset', 'light', 0.0105],
  ] as const) {
    // A bright or deep card is the page's own color, so it has no face step to hold. The dark well of
    // `deep` is lighter than its page: the lift rows below hold it.
    if (surfaceSet !== 'default' && gate === 'face-step') continue
    if (surfaceSet === 'deep' && gate === 'card-step' && scheme === 'dark') continue
    rows.push({
      gate: `${gate}-${scheme}`,
      surface: under,
      min,
      digits: 3,
      fix: FIX_NEUTRAL,
      only: scheme,
      measure: (d, s) => hexToOklab(hex(d, over, s)).L - hexToOklab(hex(d, under, s)).L,
    })
  }

  // Bright surfaces promise three planes a reader sees apart: frame, page and well. `deep` holds the
  // same in light.
  if (surfaceSet !== 'default') {
    const only = surfaceSet === 'deep' ? ({ only: 'light' } as const) : {}
    rows.push({ ...contrast('card', 'canvas', 1.12, FIX_NEUTRAL), gate: 'page-on-frame', ...only })
    rows.push({ ...contrast('inset', 'card', 1.1, FIX_NEUTRAL), gate: 'well-on-page', ...only })
  }

  // The dark ladder of `deep`: frame, page, well and raised card, each a step lighter than the last,
  // and the chart colors on the two planes the mark rows of `chartPairs` do not cover.
  if (surfaceSet === 'deep') {
    rows.push(
      lift('page-on-frame', 'card', 'canvas'),
      lift('well-on-page', 'inset', 'card'),
      lift('raised-on-well', 'raised', 'inset'),
    )
    for (const fg of ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5'] as const)
      for (const bg of ['card', 'raised'] as const)
        rows.push({ ...contrast(fg, bg, floors.mark, FIX_FILL), only: 'dark' })
  }

  // The shell's two planes: the frame (canvas, under the rail) and the work surface (card) read as
  // two planes by lightness alone, before any hairline. Measured .023 light and .040 dark across the
  // four neutral families.
  for (const [scheme, min] of [
    ['dark', 0.035],
    ['light', 0.02],
  ] as const)
    rows.push({
      gate: `plane-step-${scheme}`,
      surface: 'canvas',
      min,
      digits: 3,
      fix: FIX_NEUTRAL,
      only: scheme,
      measure: (d, s) =>
        Math.abs(hexToOklab(hex(d, 'canvas', s)).L - hexToOklab(hex(d, 'card', s)).L),
    })

  // The hairline on both planes: the card ring and the panel's edge on the surface, the surface's own
  // edge on the frame. The divider floor (1.15:1, DESIGN-SPEC section 5).
  for (const bg of ['card', 'card-face', 'canvas'] as const)
    rows.push(line('hairline', bg, floors.hairline))
  return [...rows, ...chartPairs(floors.mark)]
}

/** The gates of the standard level. */
export const PAIRS: readonly PairRow[] = buildPairs('standard')

function format(value: number, digits: number): string {
  const scale = 10 ** digits
  // Floor, so a failing 2.996 never prints as the 3.0 it missed.
  return (Math.floor(value * scale) / scale).toFixed(digits)
}

function failureMessage(row: PairRow, scheme: GateScheme, value: number, accent: string): string {
  return `${row.gate} ${scheme} ${format(value, row.digits)} < ${row.min.toFixed(row.digits === 3 ? 3 : 1)} for --accent ${accent}. ${row.fix}`
}

/** Ink must lead the canvas in the scheme's direction: dark text on light, light on dark. */
function polarityFailures(derived: DerivedV3): GateFailure[] {
  const failures: GateFailure[] = []
  for (const scheme of SCHEMES) {
    const sign = scheme === 'light' ? -1 : 1
    const l = (name: ColorNameV3): number => hexToOklab(hex(derived, name, scheme)).L
    const lead = sign * (l('ink') - l('canvas'))
    if (lead <= 0) {
      const message = `polarity ${scheme} ink ${lead.toFixed(3)} <= 0 for --accent ${derived.accent}. ${FIX_NEUTRAL}`
      failures.push({ gate: 'polarity', scheme, surface: 'canvas', value: lead, min: 0, message })
    }
  }
  return failures
}

/** Measure every gate of the palette's own contrast level; the list is empty when the config is shippable. */
export function checkGates(derived: DerivedV3): GateFailure[] {
  const failures: GateFailure[] = []
  const pairs =
    derived.contrast === 'more' || derived.surfaces !== 'default'
      ? buildPairs(derived.contrast, derived.surfaces)
      : PAIRS
  for (const row of pairs)
    for (const scheme of row.only ? [row.only] : SCHEMES) {
      const value = row.measure(derived, scheme)
      if (value >= row.min) continue
      failures.push({
        gate: row.gate,
        scheme,
        surface: row.surface,
        value,
        min: row.min,
        message: failureMessage(row, scheme, value, derived.accent),
      })
    }
  return [...failures, ...polarityFailures(derived)]
}

export class GateError extends Error {
  readonly failures: readonly GateFailure[]
  constructor(failures: readonly GateFailure[]) {
    super(failures.map((f) => f.message).join('\n'))
    this.name = 'GateError'
    this.failures = failures
  }
}

/** @throws GateError naming every failing gate; the emitter's refusal. */
export function assertGates(derived: DerivedV3): void {
  const failures = checkGates(derived)
  if (failures.length > 0) throw new GateError(failures)
}
