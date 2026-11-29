---
name: forecast-segment
use-when: a measured series that runs on as a dashed forecast, with a labelled time band
---

Two line series of one measure: the measured one carries values up to now, the forecast one from now on, and both carry the hour now, so the line runs on without a gap. The forecast takes `dash` and `weight: 'quiet'`.

A labelled band of time (cheap hours, a maintenance window) is an x zone with `label`. An average is a dashed reference line; `labelAt` picks the spot its caption is tried at first. A rule at now is a reference line on `axis: 'x'`.

```tsx
import type { CartesianChartProps, SeriesColor } from 'basalt-ui/charts'
import { BASALT, alpha } from 'basalt-ui/tokens'

export type Hour = { hour: number; price: number | null; forecast: number | null }
type Forecast = Required<Pick<CartesianChartProps<Hour>, 'zones' | 'refLines' | 'series'>>

/** Measured to now, forecast after: both series carry the hour now, so the line runs on dashed. */
export function forecast(
  now: number,
  cheap: readonly [number, number],
  color: SeriesColor,
  rule: SeriesColor,
): Forecast {
  return {
    zones: [
      { axis: 'x', from: cheap[0], to: cheap[1], fill: alpha(BASALT.brand, 0.08), label: 'cheap' },
    ],
    refLines: [{ value: now, axis: 'x', color: rule }],
    series: [
      { mark: 'line', key: 'price', label: 'Price', color, y: (h) => h.price, curve: 'stepAfter' },
      {
        mark: 'line',
        key: 'forecast',
        label: 'Forecast',
        color,
        y: (h) => h.forecast,
        curve: 'stepAfter',
        dash: true,
        weight: 'quiet',
      },
    ],
  }
}
```
