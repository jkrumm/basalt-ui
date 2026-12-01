---
name: band
use-when: a filled range between two values per datum (a spread, a percentile band, a bid to ask)
---

A `band` series takes `low` and `high` per datum: one legend key, one toggle and one tooltip row reading "low to high". A datum with either edge `null` is a gap, and the y domain holds both edges. `Lines` takes a band beside its lines.

`y.side: 'right'` stands the one y axis beside the last point, and a reference line with `onAxis` writes its value on that axis as a strong tick, so the alert reads without a caption on the plot.

```tsx
import { type Format } from 'basalt-ui'
import type { CartesianChartProps, SeriesColor } from 'basalt-ui/charts'

export type Day = { at: Date; floor: number; bid: number }
type Colors = { measure: SeriesColor; compare: SeriesColor; rule: SeriesColor }
const eth = (f: Format, v: number): string => `${f.number(v, { digits: 2 })} ETH`
type SpreadProps = Pick<CartesianChartProps<Day>, 'y' | 'refLines' | 'series'>

/** The spread is a band series between the two prices; the one y axis stands on the right. */
export function spreadChart(f: Format, alert: number, c: Colors): SpreadProps {
  return {
    // The domain fits the prices with a tenth of their span each side: a price has no zero baseline.
    y: {
      side: 'right',
      ticks: 4,
      format: (v) => f.number(v, { digits: 2 }),
      domain: ([lo, hi]) => [lo - (hi - lo) / 10, hi + (hi - lo) / 10],
    },
    refLines: [{ value: alert, color: c.rule, dashed: true, onAxis: true }],
    series: [
      {
        mark: 'band',
        key: 'spread',
        label: 'Spread',
        color: c.measure,
        low: (d) => d.bid,
        high: (d) => d.floor,
      },
      {
        mark: 'line',
        key: 'floor',
        label: 'Floor',
        color: c.measure,
        y: (d) => d.floor,
        format: (v) => eth(f, v),
      },
      {
        mark: 'line',
        key: 'bid',
        label: 'Top bid',
        color: c.compare,
        y: (d) => d.bid,
        dash: true,
        weight: 'quiet',
      },
    ],
  }
}
```
