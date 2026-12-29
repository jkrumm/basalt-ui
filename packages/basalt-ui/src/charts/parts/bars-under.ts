/**
 * A bar series with `under: true` hangs below the zero line: its values stay positive in the data and
 * in every text, and only the drawing takes them negated. Pure; `CartesianPlot` reads its props through
 * it, so the marks, the tooltip, the data table, the summary and the value labels agree.
 */
import type { Series, YConfig } from '../contract'

const flip = (v: number | null): number | null => (v === null ? null : 0 - v)

/**
 * The series with every `under` bar drawn downwards and read as its own magnitude. It takes a format
 * of its own (the axis' where it sets none): the data table and the summary read the series', not the axis'.
 */
function mirrored<D>(s: Series<D>, axis: (v: number) => string): Series<D> {
  if (s.mark !== 'bar' || s.under !== true) return s
  const { y, status, values, compare, now } = s
  const format = s.format ?? axis
  return {
    ...s,
    y: (d) => flip(y(d)),
    format: (v: number, d: D) => format(Math.abs(v), d),
    ...(now !== undefined && { now: 0 - now }),
    ...(status !== undefined && { status: (v: number, d: D) => status(Math.abs(v), d) }),
    ...(typeof values === 'function' && { values: (v: number, d: D) => values(Math.abs(v), d) }),
    ...(compare !== undefined && {
      compare: { ...compare, y: (d: D) => flip(compare.y(d)) },
    }),
  }
}

/** The series with its values as given: what a computation over them (range, change, summary) reads. */
export function asGiven<D>(s: Series<D>): Series<D> {
  if (s.mark !== 'bar' || s.under !== true) return s
  const { y } = s
  return { ...s, y: (d) => flip(y(d)) }
}

export const hasUnder = <D>(series: readonly Series<D>[]): boolean =>
  series.some((s) => s.mark === 'bar' && s.under === true)

/**
 * The series and y axes as the chart draws them: unchanged without an `under` series. An axis that
 * holds one reads magnitudes on both sides of zero.
 */
export function mirrorUnder<D>(
  series: readonly Series<D>[],
  y: YConfig | undefined,
  y2: YConfig | undefined,
  number: (v: number) => string,
): { series: readonly Series<D>[]; y: YConfig | undefined; y2: YConfig | undefined } {
  if (!hasUnder(series)) return { series, y, y2 }
  const reads = (side: 'left' | 'right', cfg: YConfig | undefined): YConfig | undefined => {
    const mine = series.some(
      (s) => s.mark === 'bar' && s.under === true && (s.axis ?? 'left') === side,
    )
    if (!mine) return cfg
    const format = cfg?.format ?? number
    return { ...cfg, format: (v: number) => format(Math.abs(v)) }
  }
  const own = (s: Series<D>): Series<D> => {
    const cfg = (s.axis ?? 'left') === 'right' ? y2 : y
    const axis = cfg?.format ?? number
    if (s.mark === 'bar' && s.under === true) return mirrored(s, axis)
    // Sharing the axis with an `under` series must not cost another one its minus sign.
    return reads((s.axis ?? 'left') === 'right' ? 'right' : 'left', cfg) === cfg
      ? s
      : { ...s, format: s.format ?? axis }
  }
  return { series: series.map(own), y: reads('left', y), y2: reads('right', y2) }
}
