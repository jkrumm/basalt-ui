/**
 * The candlestick recipe: a day's open, high, low and close drawn by two custom series. The dense
 * charts reference page (`routes/ref/dense-charts.tsx`) draws it.
 */
import { link, rect } from 'basalt-ui/charts'
import type { Series, SeriesColor } from 'basalt-ui/charts'

// #region recipe:candlestick
export type Candle = { at: Date; open: number; high: number; low: number; close: number }

const DAY = 86_400_000

/** The up days or the down days: a wick from low to high, a body from open to close, in `ink()`. */
export function candleSeries(direction: 'up' | 'down', color: SeriesColor): Series<Candle> {
  const up = direction === 'up'
  const half = 0.35 * DAY
  return {
    mark: 'custom',
    key: direction,
    label: up ? 'Up day' : 'Down day',
    color,
    swatch: 'band',
    // A null is an absence: a candle draws in the series of its direction only.
    y: (c) => (c.close >= c.open === up ? c.close : null),
    draw: ({ rows, ink }) => [
      link(rows, {
        x1: (c) => c.at,
        x2: (c) => c.at,
        y1: (c) => c.low,
        y2: (c) => c.high,
        stroke: ink(),
      }),
      rect(rows, {
        x1: (c) => new Date(c.at.getTime() - half),
        x2: (c) => new Date(c.at.getTime() + half),
        y1: (c) => c.open,
        y2: (c) => c.close,
        fill: ink(),
      }),
    ],
  }
}
// #endregion
