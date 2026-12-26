---
name: horizon
use-when: one long series folded into stacked bands in a short row, for a dense run of values (load, traffic) read at a glance
---

A horizon chart cuts one series into bands of one `step` and lays them over each other in one row. Here it is three `custom` series of one measure: band i draws `fold(value, i, step)`, the value minus `i * step` held between 0 and `step`, with `areaY` in one color at a deeper `alpha` per band, on a y domain of `[0, step]`.

A value of 2.5 steps reads as 1, 1 and 0.5 steps; a taller value is a darker place. A value below zero draws as zero: this recipe has no negative bands.

The first band's `format` writes the true value in the tooltip, the other two have `tooltip: false`, and all three have `legend: false`. The row is a short card (`ChartCard height="short"`, 160 px), and the chart takes its box with `height={box.height}` and `axes="none"`, so no area of the card is left empty under the bands.

```tsx
import { areaY } from 'basalt-ui/charts'
import type { Series, SeriesColor } from 'basalt-ui/charts'
import { alpha } from 'basalt-ui/tokens'

export type Sample = { at: Date; value: number }

/** Ink over the surface of each band: the bands lie over each other, so a taller value reads darker. */
const SHADES = [0.3, 0.4, 0.5] as const

/** Band `band` of a value: what rises above `band` steps, held between 0 and one step. Below zero is 0. */
export function fold(value: number, band: number, step: number): number {
  return Math.min(Math.max(value - band * step, 0), step)
}

/** One measure as three custom series, one per band; set the chart's y domain to `[0, step]`. */
export function horizon(color: SeriesColor, step: number): Series<Sample>[] {
  return SHADES.map((shade, band): Series<Sample> => ({
    mark: 'custom',
    key: `band-${band}`,
    label: 'Value',
    color,
    swatch: 'band',
    legend: false,
    // Only the first band speaks in the tooltip, and it reads the true value, not its fold.
    ...(band === 0 ? { format: (_: number, s: Sample) => String(s.value) } : { tooltip: false }),
    y: (s) => fold(s.value, band, step),
    draw: ({ rows, ink }) => [
      areaY(rows, {
        x: (s) => s.at,
        y1: 0,
        y2: (s) => fold(s.value, band, step),
        fill: alpha(ink(), shade),
      }),
    ],
  }))
}
```
