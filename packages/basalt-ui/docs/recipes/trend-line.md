---
name: trend-line
use-when: a dashed linear trend through a series, with its slope as a footer fact
---

A trend is a custom series, not a prop: it keeps a legend entry, its toggle, the series color and a tooltip row, and the page owns the fit. `linearRegressionRowsY` from `@tanstack/charts/regression` returns the least-squares line; two samples are its ends, and the slope per step is their difference over the steps between.

`CartesianChart.draw` builds the series' marks from its visible rows, and `ink()` is the series color dimmed with the rest while a focus is held. Name the slope in the card's `footer`, never on the plot.

`getMarker: () => ({})` marks every point of a line; a smaller `r` keeps the comparison quiet.

```tsx
import { lineY } from '@tanstack/charts/line'
import { linearRegressionRowsY } from '@tanstack/charts/regression'
import { CartesianChart } from 'basalt-ui/charts'
import type { Series, SeriesColor } from 'basalt-ui/charts'

export type Month = { at: Date; leads: number }

/** The least-squares line: its value at a month, and its slope per month for the footer. */
export function trendOf<M extends Month>(months: readonly M[]) {
  const fit = { x: (m: M) => m.at, y: (m: M) => m.leads, ci: 0, samples: 2 }
  const [a, b] = linearRegressionRowsY(months, fit)
  if (a === undefined || b === undefined || months.length < 2) return null
  const span = Number(b.x) - Number(a.x)
  const at = (m: M): number => a.y + ((b.y - a.y) * (m.at.getTime() - Number(a.x))) / span
  return { at, perMonth: (b.y - a.y) / (months.length - 1) }
}

/** The trend as a custom series: a legend key, a toggle and a tooltip row of its own. */
export function trendSeries<M extends Month>(at: (m: M) => number, color: SeriesColor): Series<M> {
  return {
    mark: 'custom',
    key: 'trend',
    label: 'Linear trend',
    color,
    swatch: 'line',
    y: at,
    draw: CartesianChart.draw(({ rows, ink }) => [
      lineY(rows, { x: (m) => m.at, y: at, stroke: ink(), strokeDasharray: '4 4' }),
    ]),
  }
}
```
