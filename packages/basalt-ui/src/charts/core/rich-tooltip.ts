/**
 * The rich tooltip as data: a series row may carry its change over the period, a muted reference
 * reading and a status beside its value. The rows stay the engine's (`label`, `value`, `color`), so a
 * chart without any of it keeps the engine's own body; one with any marks its definition rich and
 * the host renders the extra columns (`../tooltip-body.tsx`). Also the sequential status ramp a
 * `colorBy` line, its legend and its tooltip swatch share.
 */
import type { ChartTooltipRow as EngineTooltipRow } from '@tanstack/charts/types/core'
import type { Verdict } from '../../core/ports'
import { numberFormat } from '../../format/shared'
import { CV } from './theme'

/** Which way a value moved, for the arrow and the ink of its change. */
export type ChangeDirection = 'up' | 'down' | 'flat'

/** What a row reads besides its value. Every field is text or a tone: data, never markup. */
export type RowDetail = {
  change?: { text: string; direction: ChangeDirection } | undefined
  /** The muted second reading under the row (`7-day mean 81.9 kg`). */
  reference?: string | undefined
  status?: Verdict | undefined
}

/** An engine row with its detail. */
export type RichRow = EngineTooltipRow & { detail?: RowDetail }

const definitions = new WeakSet<object>()

/** Marks a compiled definition whose tooltip carries detail: its host renders the rich body. */
export function markRich<D extends object>(definition: D): D {
  definitions.add(definition)
  return definition
}

export const isRich = (definition: object): boolean => definitions.has(definition)

const PERCENT: Intl.NumberFormatOptions = {
  style: 'percent',
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
  signDisplay: 'exceptZero',
}

const MULTIPLE: Intl.NumberFormatOptions = { maximumSignificantDigits: 3 }

/**
 * The signed percent change from `base` to `value` (`+12.4%`, `−3.0%`, `0.0%`), a multiple past
 * tenfold (`×4,640`), written in `locale`; `undefined` when the base is zero or not finite, where a
 * percent says nothing.
 */
export function changeOf(value: number, base: number, locale?: string): RowDetail['change'] {
  if (!Number.isFinite(base) || !Number.isFinite(value) || base === 0) return undefined
  const ratio = (value - base) / Math.abs(base)
  const direction: ChangeDirection = ratio > 0.0005 ? 'up' : ratio < -0.0005 ? 'down' : 'flat'
  // Past tenfold a percent stops reading (`+464,272%`): the change is a multiple of the base.
  if (base > 0 && value / base >= 10)
    return { text: `\u00D7${numberFormat(locale, MULTIPLE).format(value / base)}`, direction }
  const text = numberFormat(locale, PERCENT).format(ratio).replace('-', '\u2212')
  return { text, direction }
}

/** Steps of the status ramp: a line takes one of these per point, so its gradient holds few stops. */
export const RAMP_LEVELS = 21

/**
 * A `colorBy` ramp as the compiler reads it: the status ramp by name, or the CSS colors of the
 * stops of a ramp from the series file, low end first.
 */
export type RampSpec = 'good-bad' | 'bad-good' | readonly string[]

/** Steps a series-file ramp takes between two neighbouring stops. */
const STEPS_PER_STOP = 8

/**
 * The status ramp at `t` (0 to 1, clamped): good, warn over the middle fifth, bad; reversed for
 * `bad-good`. The two halves blend in oklch, which keeps the chroma a green-to-amber blend loses in
 * oklab (the olive-brown the middle read as in the light scheme); the warn tone holds from 0.4 to
 * 0.6, so the middle of the ramp is the warn tone itself in both schemes. A ramp from the series file
 * (`stops`, two or more CSS colors, low end first) blends in oklab between neighbouring stops.
 */
export function rampColor(t: number, ramp: RampSpec = 'good-bad'): string {
  const clamped = Number.isFinite(t) ? Math.min(Math.max(t, 0), 1) : 0
  if (typeof ramp !== 'string') return stopsColor(clamped, ramp)
  const step = Math.round(clamped * (RAMP_LEVELS - 1))
  const at = ramp === 'good-bad' ? step : RAMP_LEVELS - 1 - step
  const last = RAMP_LEVELS - 1
  const hold = last * 0.4
  if (at <= 0) return CV.good
  if (at >= last) return CV.bad
  if (at >= hold && at <= last - hold) return CV.warn
  if (at < hold)
    return `color-mix(in oklch, ${CV.warn} ${Math.round((at / hold) * 100)}%, ${CV.good})`
  return `color-mix(in oklch, ${CV.bad} ${Math.round(((at - (last - hold)) / hold) * 100)}%, ${CV.warn})`
}

/** A series-file ramp at `t` (0 to 1): the stop it lands on, or the blend of the two it lies between. */
function stopsColor(t: number, stops: readonly string[]): string {
  const [first] = stops
  if (first === undefined) return CV.line
  if (stops.length === 1) return first
  const levels = Math.max(RAMP_LEVELS, (stops.length - 1) * STEPS_PER_STOP + 1)
  const position = (Math.round(t * (levels - 1)) / (levels - 1)) * (stops.length - 1)
  const from = Math.min(Math.floor(position), stops.length - 2)
  const share = position - from
  const low = stops[from] as string
  const high = stops[from + 1] as string
  if (share <= 0) return low
  if (share >= 1) return high
  return `color-mix(in oklab, ${high} ${Math.round(share * 100)}%, ${low})`
}

/** The ramp's anchors, low end first: the status ramp's three, or the series file's own stops. */
export const rampStops = (ramp: RampSpec = 'good-bad'): readonly string[] =>
  typeof ramp !== 'string'
    ? ramp
    : ramp === 'good-bad'
      ? [CV.good, CV.warn, CV.bad]
      : [CV.bad, CV.warn, CV.good]

/** The ramp as one CSS gradient, low end first: the legend's bar. */
export function rampGradientCss(ramp: RampSpec = 'good-bad'): string {
  return `linear-gradient(90deg, ${rampStops(ramp).join(', ')})`
}

/** Where a reading sits on `domain`, 0 to 1 (a flat domain reads 0). */
export function rampShare(value: number, [lo, hi]: readonly [number, number]): number {
  return hi === lo ? 0 : (value - lo) / (hi - lo)
}
