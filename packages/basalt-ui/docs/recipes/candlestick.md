---
name: candlestick
use-when: a price's open, high, low and close per period, up and down periods told apart
---

Candles are two `custom` series, the up periods and the down periods, so each has its own color pair and legend entry and a legend hover dims the other. A candle joins its direction's series through `y`, which returns `null` for the other direction: an absence draws nothing and has no tooltip row.

Each series draws a wick (`link`, low to high) and a body (`rect`, open to close) in `ink()`, so a held focus dims them with the rest. Put the four values in `tooltip.rows`, and give `y` a `domain` that holds every wick, since a custom mark does not widen the axis.

Aggregate before you draw: one candle per day or hour, a few hundred on the plot. Past 2,000 candles the chart paints them on a canvas by itself; the representation is still yours.

```tsx
import { link, rect } from 'basalt-ui/charts'
import type { Series, SeriesColor } from 'basalt-ui/charts'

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
```
