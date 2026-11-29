---
name: end-marker
use-when: a ringed marker on the last point with its value written beside it
---

`getMarker` returns a marker for the last datum only: `r` sets its radius and `ring` the surface ring that lifts it off the line.

The value beside it is a custom series whose `y` is the last value and `null` elsewhere, with `legend: false` and `tooltip: false`: its `draw` writes a `text` mark in `ink()`. Write the unit with the number.

```tsx
import { text } from '@tanstack/charts/text'
import { CartesianChart } from 'basalt-ui/charts'
import type { Series, SeriesColor } from 'basalt-ui/charts'
import { BASALT } from 'basalt-ui/tokens'

export type Step = { at: Date; level: number }

/** A ringed marker on the last point (the line's), and its value written beside it (a custom series). */
export function endMarked(steps: readonly Step[], color: SeriesColor): Series<Step>[] {
  const last = steps.at(-1)
  const isLast = (s: Step): boolean => s === last
  return [
    {
      mark: 'line',
      key: 'level',
      label: 'Battery',
      color,
      y: (s) => s.level,
      getMarker: (s) => (isLast(s) ? { r: 4 } : null),
    },
    {
      mark: 'custom',
      key: 'end',
      label: 'Last value',
      color,
      swatch: 'dot',
      legend: false,
      tooltip: false,
      y: (s) => (isLast(s) ? s.level : null),
      draw: CartesianChart.draw(({ rows, ink }) => [
        text(rows, {
          x: (s) => s.at,
          y: (s) => s.level,
          text: (s) => `${s.level} %`,
          dx: -6,
          dy: 14,
          anchor: 'end',
          fill: ink(),
          fontSize: BASALT.text.micro,
        }),
      ]),
    },
  ]
}
```
