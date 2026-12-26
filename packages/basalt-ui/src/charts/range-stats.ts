/**
 * The figures of a marked stretch (`compare`), free of React: one series' change, percent and mean
 * over the data between two x values, both counted.
 */
export type RangeStats = {
  /** The first and last datum of the stretch. */
  from: Date
  to: Date
  /** The first and last value, gaps skipped; `null` where the stretch holds none. */
  start: number | null
  end: number | null
  /** Last value minus first; `null` where the stretch holds no value. */
  change: number | null
  mean: number | null
}

/** `null` where the stretch holds no datum. */
export function rangeStats<D>(
  data: readonly D[],
  x: (d: D) => Date,
  y: (d: D) => number | null,
  from: Date,
  to: Date,
): RangeStats | null {
  const inside = data
    .filter((d) => x(d).getTime() >= from.getTime() && x(d).getTime() <= to.getTime())
    .toSorted((a, b) => x(a).getTime() - x(b).getTime())
  const first = inside[0]
  const last = inside.at(-1)
  if (first === undefined || last === undefined) return null
  const values = inside.flatMap((d) => y(d) ?? [])
  const start = values[0]
  const end = values.at(-1)
  return {
    from: x(first),
    to: x(last),
    start: start ?? null,
    end: end ?? null,
    change: start === undefined || end === undefined ? null : end - start,
    mean: values.length === 0 ? null : values.reduce((sum, v) => sum + v, 0) / values.length,
  }
}

const DAY_MS = 86_400_000

/**
 * The whole UTC days that hold a stretch, as a window handle reads them: `to` is the first midnight at
 * or after the last datum, so none of its day is cut off. `null` where that is the first day itself.
 */
export function zoomDays(from: Date, to: Date): { from: string; to: string } | null {
  const day = (t: number): string => new Date(t).toISOString().slice(0, 10)
  const first = day(from.getTime())
  const last = day(Math.ceil(to.getTime() / DAY_MS) * DAY_MS)
  return first === last ? null : { from: first, to: last }
}
